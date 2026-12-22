// two ways of calling:
/* 
    POST: update/create a user score 
    basically if for that game user has a score update else create 
    GET: just get a specific user's scores(for all games)
    either can make a new endpoint for leaderboard or just package it here
    */

import { getAuthCookie, verifyAuthCookie } from "../utils/cookie";
import { getDb } from "../../db/drizzle";
import { scoreTable } from "../../db/schema";
import { eq, sql } from "drizzle-orm";
import { verifyKey } from "../utils/checker";
export async function onRequest({ request }) {
  if (request.method !== "POST" && request.method !== "GET") {
    return Response.json(
      { success: false, message: "Invalid request method" },
      { status: 400 },
    );
  }
  let user;
  try {
    user = verifyAuthCookie(getAuthCookie(request));
  } catch (error) {
    return Response.json(
      { success: false, message: error.message },
      { status: 401 },
    );
  }
  if (!user) {
    return Response.json(
      { success: false, message: "Not logged in" },
      { status: 401 },
    );
  }
  const db = getDb();
  if (request.method === "POST") {
    // then need what game and key it's for
    let keyToScores;
    try {
      const body = await request.json();
      keyToScores = body.keyToScores; // what key and scores, keys made using makeKey
    } catch (e) {
      return Response.json(
        { success: false, message: e.message },
        { status: 400 },
      );
    }

    if (!keyToScores) {
      return Response.json(
        { success: false, message: "Missing keys and scores" },
        { status: 400 },
      );
    }

    // verify keys and score first
    const validKeysToScores = Object.entries(keyToScores).filter(
      ([key, score]) =>
        verifyKey(key) &&
        Number.isInteger(score) &&
        score >= 0 &&
        score <= 100000000,
    );
    if (!validKeysToScores || validKeysToScores.length === 0) {
      return Response.json(
        { success: false, message: "all keys and scores are invalid" },
        { status: 400 },
      );
    }
    const rows = validKeysToScores.map(([key, score]) => ({
      user_id: user,
      key,
      score,
    }));
    try {
      await db
        .insert(scoreTable)
        .values(rows)
        .onConflictDoUpdate({
          target: [scoreTable.user_id, scoreTable.key],
          set: { score: sql`excluded.score` },
          setWhere: sql`excluded.score > ${scoreTable.score}`,
        }); // have it if not exists create
    } catch (e) {
      return Response.json(
        { success: false, message: e.message },
        { status: 500 },
      );
    }
    return Response.json(
      { success: true, message: "Scores updated sucessfully" },
      { status: 200 },
    );
  } else if (request.method === "GET") {
    // only need user nothing else
    let userScores;
    try {
      userScores = await db
        .select()
        .from(scoreTable)
        .where(eq(scoreTable.user_id, user));
    } catch (e) {
      return Response.json(
        { success: false, message: e.message },
        { status: 500 },
      );
    }
    return Response.json(
      {
        success: true,
        message: "Scores retrieved sucessfully",
        scores: userScores,
      },
      { status: 200 },
    );
  }
}
