import { useSyncExternalStore } from "react";
import { API_ROUTES } from "./apiRoutes.ts";
import { makeKey } from "./scoreKeys.ts";

// localStorage is always written first, the database is a copy that follows the account.
// The best score wins on both sides, so sending the same score twice is harmless.

// score key (see VALID_GAMES) -> where it lives in localStorage
const STORAGE_KEYS = new Map<string, string>([
  [makeKey("mousegame", "highscore"), "mouseGameHighScore"],
  [makeKey("sidewayssam", "highscore"), "SamHighScore"],
]);
const SEND_DELAY_MS = 5000; // wait this long after the last new best before sending
const REQUEST_TIMEOUT_MS = 8000;

const listeners = new Set<() => void>();
const pending = new Set<string>(); // keys with a new best that still has to be sent
let sendTimer: ReturnType<typeof setTimeout> | undefined;
let currentSync: symbol | null = null;

const isLoggedIn = () => localStorage.getItem("loggedIn") === "true";
const notify = () => listeners.forEach((listener) => listener());

function getScore(key: string): number {
  const score = parseInt(localStorage.getItem(STORAGE_KEYS.get(key)!) ?? "");
  return score > 0 ? score : 0;
}

function setScore(key: string, score: number) {
  localStorage.setItem(STORAGE_KEYS.get(key)!, score.toString());
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // changes made in other tabs
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useHighScore(key: string): number {
  return useSyncExternalStore(subscribe, () => getScore(key));
}

// same thing for a list of keys, gives the scores back in the same order
export function useHighScores(keys: string[]): number[] {
  // joined into a string because the snapshot has to be equal when nothing changed
  const scores = useSyncExternalStore(subscribe, () =>
    keys.map(getScore).join(),
  );
  return scores.split(",").map(Number);
}

export function saveScore(key: string, score: number) {
  if (score <= getScore(key)) return;
  setScore(key, score);
  if (!isLoggedIn()) return;
  pending.add(key);
  clearTimeout(sendTimer);
  sendTimer = setTimeout(flushScores, SEND_DELAY_MS);
}

// returns whether everything that needed sending was saved
async function sendScores(keys: Iterable<string>, keepalive = false) {
  const keyToScores = Object.fromEntries(
    [...keys]
      .map((key) => [key, getScore(key)] as const)
      .filter(([, score]) => score > 0),
  );
  if (Object.keys(keyToScores).length === 0) return true;
  try {
    const res = await fetch(API_ROUTES.SCORES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keyToScores }),
      keepalive, // lets the request finish even if the tab is closing
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (res.status === 401) localStorage.setItem("loggedIn", "false");
    return res.ok && (await res.json()).success === true;
  } catch {
    return false;
  }
}

async function flushScores(keepalive = false) {
  clearTimeout(sendTimer);
  if (pending.size === 0 || !isLoggedIn()) return;
  const keys = [...pending];
  pending.clear();
  // no retry timer on purpose: failed scores go out with the next new best, page load or reconnect
  if (!(await sendScores(keys, keepalive))) {
    keys.forEach((key) => pending.add(key));
  }
}

// one read, then a write only if this browser has a better score than the database
export async function syncScores() {
  if (currentSync || !isLoggedIn()) return;
  const thisSync = Symbol();
  currentSync = thisSync;
  try {
    const res = await fetch(API_ROUTES.SCORES, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (res.status === 401) localStorage.setItem("loggedIn", "false");
    const data = await res.json();
    // the user may have logged out while this was loading
    if (!data.success || currentSync !== thisSync || !isLoggedIn()) return;

    const saved = new Map<string, number>(
      data.scores.map((row: { key: string; score: number }) => [
        row.key,
        row.score,
      ]),
    );
    for (const key of STORAGE_KEYS.keys()) {
      const local = getScore(key);
      const remote = saved.get(key) ?? 0;
      if (remote > local) setScore(key, remote);
      else if (local > remote) pending.add(key);
    }
    await flushScores();
  } catch {
    // offline or the server is down, local scores still work
  } finally {
    if (currentSync === thisSync) currentSync = null;
  }
}

// used before logging out, sends every local score in case an earlier sync failed
export function sendAllScores() {
  return sendScores(STORAGE_KEYS.keys());
}

export function clearScores() {
  clearTimeout(sendTimer);
  pending.clear();
  currentSync = null;
  STORAGE_KEYS.forEach((storageKey) => localStorage.removeItem(storageKey));
  notify();
}

// call once for the whole app, returns the cleanup
export function startScoreSync() {
  const onHidden = () => {
    if (document.visibilityState === "hidden") flushScores(true);
  };
  syncScores();
  window.addEventListener("online", syncScores);
  document.addEventListener("visibilitychange", onHidden);
  return () => {
    window.removeEventListener("online", syncScores);
    document.removeEventListener("visibilitychange", onHidden);
  };
}
