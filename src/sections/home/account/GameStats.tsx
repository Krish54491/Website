// grid of cards with the saved scores for each game in gameStatsConfig
import { useEffect, useState } from "react";
import GlowCard from "../../../components/ui/GlowCard";
import ThemedImage from "../../../components/ui/ThemedImage";
import placeholderImage from "../../../assets/tools/thumbnails/Placeholder Image.webp";
import { GAME_STATS, type GameStat } from "../../config/gameStatsConfig";
import { games } from "../../config/gamesConfig";
import { API_ROUTES } from "../../utils/apiRoutes";
import { useHighScores } from "../../utils/scores";

type SavedScore = { key: string; score: number; last_update: string };

const ALL_KEYS = GAME_STATS.flatMap(({ stats }) => stats.map(({ key }) => key));

function formatScore(score: number, format: GameStat["format"]) {
  if (format === "number") return score.toLocaleString();
  return `${Math.floor(score / 60)}:${String(score % 60).padStart(2, "0")}`;
}

export function useGamesPlayed() {
  const scores = useHighScores(ALL_KEYS);
  const played = GAME_STATS.filter(({ stats }) =>
    stats.some(({ key }) => scores[ALL_KEYS.indexOf(key)] > 0),
  );
  return { played: played.length, total: GAME_STATS.length };
}

export default function GameStats() {
  // the scores themselves come from this browser(utils/scores keeps it synced), the server knows the dates
  const scores = useHighScores(ALL_KEYS);
  const [saved, setSaved] = useState<SavedScore[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(API_ROUTES.SCORES)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.success) setSaved(data.scores);
      })
      .catch(() => {}); // the cards still work without dates
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
      {GAME_STATS.map(({ gameId, stats }) => {
        const game = games.find(({ id }) => id === gameId);
        if (!game) return null;
        return (
          <GlowCard key={gameId} to={game.path}>
            <ThemedImage
              light={game.lightThumbnail}
              dark={game.darkThumbnail}
              fallback={placeholderImage}
              alt=""
              className="aspect-video w-full border-b-2 border-primary"
            />
            <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
              <h3 className="text-lg font-bold">{game.name}</h3>
              <dl className="mt-auto divide-y divide-border">
                {stats.map(({ key, label, format }) => {
                  const score = scores[ALL_KEYS.indexOf(key)];
                  // only show the date if it belongs to the score being shown
                  const date = saved.find(
                    (row) => row.key === key && row.score === score,
                  )?.last_update;
                  return (
                    <div
                      key={key}
                      className="flex items-end justify-between gap-4 py-3 first:pt-0 last:pb-0"
                    >
                      <dt className="text-xs tracking-[0.2em] text-muted-foreground uppercase">
                        {label}
                      </dt>
                      <dd className="text-right">
                        {score > 0 ? (
                          <>
                            <span className="block font-(family-name:--section-mono) text-2xl leading-none font-bold">
                              {formatScore(score, format)}
                            </span>
                            {date && (
                              <time
                                dateTime={date}
                                className="mt-1 block text-xs text-muted-foreground"
                              >
                                {new Date(date).toLocaleDateString(undefined, {
                                  dateStyle: "medium",
                                })}
                              </time>
                            )}
                          </>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            Not played yet
                          </span>
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </GlowCard>
        );
      })}
    </div>
  );
}
