// which saved scores show up on the profile page, a game needs at least one stat here to get a card
// the name, thumbnail and link come from the game with the same id in gamesConfig
import { makeKey } from "../utils/scoreKeys";

export type GameStat = {
  key: string; // made with makeKey, also has to be in STORAGE_KEYS in utils/scores.ts
  label: string;
  format: "time" | "number"; // time is saved in seconds and shown like 1:13
};

export const GAME_STATS: { gameId: string; stats: GameStat[] }[] = [
  {
    gameId: "mouse",
    stats: [
      {
        key: makeKey("mousegame", "highscore"),
        label: "Best time",
        format: "time",
      },
    ],
  },
  {
    gameId: "sidewayssam",
    stats: [
      {
        key: makeKey("sidewayssam", "highscore"),
        label: "Best time",
        format: "time",
      },
    ],
  },
];
