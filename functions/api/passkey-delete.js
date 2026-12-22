import { usersTable } from "../../db/schema";
import { eq } from "drizzle-orm";
import { getDb } from "../../db/drizzle";
import { getUserFromCookie } from "../utils/cookie";
import { getPasskeyError } from "../utils/webauthn";

import { COOLDOWN_MS } from "../utils/constants.js";

export async function onRequest({ request }) {
  if (request.method !== "POST") {
    return Response.json(
      { success: false, message: "Invalid request method" },
      { status: 405 },
    );
  }

  let user;
  try {
    user = await getUserFromCookie(request);
  } catch (e) {
    return Response.json(
      { success: false, message: e.message },
      { status: 400 },
    );
  }
  if (!user) {
    return Response.json(
      { success: false, message: "Not logged in" },
      { status: 400 },
    );
  }

  // Rate limit: 60-second cooldown
  if (user.last_update) {
    const timeSinceLastUpdate =
      Date.now() - new Date(user.last_update).getTime();
    if (timeSinceLastUpdate < COOLDOWN_MS) {
      return Response.json(
        {
          success: false,
          message: "Please wait before changing passkey again",
        },
        { status: 429 },
      );
    }
  }
  const body = await request.json();
  const { passkey } = body;

  if (!passkey) {
    return Response.json(
      { success: false, message: "Missing passkey" },
      { status: 400 },
    );
  }

  const db = getDb();

  const passkeyError = await getPasskeyError(request, passkey, user);
  if (passkeyError) {
    return Response.json(
      { success: false, message: passkeyError },
      { status: 403 },
    );
  }
  if (!user.password || !user.email) {
    return Response.json(
      {
        success: false,
        message:
          "Can not delete passkey as its the only login method for this account",
      },
      { status: 409 },
    );
  }
  try {
    await db
      .update(usersTable)
      .set({ device_id: null, passkey_public_key: null, passkey_counter: 0 })
      .where(eq(usersTable.id, user.id));
  } catch (e) {
    return Response.json(
      { success: false, message: e.message },
      { status: 500 },
    );
  }

  return Response.json(
    { success: true, message: "Passkey deleted successfully" },
    { status: 200 },
  );
}
