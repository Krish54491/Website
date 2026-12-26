// The newest projects, as photos clipped to a wire that can be dragged along it and wiggled, plus a
// fan that blows them around. Phones get a bento of cards instead since there's no room to drag.
// Like PullCord, the styles are set directly every frame so nothing re-renders while it moves
import {
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "motion/react";
import SectionHeading from "../../components/ui/SectionHeading";
import ProjectCard from "../../components/ui/ProjectCard";
import ThemedImage from "../../components/ui/ThemedImage";
import HandHint from "../../components/ui/HandHint";
import { BadgeList } from "../../components/ui/Badge";
import { PROJECT_CARDS } from "../config/projectsConfig";
import { useIsDesktop } from "./Timeline";

const PROJECTS = PROJECT_CARDS.slice(0, 4); // the config is newest first

// All in px, seconds and radians. Angles are how far the bottom of a photo swings to the right.
const STEP = 1 / 120; // fixed step so it's the same on any refresh rate
const WIRE_TOP = 14; // where the ends of the wire are
const SAG = 34; // how much lower its middle is
const GAP = 8; // closest 2 photos can get
const DRAG_FROM = 6; // moving less than this is a click
const PENDULUM = 22; // pull back to hanging straight, higher swings faster
const SWING_DAMPING = 1.2;
const SWING_LENGTH = 220; // higher makes moving a photo swing it less
const MAX_SWING = 0.95;
const SLACK = 0.1; // how far a held photo tilts before its clip starts sliding
const FRICTION = 3.5; // of the clips on the wire
const MAX_DIP = 104; // furthest the wire can be pulled down
const DRIFT_TIME = 9; // gives up on getting home after this, something might be in the way

const FAN_SPEEDS = ["off", "low", "high"] as const;
const FAN_POWER = [0, 0.4, 1];
const SLIDE_FROM = 0.5; // wind stronger than this also slides the photos
const WIND_LINES = [0.2, 0.34, 0.47, 0.62, 0.76]; // heights in the stage, 0 to 1

// where the fan is blowing on screen, and how hard from 0 to 1
export type Wind = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  power: number;
};

type Photo = {
  x: number; // where its clip is on the wire
  v: number;
  angle: number;
  spin: number;
  dip: number; // how far it's pulling the wire down
  dipV: number;
  drift: number; // seconds left to float back to its spot, 0 when it's staying
};

type Held = {
  index: number;
  x: number; // pointer, inside of the stage
  y: number;
  startX: number;
  startY: number;
  offset: number; // from the pointer to where it's holding the photo
  depth: number; // how far under the wire it was grabbed
  moved: boolean;
};

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
// gets harder the further it goes and never reaches max
const resist = (distance: number, max: number) =>
  max * (1 - Math.exp(-distance / max));

export default function ProjectShowcase({
  onMove,
  onWind,
}: {
  onMove?: () => void; // called while photos move, FrontPage re-syncs the plushie obstacles with it
  onWind?: (wind: Wind | null) => void; // called every frame the fan is blowing, null once it stops
}) {
  const isDesktop = useIsDesktop();
  return (
    <section id="projects" className="py-10 sm:py-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 sm:mb-8">
        <SectionHeading title="Projects" className="mb-0! sm:mb-0!" />
        <Link
          to="/projects"
          className="group rounded-md font-semibold underline decoration-primary decoration-2 underline-offset-4 transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring dark:hover:text-primary"
        >
          See all projects{" "}
          <span className="inline-block transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none">
            →
          </span>
        </Link>
      </div>
      {isDesktop ? <PhotoWire onMove={onMove} onWind={onWind} /> : <Bento />}
    </section>
  );
}

// newest project big on top, the rest as rows under it
function Bento() {
  const [newest, ...rest] = PROJECTS;
  if (!newest) return null;
  return (
    <ul className="flex flex-col gap-4">
      <li data-physics="rect" className="relative">
        <ProjectCard
          name={newest.name}
          summary={newest.summary}
          techStack={newest.techStack}
          image={newest.image}
          to={`/projects/${newest.path}`}
          layout="vertical"
        />
        <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground shadow-md">
          Newest
        </span>
      </li>
      {rest.map((project) => (
        <li key={project.path} data-physics="rect">
          <Link
            to={`/projects/${project.path}`}
            className="group flex min-h-36 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-300 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <div className="relative w-2/5 shrink-0 overflow-hidden bg-background">
              <ThemedImage
                light={project.image}
                alt=""
                className="absolute inset-0 size-full"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
              <h3 className="font-bold sm:text-lg">{project.name}</h3>
              <BadgeList items={project.techStack.slice(0, 3)} variant="chip" />
              <span className="mt-auto text-sm font-semibold dark:text-primary">
                View case study ↗
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function PhotoWire({
  onMove,
  onWind,
}: {
  onMove?: () => void;
  onWind?: (wind: Wind | null) => void;
}) {
  const reduced = useReducedMotion() ?? false;
  const [speed, setSpeed] = useState(0); // index in FAN_SPEEDS
  const [dragged, setDragged] = useState(false); // hides the hint after the first drag
  const [holding, setHolding] = useState(-1);

  const bleed = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const wire = useRef<SVGPathElement>(null);
  const fan = useRef<HTMLButtonElement>(null);
  const blades = useRef<SVGGElement>(null);
  const windLines = useRef<(SVGSVGElement | null)[]>([]);
  const outers = useRef<(HTMLLIElement | null)[]>([]); // only moves, plushies bounce off this one
  const inners = useRef<(HTMLDivElement | null)[]>([]); // rotates

  const photos = useRef<Photo[]>(
    PROJECTS.map(() => ({
      x: 0,
      v: 0,
      angle: 0,
      spin: 0,
      dip: 0,
      dipV: 0,
      drift: 0,
    })),
  );
  const held = useRef<Held | null>(null);
  const speedRef = useRef(0);

  // the loop outlives the render it came from
  const onMoveRef = useRef(onMove);
  const onWindRef = useRef(onWind);
  useEffect(() => {
    onMoveRef.current = onMove;
    onWindRef.current = onWind;
  });

  useEffect(() => {
    const el = stage.current;
    const outer = bleed.current;
    if (!el || !outer) return;
    const list = photos.current;
    const last = list.length - 1;
    let width = 0;
    let space = 0; // from the middle of one photo to the next when they touch
    let min = 0; // how far the clips can go on the wire
    let max = 0;
    let fanEdge = 0;
    let wind = 0; // eases to the fan's speed
    let blowing = false; // told FrontPage about it
    let turn = 0; // of the blades, in degrees
    let time = 0;
    let carry = 0;
    let before = 0;
    let frame = 0;
    let seen = false;

    const home = (i: number) =>
      last > 0 ? min + ((max - min) * i) / last : (min + max) / 2;

    // sizes everything to the room there is, photos keep their place along the wire
    const measure = () => {
      const oldMin = min;
      const oldRange = max - min;
      // full width of the screen so a swinging photo doesn't get cut off next to the text column,
      // and clipped there so it never makes the page scroll sideways
      const box = outer.parentElement!.getBoundingClientRect();
      const left = Math.max(0, box.left);
      const right = Math.max(
        0,
        document.documentElement.clientWidth - box.right,
      );
      outer.style.marginInline = `${-left}px ${-right}px`;
      outer.style.paddingInline = `${left}px ${right}px`;

      width = el.clientWidth;
      fanEdge = fan.current?.offsetWidth ?? 0;
      const size = Math.round(clamp((width - fanEdge) * 0.205, 120, 190));
      space = size + GAP;
      min = fanEdge + size / 2 + 6;
      max = width - size / 2;
      let tallest = 0;
      outers.current.forEach((photo) => {
        if (!photo) return;
        photo.style.width = `${size}px`;
        tallest = Math.max(tallest, photo.offsetHeight);
      });
      el.style.height = `${tallest + WIRE_TOP + SAG + 56}px`;
      list.forEach((photo, i) => {
        photo.x =
          oldRange > 0
            ? min + ((photo.x - oldMin) / oldRange) * (max - min)
            : home(i);
      });
      draw();
    };

    // the photos can't go through each other or off the wire. every photo keeps enough room for the
    // ones past it, so one being held can't squash the others into the end either
    const keepApart = () => {
      const h = held.current?.index ?? -1;
      for (let i = 0; i < last; i++) {
        const a = list[i];
        const b = list[i + 1];
        const overlap = space - (b.x - a.x);
        if (overlap <= 0) continue;
        if (i !== h) a.x -= i + 1 === h ? overlap : overlap / 2;
        if (i + 1 !== h) b.x += i === h ? overlap : overlap / 2;
        const hit = a.v - b.v;
        if (hit <= 0) continue; // already moving apart
        // held ones don't get knocked back
        if (i === h) b.v = a.v;
        else if (i + 1 === h) a.v = b.v;
        else {
          a.v -= hit * 0.7;
          b.v += hit * 0.7;
        }
      }
      const limit = (i: number) => {
        const low = min + i * space;
        const high = max - (last - i) * space;
        const photo = list[i];
        if (photo.x < low || photo.x > high) {
          photo.x = clamp(photo.x, low, high);
          photo.v *= -0.25;
        }
      };
      const from = Math.max(h, 0);
      limit(from);
      for (let i = from + 1; i <= last; i++) {
        list[i].x = Math.max(list[i].x, list[i - 1].x + space);
        limit(i);
      }
      for (let i = from - 1; i >= 0; i--) {
        list[i].x = Math.min(list[i].x, list[i + 1].x - space);
        limit(i);
      }
    };

    const step = () => {
      time += STEP;
      const target = reduced ? 0 : FAN_POWER[speedRef.current];
      wind += clamp(target - wind, -STEP * 0.6, STEP * 0.9);
      turn += wind * 1500 * STEP;
      const oldV = list.map((photo) => photo.v);
      const hold = held.current;

      list.forEach((photo, i) => {
        if (hold?.index === i) {
          // tilts towards the pointer first, then the clip gets dragged along behind it. grabbing it
          // close to the clip slides it right away
          const reach = hold.x - hold.offset - photo.x;
          const slack = hold.depth * SLACK;
          const over = Math.sign(reach) * Math.max(0, Math.abs(reach) - slack);
          photo.v += (over * 18 - photo.v) * Math.min(1, STEP * 30);
          const lean = clamp(reach / hold.depth, -0.75, 0.75);
          photo.spin += ((lean - photo.angle) * 320 - photo.spin * 24) * STEP;
          const pull = hold.y - hold.startY;
          const dip = pull > 0 ? resist(pull, MAX_DIP) : -resist(-pull, 10);
          photo.dipV += ((dip - photo.dip) * 500 - photo.dipV * 34) * STEP;
        } else {
          photo.v -= photo.v * FRICTION * STEP;
          photo.dipV += (-photo.dip * 260 - photo.dipV * 9) * STEP;
          photo.spin -=
            (photo.angle * PENDULUM + photo.spin * SWING_DAMPING) * STEP;
          // idle sway, a bit different for each
          photo.spin += Math.sin(time * 1.3 + i * 1.9) * 0.55 * STEP;
          if (wind > 0) {
            const far = 1 - 0.4 * ((photo.x - fanEdge) / width);
            const gust =
              0.75 +
              0.3 * Math.sin(time * 1.9 - i * 0.8) +
              0.2 * Math.sin(time * 4.7 + i * 2.3);
            const flutter = Math.sin(time * 11 + i * 2) * 2.5;
            photo.spin += wind * far * (gust * PENDULUM * 0.5 + flutter) * STEP;
            const slide = Math.max(0, wind - SLIDE_FROM) / (1 - SLIDE_FROM);
            photo.v += slide * far * gust * 420 * STEP;
          } else if (photo.drift > 0) {
            photo.drift = Math.max(0, photo.drift - STEP);
            const away = home(i) - photo.x;
            photo.v += (clamp(away * 1.4, -90, 90) - photo.v) * 3 * STEP;
            if (Math.abs(away) < 0.5 && Math.abs(photo.v) < 1) photo.drift = 0;
          }
        }
        photo.x += photo.v * STEP;
        photo.dip += photo.dipV * STEP;
      });
      keepApart();

      list.forEach((photo, i) => {
        if (hold?.index !== i) {
          // the clip speeding up leaves the rest of the photo behind
          const push = (photo.v - oldV[i]) / STEP / SWING_LENGTH;
          photo.spin -= clamp(push, -70, 70) * STEP;
        }
        photo.angle += photo.spin * STEP;
        if (Math.abs(photo.angle) > MAX_SWING) {
          photo.angle = clamp(photo.angle, -MAX_SWING, MAX_SWING);
          photo.spin *= -0.3;
        }
        if (reduced) photo.angle = photo.spin = 0;
      });
    };

    // height of the wire at x, every photo pulls it into a slight corner
    const wireY = (x: number) => {
      const t = x / width;
      let y = WIRE_TOP + SAG * 4 * t * (1 - t);
      for (const photo of list) {
        const side =
          x < photo.x ? x / photo.x : (width - x) / (width - photo.x);
        y += (photo.dip + 1.5) * side;
      }
      return y;
    };

    const draw = () => {
      if (!width) return;
      const xs = list.map((photo) => photo.x);
      for (let i = 0; i <= 32; i++) xs.push((width * i) / 32);
      xs.sort((a, b) => a - b);
      wire.current?.setAttribute(
        "d",
        `M${xs.map((x) => `${x.toFixed(1)} ${wireY(x).toFixed(1)}`).join("L")}`,
      );
      let moved = false;
      list.forEach((photo, i) => {
        const inner = inners.current[i];
        const el = outers.current[i];
        if (!inner || !el) return;
        // eighths of a pixel, so the size read back by syncObstacles stays exactly the same and it
        // can move the plushies' obstacle instead of making a new one
        const x = Math.round((photo.x - space / 2 + GAP / 2) * 8) / 8;
        const y = Math.round(wireY(photo.x) * 8) / 8;
        const move = `translate(${x}px, ${y}px)`;
        if (el.style.transform !== move) {
          el.style.transform = move;
          moved = true;
        }
        inner.style.transform = `rotate(${(-photo.angle).toFixed(4)}rad)`;
      });
      blades.current?.setAttribute(
        "transform",
        `rotate(${(turn % 360).toFixed(1)})`,
      );
      windLines.current.forEach((line, i) => {
        if (!line) return;
        const t = (time * (0.35 + wind * 0.45) + i * 0.37) % 1;
        const x = fanEdge + t * (width - fanEdge);
        line.style.transform = `translateX(${x.toFixed(1)}px)`;
        line.style.opacity = `${wind * 0.55 * Math.sin(t * Math.PI)}`;
      });
      if (moved) onMoveRef.current?.();
    };

    const tellWind = () => {
      if (wind > 0.02) {
        const box = el.getBoundingClientRect();
        blowing = true;
        onWindRef.current?.({
          left: box.left + fanEdge * 0.8,
          right: document.documentElement.clientWidth,
          top: box.top,
          bottom: box.bottom,
          power: wind,
        });
      } else if (blowing) {
        blowing = false;
        onWindRef.current?.(null);
      }
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      carry += before ? Math.min((now - before) / 1000, 0.05) : STEP;
      before = now;
      while (carry >= STEP) {
        step();
        carry -= STEP;
      }
      draw();
      tellWind();
    };

    // stops completely while it's off screen
    const viewObserver = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) {
        // little swing the first time it's scrolled to
        if (!seen)
          list.forEach((p, i) => (p.spin = (i % 2 ? -1 : 1) * (1.2 + i * 0.2)));
        seen = true;
        before = 0;
        frame = requestAnimationFrame(tick);
      } else {
        blowing = false;
        onWindRef.current?.(null);
      }
    });
    measure();
    viewObserver.observe(el);
    // photos too, their height changes once the fonts load
    const sizeObserver = new ResizeObserver(measure);
    sizeObserver.observe(outer.parentElement!);
    inners.current.forEach((inner) => inner && sizeObserver.observe(inner));
    return () => {
      cancelAnimationFrame(frame);
      viewObserver.disconnect();
      sizeObserver.disconnect();
      held.current = null;
      onWindRef.current?.(null);
    };
  }, [reduced]);

  const changeSpeed = () => {
    const next = (speed + 1) % FAN_SPEEDS.length;
    setSpeed(next);
    speedRef.current = next;
    // everything floats back to its spot once the fan's off, and only then
    for (const photo of photos.current)
      photo.drift = next === 0 ? DRIFT_TIME : 0;
  };

  const pointerSpot = (event: PointerEvent) => {
    const box = stage.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const grab = (index: number) => (event: PointerEvent<HTMLElement>) => {
    if (held.current || event.button !== 0) return;
    const { x, y } = pointerSpot(event);
    const photo = photos.current[index];
    const outer = outers.current[index]!;
    const depth = Math.max(
      40,
      event.clientY - outer.getBoundingClientRect().top,
    );
    event.currentTarget.setPointerCapture(event.pointerId);
    photo.drift = 0; // it stays where it's put
    held.current = {
      index,
      x,
      y,
      startX: x,
      startY: y,
      offset: x - photo.x - photo.angle * depth,
      depth,
      moved: false,
    };
    setHolding(index);
  };

  const drag = (event: PointerEvent) => {
    const hold = held.current;
    if (!hold) return;
    const { x, y } = pointerSpot(event);
    hold.x = x;
    hold.y = y;
    if (
      !hold.moved &&
      Math.hypot(x - hold.startX, y - hold.startY) > DRAG_FROM
    ) {
      hold.moved = true;
      setDragged(true);
    }
  };

  const wasDragged = useRef(false); // the click comes after letting go
  const letGo = () => {
    if (!held.current) return;
    wasDragged.current = held.current.moved;
    held.current = null;
    setHolding(-1);
  };

  const stopDragClick = (event: MouseEvent) => {
    // detail is 0 when it's from the keyboard, those always open it
    if (wasDragged.current && event.detail > 0) event.preventDefault();
    wasDragged.current = false;
  };

  return (
    <div ref={bleed} className="overflow-x-clip">
      <div ref={stage} className="relative select-none">
        {WIND_LINES.map((height, i) => (
          <svg
            key={height}
            ref={(el) => {
              windLines.current[i] = el;
            }}
            viewBox="0 0 90 12"
            aria-hidden="true"
            className="pointer-events-none absolute left-0 h-3 w-22 fill-none stroke-accent stroke-2 opacity-0 [stroke-linecap:round] dark:stroke-accent-foreground"
            style={{ top: `${height * 100}%` }}
          >
            <path d="M2 6C16 0 26 12 42 6S70 2 88 6" />
          </svg>
        ))}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          <path
            ref={wire}
            className="fill-none stroke-zinc-500 stroke-[2.5] [stroke-linejoin:round]"
          />
        </svg>
        <ul>
          {PROJECTS.map((project, i) => (
            <li
              key={project.path}
              ref={(el) => {
                outers.current[i] = el;
              }}
              data-physics="rect"
              data-radius="4"
              className={`absolute top-0 left-0 ${holding === i ? "z-10" : ""}`}
            >
              {/* turns around the top middle, which is right on the wire */}
              <div
                ref={(el) => {
                  inners.current[i] = el;
                }}
                className="origin-top pt-2"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 left-1/2 z-10 h-7 w-3 -translate-x-1/2 rounded-[3px] border border-black/30 bg-primary shadow-sm"
                />
                <Link
                  to={`/projects/${project.path}`}
                  draggable={false}
                  onPointerDown={grab(i)}
                  onPointerMove={drag}
                  onPointerUp={letGo}
                  onPointerCancel={letGo}
                  onLostPointerCapture={letGo}
                  onClick={stopDragClick}
                  // or matter's mouse on the body would grab a plushie behind the photo too
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  className={`block touch-pan-y rounded-sm border border-border bg-card p-2 pb-3 text-card-foreground transition-shadow duration-300 hover:shadow-xl hover:shadow-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:p-2.5 lg:pb-4 ${holding === i ? "cursor-grabbing shadow-xl shadow-primary/40" : "cursor-grab shadow-lg shadow-black/15"}`}
                >
                  <ThemedImage
                    light={project.image}
                    alt=""
                    className="pointer-events-none aspect-square w-full bg-background"
                  />
                  <h3 className="mt-2.5 text-sm leading-tight font-bold lg:text-base">
                    {project.name}
                  </h3>
                  <p className="mt-1 line-clamp-3 text-xs text-muted-foreground lg:text-[13px] lg:leading-snug">
                    {project.summary}
                  </p>
                  <BadgeList
                    items={project.techStack.slice(0, 2)}
                    variant="chip"
                    className="mt-2.5 hidden lg:flex"
                  />
                </Link>
              </div>
            </li>
          ))}
        </ul>
        {!reduced && (
          <button
            ref={fan}
            type="button"
            onClick={changeSpeed}
            aria-label={`Fan, ${FAN_SPEEDS[speed]}`}
            title={`Fan: ${FAN_SPEEDS[speed]}`}
            className="absolute bottom-6 left-0 w-22 cursor-pointer rounded-xl transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:w-28"
          >
            <Fan speed={speed} blades={blades} />
          </button>
        )}
        <HandHint
          className={`absolute right-[22%] bottom-0 transition-opacity duration-500 motion-reduce:transition-none ${dragged ? "opacity-0" : ""}`}
        >
          drag me!
        </HandHint>
      </div>
    </div>
  );
}

// retro desk fan turned to the right, the head is squished sideways to look angled
function Fan({
  speed,
  blades,
}: {
  speed: number;
  blades: RefObject<SVGGElement | null>;
}) {
  // plain grays on purpose, it's a normal fan and not part of the section's theme
  const metal = "stroke-neutral-700 dark:stroke-neutral-400";
  const body = "fill-neutral-100 dark:fill-neutral-200";
  return (
    <svg
      viewBox="0 0 120 210"
      aria-hidden="true"
      className="block w-full overflow-visible"
    >
      {/* stand and base */}
      <path
        d="M50 96 58 176"
        className={`fill-none stroke-10 [stroke-linecap:round] ${metal}`}
      />
      <path
        d="M22 204c0-20 14-30 38-30s38 10 38 30z"
        className={`stroke-3 [stroke-linejoin:round] ${body} ${metal}`}
      />
      {/* motor behind the cage */}
      <rect
        x="14"
        y="52"
        width="44"
        height="36"
        rx="15"
        className={`stroke-3 ${body} ${metal}`}
      />
      <g transform="translate(66 70) scale(0.76 1)">
        <circle r="60" className="fill-card/70" />
        <g ref={blades}>
          {[0, 90, 180, 270].map((angle) => (
            <path
              key={angle}
              d="M0 0C-6-20-26-34-18-50-4-58 20-46 16-26 14-12 6-6 0 0Z"
              transform={`rotate(${angle})`}
              className="fill-neutral-400 stroke-black/25 stroke-[1.5] dark:fill-neutral-600"
            />
          ))}
        </g>
        <g className={`fill-none ${metal}`}>
          <circle r="60" className="stroke-5" />
          <circle r="42" className="stroke-[1.5]" />
          <circle r="25" className="stroke-[1.5]" />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M0-10V-60"
              transform={`rotate(${i * 30})`}
              className="stroke-[1.5]"
            />
          ))}
        </g>
        <circle r="11" className={`stroke-3 ${body} ${metal}`} />
      </g>
      {/* dial, points at off, low or high */}
      {[-50, 0, 50].map((angle, i) => (
        <circle
          key={angle}
          cx={60 + Math.sin((angle * Math.PI) / 180) * 15}
          cy={194 - Math.cos((angle * Math.PI) / 180) * 15}
          r="2"
          className={i === speed ? "fill-black" : "fill-black/30"}
        />
      ))}
      <g
        style={{
          transform: `translate(60px, 194px) rotate(${(speed - 1) * 50}deg)`,
          transition: "transform 0.2s",
        }}
      >
        <circle r="8" className="fill-zinc-800" />
        <path
          d="M0-1V-7"
          className="stroke-white stroke-2 [stroke-linecap:round]"
        />
      </g>
    </svg>
  );
}
