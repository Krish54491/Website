// Everything is black, a wire from each side plugs into the other, and the light from it brings up the page.
// to only use the generic one, swap ToolsTransition for RevealTransition in Tools.tsx and remove the intro and replay button
import { useEffect, useRef, type ReactNode } from "react";
import { useAnimate } from "motion/react";
import RevealTransition from "./RevealTransition";
import { IntroOverlay, type Intro } from "./SectionIntro";

const FADE_SECONDS = 0.3;

// seconds since the start
const ARRIVE = 0.75; // both wires are in view, facing each other
const PLUG = 0.95;
const CONNECT = 1.12;
const SETTLE = 1.55; // the light has grown and starts turning into the page's background
const END = 1.9;

const GAP = 46; // how far each wire stops from the middle before plugging in

export default function ToolsTransition({
  intro,
  children,
}: {
  intro: Intro;
  children: ReactNode;
}) {
  return (
    <>
      <RevealTransition ready={!intro.playing}>{children}</RevealTransition>
      <IntroOverlay intro={intro} fadeSeconds={FADE_SECONDS}>
        <Wires onDone={intro.finish} />
      </IntroOverlay>
    </>
  );
}

// both go from the connector out past the edge of the screen, 0,0 is where they meet
const LEFT_CABLE = "M-150 0C-300 0 -330 110 -520 120S-1100 40 -3000 60";
const RIGHT_CABLE = "M150 0C300 0 330 -110 520 -120S1100 -40 3000 -60";

function Cable({ d }: { d: string }) {
  return (
    <>
      <path d={d} strokeWidth="18" className="stroke-slate-800" />
      <path d={d} strokeWidth="12" className="stroke-slate-700" />
      {/* light along the top */}
      <path
        d={d}
        strokeWidth="2.5"
        transform="translate(0 -4)"
        className="stroke-slate-400/70"
      />
      {/* power running away from the connection */}
      <path
        d={d}
        strokeWidth="10"
        className="power stroke-primary opacity-0 blur-[3px]"
      />
      <path d={d} strokeWidth="3" className="power stroke-white opacity-0" />
    </>
  );
}

// rubber grip where the cable goes into the connector, drawn for the right side
function Grip() {
  return (
    <>
      <path d="M128 -15L168 -10V10L128 15Z" fill="url(#wire-rubber)" />
      <path
        d="M138 -13V13M147 -12V12M156 -11V11"
        strokeWidth="2.5"
        className="stroke-black/60"
      />
      <rect
        x="42"
        y="-21"
        width="90"
        height="42"
        rx="7"
        fill="url(#wire-rubber)"
      />
      <rect x="112" y="-21" width="6" height="42" className="fill-primary" />
    </>
  );
}

function Wires({ onDone }: { onDone: () => void }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const drawing = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!drawing.current) return;
    // svg units from the middle to just past the edge of the screen
    const scale = drawing.current.getBoundingClientRect().width / 800;
    const outside = window.innerWidth / 2 / scale + 60;

    const animation = animate([
      [".wire", { opacity: 1 }, { at: 0, duration: 0.01 }],
      [
        ".left",
        { x: [-outside, -GAP] },
        { at: 0.05, duration: ARRIVE - 0.05, ease: [0.16, 1, 0.3, 1] },
      ],
      [
        ".right",
        { x: [outside, GAP] },
        { at: 0.05, duration: ARRIVE - 0.05, ease: [0.16, 1, 0.3, 1] },
      ],
      // pull back a little, then plug in
      [
        ".left",
        { x: [-GAP, -GAP - 8, 0] },
        { at: PLUG - 0.1, duration: CONNECT - PLUG + 0.1, ease: "easeIn" },
      ],
      [
        ".right",
        { x: [GAP, GAP + 8, 0] },
        { at: PLUG - 0.1, duration: CONNECT - PLUG + 0.1, ease: "easeIn" },
      ],
      [
        ".glow",
        { opacity: [0, 1, 0.8, 1], scale: [0.3, 1, 0.95, 3] },
        { at: CONNECT, duration: END - CONNECT, times: [0, 0.2, 0.35, 1] },
      ],
      [
        ".seam",
        { opacity: [0, 1], scaleY: [0.4, 1] },
        { at: CONNECT, duration: 0.08 },
      ],
      [
        ".power",
        { pathLength: [0, 0.5], opacity: [1, 1] },
        { at: CONNECT, duration: 0.45, ease: "easeOut" },
      ],
      // the light settles into the page's background, so the page can come in on top of it
      [
        ".backdrop",
        { opacity: [0, 1] },
        { at: SETTLE, duration: END - SETTLE, ease: "easeInOut" },
      ],
    ]);
    let stopped = false;
    animation.then(() => {
      if (!stopped) onDone();
    });
    return () => {
      stopped = true;
      animation.stop();
    };
  }, [animate, onDone]);

  return (
    <div
      ref={scope}
      aria-hidden="true"
      className="absolute inset-0 flex items-center justify-center bg-black"
    >
      <div className="glow absolute size-[min(110vw,44rem)] bg-radial from-white via-primary/60 via-25% to-primary/0 to-70% opacity-0" />
      <svg
        ref={drawing}
        viewBox="-400 -100 800 200"
        className="w-[clamp(34rem,65vw,68rem)] shrink-0 overflow-visible fill-none"
      >
        <defs>
          <linearGradient id="wire-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6b7280" />
            <stop offset="0.22" stopColor="#f8fafc" />
            <stop offset="0.45" stopColor="#a8b0bd" />
            <stop offset="0.75" stopColor="#4b5563" />
            <stop offset="1" stopColor="#9ca3af" />
          </linearGradient>
          <linearGradient id="wire-rubber" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#475569" />
            <stop offset="0.2" stopColor="#64748b" />
            <stop offset="0.5" stopColor="#334155" />
            <stop offset="1" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        {/* plug, its pin slides into the socket which is drawn over it */}
        <g className="wire left opacity-0">
          <Cable d={LEFT_CABLE} />
          <g transform="scale(-1 1)">
            <Grip />
          </g>
          <rect
            x="-44"
            y="-16"
            width="44"
            height="32"
            rx="2"
            fill="url(#wire-metal)"
          />
          <path
            d="M-34 -16V16M-27 -16V16M-20 -16V16"
            strokeWidth="2"
            className="stroke-black/35"
          />
          <path d="M0 -7H28L35 -3V3L28 7H0Z" fill="url(#wire-metal)" />
        </g>
        <g className="wire right opacity-0">
          <Cable d={RIGHT_CABLE} />
          <Grip />
          <rect y="-16" width="44" height="32" rx="2" fill="url(#wire-metal)" />
          <path d="M4 -16V16" strokeWidth="2" className="stroke-black/35" />
        </g>
        <rect
          x="-2"
          y="-24"
          width="4"
          height="48"
          rx="2"
          className="seam fill-white opacity-0 drop-shadow-[0_0_0.5rem_white]"
        />
      </svg>
      <div className="backdrop absolute inset-0 bg-background opacity-0" />
    </div>
  );
}
