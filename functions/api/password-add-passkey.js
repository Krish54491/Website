import { usersTable } from "../../db/schema";
import { eq } from "drizzle-orm";
import { getDb } from "../../db/drizzle";
import bcrypt from "bcryptjs";
import { getUserFromCookie } from "../utils/cookie";
import { verifyNewPasskey } from "../utils/webauthn";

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
        { success: false, message: "Please wait before adding passkey again" },
        { status: 429 },
      );
    }
  }

  const body = await request.json();
  const { passkey, password } = body;

  if (!passkey) {
    return Response.json(
      { success: false, message: "Missing passkey" },
      { status: 400 },
    );
  }
  if (!password) {
    return Response.json(
      { success: false, message: "Missing password" },
      { status: 400 },
    );
  }

  const db = getDb();

  if (!(await bcrypt.compare(password, user.password))) {
    return Response.json(
      { success: false, message: "Incorrect password" },
      { status: 400 },
    );
  }

  const newPasskey = await verifyNewPasskey(request, passkey);
  if (!newPasskey) {
    return Response.json(
      { success: false, message: "Passkey could not be verified" },
      { status: 400 },
    );
  }

  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.device_id, newPasskey.device_id))
    .limit(1);

  if (existing[0] && existing[0].id !== user.id) {
    return Response.json(
      {
        success: false,
        message: "Passkey already registered to another account",
      },
      { status: 409 },
    );
  }

  try {
    await db
      .update(usersTable)
      .set(newPasskey)
      .where(eq(usersTable.id, user.id));
  } catch (e) {
    return Response.json(
      { success: false, message: e.message },
      { status: 500 },
    );
  }

  return Response.json(
    { success: true, message: "Passkey added successfully" },
    { status: 200 },
  );
}
