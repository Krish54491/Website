import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
} from "@simplewebauthn/server";
import { createChallengeCookie, getRpID } from "../utils/webauthn";

export async function onRequest({ request }) {
  if (request.method !== "POST") {
    return Response.json(
      { success: false, message: "Invalid request method" },
      { status: 405 },
    );
  }

  const body = await request.json();
  const { action } = body;

  try {
    const rpID = getRpID(request);
    if (action === "auth-options") {
      const options = await generateAuthenticationOptions({
        rpID: rpID,
        userVerification: "required", // fingerprint, face or pin
      });
      return Response.json(
        { options },
        {
          headers: {
            "Set-Cookie": createChallengeCookie("login", options.challenge),
          },
        },
      );
    }

    if (action === "register-options") {
      const options = await generateRegistrationOptions({
        rpID: rpID,
        rpName: "Krish's Portfolio",
        // no userID so it makes a random one, sharing one makes devices replace the older passkey
        userName: `user-${Date.now()}`,
        userDisplayName: "User",
        authenticatorSelection: {
          residentKey: "required", // login doesn't ask for a username so the device has to remember the passkey
          userVerification: "required",
        },
      });
      return Response.json(
        { options },
        {
          headers: {
            "Set-Cookie": createChallengeCookie("register", options.challenge),
          },
        },
      );
    }

    return Response.json(
      { success: false, message: "Unknown action" },
      { status: 400 },
    );
  } catch (error) {
    return Response.json(
      { success: false, message: error.message },
      { status: 500 },
    );
  }
}
