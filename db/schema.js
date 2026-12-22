import {
  pgTable,
  timestamp,
  text,
  uuid,
  integer,
  boolean,
  bigint,
  check,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const usersTable = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  created_at: timestamp("created_at").defaultNow(),
  username: text("username").notNull().default("Anon"),
  device_id: text("device_id").unique(), // the passkey's id
  passkey_public_key: text("passkey_public_key"), // base64url, null for old passkeys that were saved without one
  passkey_counter: bigint("passkey_counter", { mode: "number" })
    .notNull()
    .default(0), // times the passkey was used, most synced passkeys always say 0
  email: text("email").unique(),
  password: text("password"),
  banned: boolean("banned").notNull().default(false),
  last_update: timestamp("last_update")
    .defaultNow()
    .$onUpdate(() => new Date()),
  last_comment_at: timestamp("last_comment_at"),
}).enableRLS();
// device_id, email and password can be null when the user only uses one type
// may have to make device_id(passkeys) an array to support multiple devices being added
export const commentsTable = pgTable("comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  page: text("page").notNull(),
  user_id: uuid("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  created_at: timestamp("created_at").defaultNow(),
  deleted: boolean("deleted").notNull().default(false),
  parent_comment_id: uuid("parent_comment_id")
    .references(() => commentsTable.id, { onDelete: "no action" })
    .default(null),
  likes: integer("likes").notNull().default(0),
  dislikes: integer("dislikes").notNull().default(0),
}).enableRLS();

// User score table
export const scoreTable = pgTable(
  "scores",
  {
    user_id: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    key: text("key").notNull(), // format is [game].[var] , game is like mouse game, sideways sam, etc. var is highscore, enemies killed, etc. this will always have a . between the two and an allowed games and var list
    score: integer("score").notNull().default(0),
    last_update: timestamp("last_update")
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.user_id, table.key] }),
    check("scores_score_non_negative", sql`${table.score} >= 0`),
  ],
).enableRLS();
