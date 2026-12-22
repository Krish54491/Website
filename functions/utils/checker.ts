import { VALID_GAMES } from "./constants";

export function validEmail(email: string): boolean {
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return pattern.test(email);
}
export function verifyKey(key: string) {
  const parts = key.split(".");
  if (parts.length !== 2) return false;
  const [game, stat] = parts;
  if (game.includes(".") || stat.includes(".")) {
    return false;
  }
  const validstats = VALID_GAMES.get(game);
  if (!validstats || validstats.length === 0) {
    return false;
  }
  if (!validstats.includes(stat)) {
    return false;
  }
  return true;
}
