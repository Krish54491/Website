import {
  startRegistration,
  startAuthentication,
} from "@simplewebauthn/browser";

async function getOptions(action) {
  const res = await fetch("/api/webauthn-options", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
  return (await res.json()).options;
}

/**
 * Asks for an existing passkey, throws if the user cancels
 * The whole response has to be sent to the server so it can check the signature
 */
export async function getPasskey() {
  return startAuthentication({ optionsJSON: await getOptions("auth-options") });
}

/**
 * Makes a new passkey, throws if the user cancels
 */
export async function createPasskey() {
  return startRegistration({
    optionsJSON: await getOptions("register-options"),
  });
}
// OLD FINGERPRINTING CODE
/*
import FingerprintJS from "@fingerprintjs/fingerprintjs";

let fpInstance;

export async function loadFingerprinting() {
  fpInstance = await FingerprintJS.load();
  return fpInstance;
}

export async function getVisitorFingerprint() {
  if (!fpInstance) {
    await loadFingerprinting();
  }

  const fp = await fpInstance.get();
  return fp.visitorId;
}

*/
