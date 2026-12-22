import { parse } from "cookie";
import { eq, sql } from "drizzle-orm";
import {
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { getDb } from "../../db/drizzle";
import { usersTable } from "../../db/schema";
import { createAuthCookie, verifyAuthCookie } from "./cookie";

const CHALLENGE_COOKIE = "krish-webauthn";
const CHALLENGE_SECONDS = 300;

// the domain passkeys belong to, use localhost(not 127.0.0.1) when testing since passkeys don't work on ips
export function getRpID(request) {
  const { hostname } = new URL(request.url);
  return hostname === "127.0.0.1" ? "localhost" : hostname;
}

// remembers the challenge between asking for options and sending the passkey back
// purpose is "register" or "login", so a challenge for one can't be used for the other
// signed the same way as the login cookie, the webauthn: prefix means it can never match a user id
export function createChallengeCookie(purpose, challenge) {
  const expires = Date.now() + CHALLENGE_SECONDS * 1000;
  const value = createAuthCookie(`webauthn:${purpose}:${expires}:${challenge}`);
  return `${CHALLENGE_COOKIE}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=${CHALLENGE_SECONDS}`;
}

function getChallenge(request, purpose) {
  const cookies = parse(request.headers.get("Cookie") || "");
  const value = verifyAuthCookie(cookies[CHALLENGE_COOKIE] || "");
  if (!value) return null;
  const [prefix, savedPurpose, expires, challenge] = value.split(":");
  if (prefix !== "webauthn" || savedPurpose !== purpose) return null;
  if (Date.now() > Number(expires)) return null;
  return challenge;
}

/**
 * Checks a passkey that was just created
 * @returns the columns to save on the user, or null if it isn't valid
 */
export async function verifyNewPasskey(request, passkey) {
  const expectedChallenge = getChallenge(request, "register");
  if (!expectedChallenge) return null;
  try {
    const { verified, registrationInfo } = await verifyRegistrationResponse({
      response: passkey,
      expectedChallenge,
      expectedOrigin: new URL(request.url).origin,
      expectedRPID: getRpID(request),
    });
    if (!verified) return null;
    const { id, publicKey, counter } = registrationInfo.credential;
    return {
      device_id: id,
      passkey_public_key: isoBase64URL.fromBuffer(publicKey),
      passkey_counter: counter,
    };
  } catch {
    return null; // the library throws when something doesn't match
  }
}

/**
 * Checks that whoever sent the request really has this user's passkey
 * @returns an error message, or null if the passkey is good
 */
export async function getPasskeyError(request, passkey, user) {
  if (!user.device_id || passkey?.id !== user.device_id) {
    return "Passkey does not match account";
  }
  if (!user.passkey_public_key) {
    return "This passkey was made before a security update and can't be verified. While signed in, use Change Passkey to make a new one";
  }
  const expectedChallenge = getChallenge(request, "login");
  if (!expectedChallenge) return "Passkey request expired, please try again";

  let newCounter;
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse(
      {
        response: passkey,
        expectedChallenge,
        expectedOrigin: new URL(request.url).origin,
        expectedRPID: getRpID(request),
        credential: {
          id: user.device_id,
          publicKey: isoBase64URL.toBuffer(user.passkey_public_key),
          counter: user.passkey_counter,
        },
      },
    );
    if (!verified) return "Passkey could not be verified";
    newCounter = authenticationInfo.newCounter;
  } catch {
    return "Passkey could not be verified"; // the library throws when something doesn't match
  }

  if (newCounter !== user.passkey_counter) {
    await getDb()
      .update(usersTable)
      .set({
        passkey_counter: newCounter,
        last_update: sql`${usersTable.last_update}`, // keep the old value so logging in doesn't start the cooldowns
      })
      .where(eq(usersTable.id, user.id));
  }
  return null;
}
