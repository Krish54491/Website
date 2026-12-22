// profile page: username header on top, then a tab for game scores and one for settings
import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { API_ROUTES } from "../utils/apiRoutes.ts";
import AccountSettings from "./account/AccountSettings.jsx";
import GameStats, { useGamesPlayed } from "./account/GameStats.tsx";
import { BadgeList } from "../../components/ui/Badge.tsx";
import SectionHeading from "../../components/ui/SectionHeading.tsx";

// the leaderboard can be its own tab here later, first one is the default
const TABS = [
  { id: "profile", label: "Profile" },
  { id: "settings", label: "Settings" },
];

export default function Account() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [user, setUser] = useState(null);
  const { played, total } = useGamesPlayed();
  const tab =
    TABS.find(({ id }) => id === searchParams.get("tab"))?.id ?? TABS[0].id;

  useEffect(() => {
    fetchUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchUser() {
    try {
      const res = await fetch(API_ROUTES.ME);
      const data = await res.json();
      if (data.success) {
        setUser(data);
      } else {
        goToLogin();
      }
    } catch {
      goToLogin();
    }
  }

  function goToLogin() {
    navigate("/login", { replace: true, state: { from: "/account" } });
  }

  if (!user) {
    return (
      <div
        role="status"
        aria-label="Loading account"
        className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8"
      >
        <div className="h-36 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />
      </div>
    );
  }

  return (
    <div className="section-page mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      <header className="flex flex-col items-center gap-5 rounded-2xl border border-border bg-card p-5 text-center text-card-foreground shadow-lg sm:flex-row sm:p-8 sm:text-left">
        <div
          aria-hidden="true"
          className="flex size-20 shrink-0 items-center justify-center rounded-full bg-primary font-(family-name:--section-heading) text-4xl font-bold text-primary-foreground uppercase sm:size-24"
        >
          {[...user.username][0]}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold wrap-anywhere sm:text-4xl">
            {user.username}
          </h1>
        </div>
        <p className="text-sm text-muted-foreground sm:text-right">
          <span className="block font-(family-name:--section-mono) text-3xl font-bold text-foreground">
            {played}/{total}
          </span>
          games played
        </p>
      </header>

      <nav
        aria-label="Account"
        className="mt-6 mb-8 flex border-b border-border"
      >
        {TABS.map(({ id, label }) => (
          <Link
            key={id}
            to={`/account?tab=${id}`}
            replace
            aria-current={tab === id ? "page" : undefined}
            className={`-mb-px flex-1 border-b-2 px-5 py-3 text-center font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-ring sm:flex-none ${tab === id ? "border-ring text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "settings" ? (
        <AccountSettings user={user} refreshUser={fetchUser} />
      ) : (
        <div className="space-y-12">
          <section>
            <SectionHeading title="Game stats" />
            <GameStats />
          </section>
          <section>
            <SectionHeading title="Leaderboard" />
            <div className="rounded-2xl border-2 border-dashed border-border p-8 text-center sm:p-12">
              <p className="text-lg font-bold">Coming soon</p>
              <p className="mt-2 text-muted-foreground">
                See how your best scores compare to everyone else&apos;s.
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
