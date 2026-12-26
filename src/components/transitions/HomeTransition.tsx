// Jolteon jumps up, gets hit by lightning, poofs into its plushie version, and the plushie hops into the profile picture's circle.
// all the light comes from the top right, same as the lightning
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { useAnimate, type DOMSegmentWithTransition } from "motion/react";
import { IntroOverlay, type Intro } from "./SectionIntro";

const FADE_SECONDS = 0.5;
const GIVE_UP_MS = 3000; // if the images haven't loaded by then just show the page

// seconds since the start
const LAND = 0.7;
const STRIKE = 0.95;
const HIT = 1.03; // the bolt has reached Jolteon
const POOF = 1.4;
const SWAP = 1.5; // smoke covers everything, so Jolteon turns into the plushie here
// seconds since the swap
const HOP = 0.6;
const HOP_SECONDS = 0.7;

// where each puff ends up and how big it is, in % of Jolteon's box. the first ones cover the middle
const PUFFS = [
  { x: 0, y: 2, size: 150 },
  { x: -4, y: 6, size: 120 },
  { x: 30, y: -26, size: 88 },
  { x: -24, y: -30, size: 72 },
  { x: 52, y: 4, size: 64 },
  { x: -48, y: -4, size: 78 },
  { x: 4, y: -46, size: 56 },
  { x: 34, y: 28, size: 92 },
  { x: -36, y: 30, size: 80 },
  { x: -2, y: 36, size: 70 },
  { x: 8, y: -8, size: 96 },
  { x: -18, y: 12, size: 74 },
];
const SPARKS = 12;

export default function HomeTransition({
  intro,
  avatar,
  plush,
  children,
}: {
  intro: Intro;
  avatar: RefObject<HTMLImageElement | null>; // profile picture on the page, the plushie lands exactly on it
  plush: string;
  children: ReactNode;
}) {
  return (
    <>
      {children}
      <IntroOverlay intro={intro} fadeSeconds={FADE_SECONDS}>
        <Zap avatar={avatar} plush={plush} onDone={intro.finish} />
      </IntroOverlay>
    </>
  );
}

async function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return src;
}

// cuts a layer to the shape of an image, so light and shadow only land on the character
const cutTo = (src: string): CSSProperties => ({
  maskImage: `url("${src}")`,
  maskSize: "100% 100%",
});

type Point = { x: number; y: number };

// jagged line between two points, each corner sticks out sideways by a fraction of the length
function jagged(from: Point, to: Point, corners: number[]): Point[] {
  return corners.map((offset, i) => {
    const along = i / (corners.length - 1);
    return {
      x: from.x + (to.x - from.x) * along - (to.y - from.y) * offset,
      y: from.y + (to.y - from.y) * along + (to.x - from.x) * offset,
    };
  });
}

const toPath = (points: Point[]) =>
  `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}`;

// goes from the top right corner of the screen to Jolteon, who's in the middle, with a few forks coming off its corners
function createBolt() {
  const { innerWidth: width, innerHeight: height } = window;
  const from = { x: width + 10, y: -10 };
  const to = { x: width / 2 + 10, y: height / 2 - 10 };
  const main = jagged(
    from,
    to,
    [0, 0.06, -0.02, 0.05, -0.07, -0.01, -0.06, 0.03, 0],
  );
  const forks = [
    { corner: 1, x: -0.02, y: 0.3 },
    { corner: 4, x: -0.24, y: 0.02 },
    { corner: 5, x: 0.08, y: 0.28 },
  ].map(({ corner, x, y }) => {
    const start = main[corner];
    const end = { x: start.x + x * width, y: start.y + y * height };
    return toPath(jagged(start, end, [0, 0.12, -0.1, 0.08, 0]));
  });
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return {
    main: toPath(main),
    forks,
    width: Math.min(Math.max(length / 55, 8), 16),
  };
}

function Zap({
  avatar,
  plush,
  onDone,
}: {
  avatar: RefObject<HTMLImageElement | null>;
  plush: string;
  onDone: () => void;
}) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const stage = useRef<HTMLDivElement>(null);
  const plushRef = useRef<HTMLDivElement>(null);
  const [jolteon, setJolteon] = useState<string | null>(null);
  const [bolt] = useState(createBolt);

  useEffect(() => {
    let stopped = false;
    const giveUp = setTimeout(() => {
      stopped = true;
      onDone();
    }, GIVE_UP_MS);
    const load = async () => {
      const art = await import("../../assets/home/Jolteon.webp");
      const [src] = await Promise.all([
        loadImage(art.default),
        loadImage(plush),
      ]);
      clearTimeout(giveUp);
      if (!stopped) setJolteon(src);
    };
    load().catch(() => {
      clearTimeout(giveUp);
      if (!stopped) onDone();
    });
    return () => {
      stopped = true;
      clearTimeout(giveUp);
    };
  }, [plush, onDone]);

  useEffect(() => {
    if (!jolteon) return;
    let stopped = false;

    const play = async () => {
      await animate([
        // jump up from below the screen, then squash on landing
        [
          ".jumper",
          { y: ["100vh", "-14vh", "0vh"] },
          {
            at: 0,
            duration: LAND,
            times: [0, 0.58, 1],
            ease: ["easeOut", "easeIn"],
          },
        ],
        [
          ".jolteon",
          { scaleX: [1, 1.14, 0.96, 1], scaleY: [1, 0.82, 1.05, 1] },
          { at: LAND, duration: 0.24 },
        ],
        // its shadow gets smaller and darker the closer it is to the ground
        [
          ".ground",
          { opacity: [0, 0.35, 1], scale: [1.5, 1.35, 1] },
          {
            at: LAND * 0.45,
            duration: LAND * 0.55,
            times: [0, 0.25, 1],
            ease: "easeIn",
          },
        ],
        [".spotlight", { opacity: [0, 1] }, { at: 0.1, duration: 0.6 }],
        // the edges go dark right before the lightning
        [".storm", { opacity: [0, 1] }, { at: LAND, duration: STRIKE - LAND }],
        // lightning, it flickers once before it's gone
        [".bolt", { opacity: [0, 1] }, { at: STRIKE, duration: 0.01 }],
        [
          ".main",
          { pathLength: [0, 1] },
          { at: STRIKE, duration: HIT - STRIKE, ease: "linear" },
        ],
        [
          ".fork",
          { pathLength: [0, 1], opacity: [1, 1] },
          { at: STRIKE + 0.04, duration: 0.08, ease: "linear" },
        ],
        [
          ".bolt",
          { opacity: [1, 0.35, 1, 0] },
          { at: HIT + 0.06, duration: 0.3, times: [0, 0.2, 0.35, 1] },
        ],
        [
          ".flash",
          { opacity: [0, 0.85, 0] },
          { at: HIT, duration: 0.4, times: [0, 0.12, 1] },
        ],
        // Jolteon turns white, dims enough to see it lit up by the lightning, then goes white again
        [
          ".silhouette",
          { opacity: [0, 1, 1, 0.25, 1] },
          { at: HIT, duration: POOF - HIT, times: [0, 0.1, 0.4, 0.6, 1] },
        ],
        [".lit", { opacity: [0, 1] }, { at: STRIKE, duration: HIT - STRIKE }],
        [
          ".burst",
          { opacity: [0, 1, 0.7, 0.9, 0], scale: [0.4, 1, 0.95, 1.1, 1.3] },
          { at: HIT, duration: SWAP - HIT },
        ],
        [
          ".jolteon",
          {
            x: ["0%", "-7%", "5%", "-4%", "3%", "0%"],
            rotate: [0, -8, 6, -5, 3, 0],
            scaleY: [1, 0.86, 1.08, 0.94, 1.02, 1],
          },
          { at: HIT, duration: POOF - HIT },
        ],
        [
          ".sparks",
          { opacity: [0, 1, 1, 0], scale: [0.6, 1, 1.15, 1.3] },
          { at: HIT, duration: POOF - HIT },
        ],
        [
          ".shaker",
          { x: [0, -8, 7, -5, 3, 0], y: [0, 5, -4, 3, -2, 0] },
          { at: HIT, duration: 0.3 },
        ],
        // smoke covers Jolteon
        [
          ".puff",
          { opacity: [0, 1], scale: [0.3, 1] },
          { at: POOF, duration: SWAP - POOF, ease: "easeOut" },
        ],
      ]);

      const target = avatar.current;
      const box = stage.current;
      const toy = plushRef.current;
      if (stopped || !target || !box || !toy) return;

      // the plushie is placed right on the real profile picture, then moved back to where Jolteon was
      window.scrollTo({ top: 0, behavior: "instant" });
      const end = target.getBoundingClientRect();
      const start = box.getBoundingClientRect();
      Object.assign(toy.style, {
        left: `${end.left}px`,
        top: `${end.top}px`,
        width: `${end.width}px`,
        height: `${end.height}px`,
      });
      const puffs = [...scope.current.querySelectorAll(".puff")];
      const scale = start.width / end.width;
      const x = start.left + start.width / 2 - (end.left + end.width / 2);
      const y = start.top + start.height / 2 - (end.top + end.height / 2);

      await animate([
        [".jumper", { opacity: 0 }, { at: 0, duration: 0.01 }],
        [".storm", { opacity: 0 }, { at: 0, duration: 0.4 }],
        [
          toy,
          {
            opacity: [1, 1],
            x: [x, x],
            y: [y, y],
            scale: [scale * 0.9, scale * 1.06, scale],
          },
          { at: 0, duration: 0.4 },
        ],
        // smoke drifts apart
        ...puffs.map(
          (puff, i): DOMSegmentWithTransition => [
            puff,
            {
              opacity: 0,
              scale: 1.45,
              x: `${PUFFS[i].x * 1.1}%`,
              y: `${PUFFS[i].y * 0.6 - 25}%`,
            },
            { at: 0.02, duration: 0.45, ease: "easeOut" },
          ],
        ),
        // hop into the circle: x is steady while y goes up first, which makes the arc
        [toy, { x: 0 }, { at: HOP, duration: HOP_SECONDS, ease: "easeInOut" }],
        [
          toy,
          { y: [y, Math.min(y, 0) - start.height * 0.25, 0] },
          {
            at: HOP,
            duration: HOP_SECONDS,
            times: [0, 0.45, 1],
            ease: ["easeOut", "easeIn"],
          },
        ],
        [
          toy,
          { scale: [scale, 1, 1.06, 1] },
          { at: HOP, duration: HOP_SECONDS + 0.2, times: [0, 0.78, 0.88, 1] },
        ],
        // the ground and its light stay behind
        [
          ".ground",
          { opacity: 0, scale: 1.4 },
          { at: HOP, duration: 0.3, ease: "easeOut" },
        ],
        [".spotlight", { opacity: 0 }, { at: HOP, duration: 0.5 }],
        // the real picture has no shading, so it has to be gone by the time it lands
        [
          ".plush-shade",
          { opacity: 0 },
          { at: HOP + 0.2, duration: HOP_SECONDS - 0.2 },
        ],
        // the ring shows up as it lands, with a ripple of light
        [
          toy,
          { borderRadius: ["0%", "50%"] },
          { at: HOP + 0.3, duration: 0.3 },
        ],
        [
          ".halo",
          { opacity: [0, 1] },
          { at: HOP + HOP_SECONDS - 0.25, duration: 0.25 },
        ],
        [
          ".ripple",
          { opacity: [0, 0.8, 0], scale: [0.95, 1.1, 1.35] },
          {
            at: HOP + HOP_SECONDS - 0.12,
            duration: 0.42,
            times: [0, 0.25, 1],
            ease: "easeOut",
          },
        ],
      ]);
      if (!stopped) onDone();
    };
    play();
    return () => {
      stopped = true;
    };
  }, [jolteon, scope, animate, avatar, onDone]);

  return (
    <div ref={scope} aria-hidden="true" className="absolute inset-0">
      {jolteon && (
        <>
          <div className="storm absolute inset-0 bg-radial from-accent/0 from-15% to-accent/60 opacity-0 dark:from-black/0 dark:to-black/70" />
          <div className="flash absolute inset-0 bg-radial-[at_60%_40%] from-white to-primary opacity-0" />
          <div className="shaker absolute inset-0 flex items-center justify-center">
            <div
              ref={stage}
              className="relative size-[min(62vw,48dvh,24rem)] shrink-0"
            >
              <div className="spotlight absolute inset-[-45%] bg-radial from-primary/70 to-primary/0 to-65% opacity-0 dark:from-primary/20" />
              <div className="ground absolute inset-x-[8%] top-[86%] h-[16%] bg-radial from-indigo-950/50 via-indigo-950/20 via-40% to-indigo-950/0 to-70% opacity-0 dark:from-black/80 dark:via-black/40 dark:to-black/0" />
              <div className="burst absolute inset-[-40%] bg-radial from-white from-10% via-amber-300/70 via-35% to-amber-300/0 to-70% opacity-0 dark:via-accent-foreground/40 dark:to-accent-foreground/0" />
              <div
                className="jumper absolute inset-0"
                style={{ transform: "translateY(100vh)" }}
              >
                <div className="jolteon absolute inset-0 origin-bottom">
                  <img src={jolteon} alt="" className="size-full" />
                  <div
                    className="absolute inset-0 bg-linear-to-bl from-white/45 via-transparent via-45% to-indigo-950/35"
                    style={cutTo(jolteon)}
                  />
                  <div
                    className="lit absolute inset-0 bg-linear-to-bl from-white via-amber-200/60 via-35% to-amber-200/0 to-70% opacity-0"
                    style={cutTo(jolteon)}
                  />
                  {/* solid white copy with a glow, shown while it's getting zapped */}
                  <img
                    src={jolteon}
                    alt=""
                    className="silhouette absolute inset-0 size-full opacity-0 brightness-0 drop-shadow-[0_0_0.75rem_#7acbfa] invert"
                  />
                </div>
              </div>
              <svg
                viewBox="-50 -50 100 100"
                className="sparks absolute inset-[-15%] overflow-visible fill-none stroke-amber-400 stroke-[1.5] opacity-0 drop-shadow-[0_0_0.4rem_var(--color-amber-300)] [stroke-linejoin:round] dark:stroke-primary"
              >
                {Array.from({ length: SPARKS }, (_, i) => (
                  <path
                    key={i}
                    d={
                      i % 2
                        ? "M38 0L43 -3L44 2L51 -1"
                        : "M41 0L46 3L48 -3L54 2L60 0"
                    }
                    transform={`rotate(${(360 / SPARKS) * i + 12})`}
                  />
                ))}
              </svg>
            </div>
          </div>
          <svg className="bolt absolute inset-0 size-full fill-none opacity-0 [stroke-linejoin:miter]">
            {/* wide blurry glow, then the bolt from its outside in */}
            <path
              d={bolt.main}
              strokeWidth={bolt.width * 4}
              className="main stroke-amber-300/70 blur-lg dark:stroke-accent-foreground/60"
            />
            {bolt.forks.map((d) => (
              <g key={d}>
                <path
                  d={d}
                  strokeWidth={bolt.width * 0.6}
                  className="fork stroke-amber-400 opacity-0 dark:stroke-accent-foreground/60"
                />
                <path
                  d={d}
                  strokeWidth={bolt.width * 0.25}
                  className="fork stroke-white opacity-0"
                />
              </g>
            ))}
            <path
              d={bolt.main}
              strokeWidth={bolt.width * 1.5}
              className="main stroke-amber-500 dark:stroke-accent-foreground/70"
            />
            <path
              d={bolt.main}
              strokeWidth={bolt.width}
              className="main stroke-amber-300 dark:stroke-primary"
            />
            <path
              d={bolt.main}
              strokeWidth={bolt.width * 0.5}
              className="main stroke-white"
            />
          </svg>
        </>
      )}
      <div ref={plushRef} className="absolute rounded-none opacity-0">
        {/* same look as the profile picture in FrontPage, so there's no jump when the page shows */}
        <img
          src={plush}
          alt=""
          className="size-full rounded-[inherit] border-4 border-transparent object-cover"
        />
        <div
          className="plush-shade absolute inset-1 bg-linear-to-bl from-white/45 via-transparent via-45% to-indigo-950/35"
          style={cutTo(plush)}
        />
        <div className="halo absolute inset-0 rounded-full border-4 border-primary opacity-0 shadow-xl shadow-primary/30" />
        <div className="ripple absolute inset-0 rounded-full border-4 border-primary opacity-0 shadow-[0_0_2rem] shadow-primary" />
      </div>
      {jolteon && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative size-[min(62vw,48dvh,24rem)] shrink-0">
            {PUFFS.map((puff) => (
              <div
                key={`${puff.x},${puff.y}`}
                className="absolute"
                style={{
                  width: `${puff.size}%`,
                  height: `${puff.size}%`,
                  left: `${50 + puff.x - puff.size / 2}%`,
                  top: `${50 + puff.y - puff.size / 2}%`,
                }}
              >
                {/* lit from the top right with a shaded underside, the soft edge blends them into one cloud */}
                <div className="puff size-full rounded-full mask-radial-from-25% mask-radial-to-70% bg-radial-[at_66%_24%] from-white via-slate-200 via-45% to-slate-500 to-95% opacity-0 dark:from-zinc-200 dark:via-zinc-400 dark:to-slate-600" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
