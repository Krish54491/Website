import { eq } from "drizzle-orm";
import { getDb } from "../../db/drizzle";
import { usersTable } from "../../db/schema";
import { createAuthCookie } from "../utils/cookie";
import { getPasskeyError } from "../utils/webauthn";

export async function onRequest({ request }) {
  if (request.method !== "POST") {
    return Response.json(
      { success: false, message: "Invalid request method" },
      { status: 405 },
    );
  }

  const body = await request.json();
  const { passkey } = body;
  const db = getDb();

  if (typeof passkey?.id !== "string") {
    return Response.json(
      { success: false, message: "Missing passkey" },
      { status: 400 },
    );
  }

  const userResults = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.device_id, passkey.id))
    .limit(1);

  let userId = userResults[0]?.id;

  if (!userResults[0]) {
    return Response.json(
      { success: false, message: "No account found" },
      { status: 400 },
    );
  }
  // the id only says which passkey it is, this proves they actually have it
  const passkeyError = await getPasskeyError(request, passkey, userResults[0]);
  if (passkeyError) {
    return Response.json(
      { success: false, message: passkeyError },
      { status: 401 },
    );
  }
  const cookie = createAuthCookie(userId);
  return Response.json(
    { success: true, message: "Login successful" },
    {
      status: 200,
      headers: {
        "Set-Cookie": `krish-auth=${cookie}; HttpOnly; Secure; SameSite=Lax; Path=/;`,
      },
    },
  );
}
