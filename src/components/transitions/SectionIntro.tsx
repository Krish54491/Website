// everything the section intros share: when they play, the cover they play on, and the replay button
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import ActionButton from "../ui/ActionButton";
import type { Section } from "../../sections/utils/section";

// lives outside react so moving around the site doesn't replay an intro, but a refresh does
const played = new Set<Section>();

export type Intro = {
  playing: boolean;
  finish: () => void;
  replay: () => void;
};

// an intro plays once per full page load, plus whenever replay is called
export function useIntro(section: Section): Intro {
  const reduced = useReducedMotion() ?? false;
  // known on the very first render so the page never flashes before the intro covers it
  const [playing, setPlaying] = useState(
    () => !played.has(section) && !reduced,
  );
  useEffect(() => {
    played.add(section);
  }, [section]);

  const finish = useCallback(() => setPlaying(false), []);
  const replay = useCallback(() => setPlaying(true), []);
  return { playing, finish, replay };
}

// full screen cover with the skip button, fades out once the intro is done
// the page stays mounted under it so its layout can be measured
export function IntroOverlay({
  intro,
  fadeSeconds,
  children,
}: {
  intro: Intro;
  fadeSeconds: number; // how long the page takes to show once the intro finishes
  children: ReactNode;
}) {
  return createPortal(
    <AnimatePresence>
      {intro.playing && (
        <Cover key="intro" onSkip={intro.finish} fadeSeconds={fadeSeconds}>
          {children}
        </Cover>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Cover({
  onSkip,
  fadeSeconds,
  children,
}: {
  onSkip: () => void;
  fadeSeconds: number;
  children: ReactNode;
}) {
  const cover = useRef<HTMLDivElement>(null);

  // nothing on the page can be scrolled, focused, or clicked while it's covered
  useEffect(() => {
    const html = document.documentElement;
    const app = document.getElementById("root");
    const focused = document.activeElement;
    const { overflow, scrollbarGutter } = html.style;
    // keep the scrollbar's space so the page doesn't shift sideways when it comes back
    if (window.innerWidth > html.clientWidth)
      html.style.scrollbarGutter = "stable";
    html.style.overflow = "hidden";
    if (app) app.inert = true;
    return () => {
      html.style.overflow = overflow;
      html.style.scrollbarGutter = scrollbarGutter;
      if (app) app.inert = false;
      if (focused instanceof HTMLElement)
        focused.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onSkip();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onSkip]);

  // matter.js listens on the body, so without this a press could grab a plushie hidden under the cover.
  // has to be native listeners, react's own ones sit on the body too
  useEffect(() => {
    const el = cover.current;
    if (!el) return;
    const stop = (event: Event) => event.stopPropagation();
    el.addEventListener("mousedown", stop);
    el.addEventListener("touchstart", stop, { passive: true });
    return () => {
      el.removeEventListener("mousedown", stop);
      el.removeEventListener("touchstart", stop);
    };
  }, []);

  return (
    <motion.div
      ref={cover}
      className="fixed inset-0 z-100 overflow-hidden bg-background font-(family-name:--section-body) text-foreground select-none"
      exit={{ opacity: 0 }}
      transition={{ duration: fadeSeconds, ease: "easeOut" }}
    >
      {children}
      <ActionButton
        onClick={onSkip}
        className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6"
      >
        Skip
      </ActionButton>
    </motion.div>
  );
}

export function ReplayButton({
  onReplay,
  className = "",
}: {
  onReplay: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onReplay}
      aria-label="Replay intro"
      title="Replay intro"
      className={`group inline-flex size-11 items-center justify-center rounded-full border border-border bg-card text-card-foreground transition-colors duration-200 hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5 fill-none stroke-current stroke-2 transition-transform duration-300 [stroke-linecap:round] [stroke-linejoin:round] group-hover:-rotate-45 motion-reduce:transition-none"
      >
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </svg>
    </button>
  );
}
