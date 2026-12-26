import SectionHeading from "../../components/ui/SectionHeading";
import {
  WhirlpoolConicButton,
  CenterPillFillButton,
} from "../../components/ui/Buttons";
import TarotSkills from "./skills/TarotSkills";
import Timeline from "./Timeline";
import ProjectShowcase from "./ProjectShowcase";
import { ABOUT, HERO, TIMELINE } from "../config/homeConfig";
import { krish_resume, POSSIBLE_PLUSHES } from "../utils/constants";
import { useRef, useEffect, useState } from "react";
import PlushSpawner from "./PlushSpawner";
import {
  Engine,
  Render,
  Runner,
  Bodies,
  Body,
  Composite,
  Events,
  Mouse,
  MouseConstraint,
  Query,
  Vertices,
} from "matter-js";
import MePhoto from "../../assets/home/Me.webp";
// Blog section("Want to know more here's my blog!") is shelved until there's a backend for it, see blogConfig.ts

const PLUSH_SIZE = 50; // size of the biggest side of the visible plushie in px
const WALL = 300; // wall thickness, thick so fast plushies don't tunnel through
const WALL_LENGTH = 10000; // long enough that resizing only has to move the walls
// obstacles are their own collision category so the mouse can't grab them
const OBSTACLE_CATEGORY = 0x0002;
const THRESHOLD = 0; // how high alpha needs to be alpha > threshold
const weights = [
  { rarity: 3, weight: 0.5 },
  {
    rarity: 4,
    weight: 0.35,
  },
  {
    rarity: 5,
    weight: 0.15,
  },
];
const RING_REROLL = 60; // ms between the electricity changing shape
const CLICKS_TO_HOLE = 10; // clicks after the first one (jolteon) to open the black hole
// black hole timeline in ms, starting from the last click
const HOLE_OPENED = 600;
const HOLE_SHRINKS = 9000;
const HOLE_BURSTS = 10000;
const HOLE_DONE = 10700; // last plushie is thrown out by now

function findPixelAlpha(x, y, width) {
  return (y * width + x) * 4 + 3; // red channel +3 to get alpha
}

// traced shapes by image path, so each image only gets scanned once
const shapeCache = new Map();

// trace the visible pixels of an image into a convex hull scaled to PLUSH_SIZE, plus
// where the hull's centre sits in the image so the sprite can be lined up with the body.
// returns null if the image can't be read (e.g. another site that blocks it)
function getPlushShape(img, path, save = true, scaleProvided = null) {
  if (shapeCache.has(path) && save) return shapeCache.get(path);
  const width = img.naturalWidth;
  const height = img.naturalHeight;

  // never added to the page, it's just scratch space to read the pixels from
  const scratch = document.createElement("canvas");
  scratch.width = width;
  scratch.height = height;
  const ctx = scratch.getContext("2d");
  ctx.drawImage(img, 0, 0);
  let data;
  try {
    data = ctx.getImageData(0, 0, width, height).data;
  } catch {
    return null; // tainted canvas, the image's site didn't allow reading it
  }

  // only the leftmost and rightmost solid pixel of each row can be on the hull,
  // corners of both pixels are used so the hull covers them fully
  const points = [];
  for (let y = 0; y < height; y++) {
    let left = 0;
    while (left < width && data[findPixelAlpha(left, y, width)] <= THRESHOLD)
      left++;
    if (left === width) continue; // empty row
    let right = width - 1;
    while (data[findPixelAlpha(right, y, width)] <= THRESHOLD) right--;
    points.push(
      { x: left, y },
      { x: right + 1, y },
      { x: left, y: y + 1 },
      { x: right + 1, y: y + 1 },
    );
  }
  if (points.length === 0) return null; // fully transparent image

  const hull = Vertices.hull(points);
  // scale by the visible part, not the whole image, so transparent padding doesn't shrink it
  const xs = hull.map((p) => p.x);
  const ys = hull.map((p) => p.y);
  const visibleSize = Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
  const scale = scaleProvided ? scaleProvided : PLUSH_SIZE / visibleSize;
  // body.position ends up at the hull's centre of mass, so the sprite needs to be
  // drawn with that same image pixel on it (offsets are fractions of the full image)
  const centre = Vertices.centre(hull);

  const shape = {
    vertices: hull.map((p) => ({ x: p.x * scale, y: p.y * scale })),
    scale,
    xOffset: centre.x / width,
    yOffset: centre.y / height,
  };
  if (save) {
    shapeCache.set(path, shape);
  }
  return shape;
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const ease = (t) => t * t * (3 - 2 * t); // slow start and end
const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// colors come from index.css so they follow light/dark mode
function getEffectColors() {
  const css = getComputedStyle(document.documentElement);
  const read = (name) => css.getPropertyValue(name).trim();
  return {
    core: read("--electric-core"),
    glow: read("--electric-glow"),
    hot: read("--hole-hot"),
    warm: read("--hole-warm"),
    cool: read("--hole-cool"),
    space: read("--hole-space"),
  };
}

// random numbers from -1 to 1 that the bolts are bent by
const rollJags = (amount) =>
  Array.from({ length: amount }, () => Math.random() * 2 - 1);

// everything random about the ring, rerolled every RING_REROLL ms so it flickers
function rollRing() {
  return {
    loops: [rollJags(64), rollJags(48)],
    arcs: [rollJags(12), rollJags(12), rollJags(12)],
    // small bolts that jump off the ring and land back on it a bit further along
    jumps: Array.from({ length: 4 }, () => ({
      angle: Math.random() * Math.PI * 2,
      length: 0.25 + Math.random() * 0.45,
      height: 0.05 + Math.random() * 0.1,
      jags: rollJags(9),
    })),
    sparks: Array.from({ length: 5 }, () => ({
      angle: Math.random() * Math.PI * 2,
      distance: Math.random(),
    })),
  };
}

// wide see-through strokes under a thin bright one looks like a glow, and is a lot
// cheaper than the canvas' own shadowBlur. all the glows go first so none of them end up
// covering the yellow of another bolt. bolts are { path, width, alpha }
function strokeBolts(ctx, bolts, colors) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const layers = [
    { color: colors.glow, wider: 5, fainter: 0.14 },
    { color: colors.glow, wider: 2.2, fainter: 0.4 },
    { color: colors.core, wider: 1, fainter: 1 },
  ];
  for (const { color, wider, fainter } of layers) {
    ctx.strokeStyle = color;
    for (const { path, width, alpha } of bolts) {
      ctx.globalAlpha = alpha * fainter;
      ctx.lineWidth = width * wider;
      ctx.stroke(path);
    }
  }
}

// electricity around the pfp. pointer is null when there's nothing close to zap,
// near is how close it is from 0 to 1, power is how unstable the clicks made it (also 0 to 1)
function drawRing(ctx, { x, y, r }, ring, colors, pointer, near, power) {
  const at = (angle, radius) => [
    x + Math.cos(angle) * radius,
    y + Math.sin(angle) * radius,
  ];
  const energy = Math.max(near * 0.7, power);
  const width = Math.max(1.5, r * 0.016);
  const bolts = [];

  // edges of the photo get darker with every click
  if (power > 0) {
    const shade = ctx.createRadialGradient(x, y, r * 0.25, x, y, r * 0.98);
    shade.addColorStop(0, `${colors.space}00`);
    shade.addColorStop(1, colors.space);
    ctx.globalAlpha = power * 0.9;
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.97, 0, Math.PI * 2);
    ctx.fill();
  }

  ring.loops.forEach((jags, i) => {
    const path = new Path2D();
    const wobble = r * (0.025 + 0.035 * energy) * (i + 1);
    jags.forEach((jag, n) =>
      path.lineTo(
        ...at((n / jags.length) * Math.PI * 2 + i, r * 1.02 + jag * wobble),
      ),
    );
    path.closePath();
    bolts.push({
      path,
      width: width / (1 + i * 0.5),
      alpha: 0.8 + 0.2 * energy,
    });
  });

  // the calmer the ring is the fewer jumps it does
  ring.jumps.slice(0, 1 + Math.round(energy * 3)).forEach((jump) => {
    const path = new Path2D();
    jump.jags.forEach((jag, n) => {
      const t = n / (jump.jags.length - 1);
      const bump = Math.sin(t * Math.PI);
      const height = jump.height * (1 + energy) * bump + jag * 0.03 * bump;
      path.lineTo(...at(jump.angle + t * jump.length, r * (1.03 + height)));
    });
    bolts.push({ path, width: width * 0.8, alpha: 0.85 });
  });
  strokeBolts(ctx, bolts, colors);

  ctx.fillStyle = colors.core;
  ctx.globalAlpha = 0.9;
  ring.sparks.slice(0, 1 + Math.round(energy * 4)).forEach((spark) => {
    const [sx, sy] = at(spark.angle, r * (1.06 + spark.distance * 0.18));
    ctx.beginPath();
    ctx.arc(sx, sy, width * 0.9, 0, Math.PI * 2);
    ctx.fill();
  });

  // touch screens have the spawn button hanging off the bottom of the ring (RingButton in
  // PlushSpawner), so rub the electricity out there to keep its text readable
  if (window.matchMedia("(pointer: coarse)").matches) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1;
    ctx.lineWidth = r * 0.24;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.05, Math.PI * 0.34, Math.PI * 0.66);
    ctx.stroke();
    ctx.restore();
  }

  if (pointer && near > 0.02) {
    const arcs = [];
    const toPointer = Math.atan2(pointer.y - y, pointer.x - x);
    ring.arcs.forEach((jags, i) => {
      // each arc leaves the ring from a slightly different spot
      const [sx, sy] = at(
        toPointer + (i - 1) * 0.28 + jags[0] * 0.08,
        r * 1.02,
      );
      const dx = pointer.x - sx;
      const dy = pointer.y - sy;
      const path = new Path2D();
      jags.forEach((jag, n) => {
        const t = n / (jags.length - 1);
        // 0 at both ends so it always touches the ring and the pointer
        const bend = Math.sin(t * Math.PI) * (jag * 0.13 + (i - 1) * 0.12);
        path.lineTo(sx + dx * t - dy * bend, sy + dy * t + dx * bend);
      });
      arcs.push({ path, width: width * (i === 1 ? 1 : 0.65), alpha: near });
    });
    // where it hits
    const hit = r * 0.13 * near;
    const flash = ctx.createRadialGradient(
      pointer.x,
      pointer.y,
      0,
      pointer.x,
      pointer.y,
      hit * 2,
    );
    flash.addColorStop(0, colors.core);
    flash.addColorStop(0.3, `${colors.glow}88`);
    flash.addColorStop(1, `${colors.glow}00`);
    ctx.globalAlpha = near;
    ctx.fillStyle = flash;
    ctx.fillRect(pointer.x - hit * 2, pointer.y - hit * 2, hit * 4, hit * 4);
    const path = new Path2D();
    ring.sparks.forEach(({ angle, distance }) => {
      const from = hit * (0.5 + distance * 0.5);
      const to = from + hit * (0.4 + distance);
      path.moveTo(
        pointer.x + Math.cos(angle) * from,
        pointer.y + Math.sin(angle) * from,
      );
      path.lineTo(
        pointer.x + Math.cos(angle) * to,
        pointer.y + Math.sin(angle) * to,
      );
    });
    arcs.push({ path, width: width * 0.65, alpha: near });
    strokeBolts(ctx, arcs, colors);
  }
  ctx.globalAlpha = 1;
}

// Interstellar looking black hole. r is the pfp's radius, open is how open the hole is
// from 0 to 1, spin is how long the disc has been spinning for in seconds, fade is its opacity
function drawHole(ctx, { x, y, r }, colors, open, spin, fade = 1) {
  if (open <= 0) return;
  const size = r * open;
  const horizon = size * 0.44; // radius of the black part
  const TILT = -0.32;
  const FLAT = 0.2; // how squished the disc is, since it's seen almost from the side
  ctx.save();
  ctx.translate(x, y);

  // dark space around it, without this the glow is invisible on the light mode background
  const space = ctx.createRadialGradient(0, 0, horizon, 0, 0, size * 1.75);
  space.addColorStop(0, colors.space);
  space.addColorStop(0.3, `${colors.space}e6`);
  space.addColorStop(0.62, `${colors.cool}4d`);
  space.addColorStop(1, `${colors.cool}00`);
  ctx.fillStyle = space;
  ctx.globalAlpha = fade;
  ctx.beginPath();
  ctx.arc(0, 0, size * 1.75, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(TILT);
  ctx.globalCompositeOperation = "lighter";

  // the side spinning towards you is brighter
  const makeSide = (color, reach) => {
    const side = ctx.createLinearGradient(-reach, 0, reach, 0);
    side.addColorStop(0, color);
    side.addColorStop(0.55, `${color}b3`);
    side.addColorStop(1, `${color}59`);
    return side;
  };
  // lots of thin squished circles with moving gaps in them make up the disc
  const RINGS = 20;
  const drawDisc = (from, to) => {
    for (let i = 0; i < RINGS; i++) {
      const t = i / (RINGS - 1); // 0 is the inside
      const radius = size * lerp(0.56, 1.5, t);
      const color = t < 0.25 ? colors.hot : t < 0.7 ? colors.warm : colors.cool;
      ctx.strokeStyle = makeSide(color, radius);
      ctx.lineWidth = size * 0.055;
      // solid part so there's never a hole in it, then the moving streaks
      ctx.setLineDash([]);
      ctx.globalAlpha = fade * 0.22 * (1 - t * 0.75);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * FLAT, 0, from, to);
      ctx.stroke();
      ctx.lineWidth = size * 0.022;
      ctx.setLineDash([
        radius * (0.5 + ((i * 7) % 5) * 0.18),
        radius * (0.25 + ((i * 3) % 4) * 0.14),
      ]);
      // the inside goes around faster
      ctx.lineDashOffset = -spin * size * lerp(2.6, 0.8, t) + i * 37;
      ctx.globalAlpha = fade * 0.6 * (1 - t * 0.7);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  };

  drawDisc(Math.PI, Math.PI * 2); // back half

  // light from the back of the disc bent over the top and under the bottom
  const BENDS = 9;
  for (let i = 0; i < BENDS; i++) {
    const t = i / (BENDS - 1);
    const radius = lerp(horizon * 1.06, size * 0.74, t);
    ctx.strokeStyle = makeSide(
      t < 0.35 ? colors.hot : t < 0.8 ? colors.warm : colors.cool,
      radius,
    );
    ctx.lineWidth = size * 0.05;
    ctx.globalAlpha = fade * (0.42 * (1 - t) ** 1.3 + 0.03);
    ctx.beginPath();
    ctx.arc(0, 0, radius, Math.PI, Math.PI * 2);
    ctx.stroke();
    // the bottom one is thinner and dimmer
    ctx.globalAlpha *= 0.55;
    ctx.beginPath();
    ctx.arc(0, 0, lerp(horizon * 1.04, size * 0.58, t), 0, Math.PI);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = fade;
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(0, 0, horizon, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors.hot;
  ctx.lineWidth = Math.max(1, size * 0.014);
  ctx.stroke();

  ctx.globalCompositeOperation = "lighter";
  drawDisc(0, Math.PI); // front half goes over the black part
  ctx.restore();
}

// flash and shockwave when the hole bursts, t goes from 0 to 1
function drawBurst(ctx, { x, y, r }, colors, t) {
  const out = 1 - (1 - t) ** 3; // fast then slow
  ctx.save();
  const flash = ctx.createRadialGradient(x, y, 0, x, y, r * (1 + out * 1.5));
  flash.addColorStop(0, colors.hot);
  flash.addColorStop(0.5, `${colors.warm}88`);
  flash.addColorStop(1, `${colors.cool}00`);
  ctx.globalAlpha = (1 - t) ** 2;
  ctx.fillStyle = flash;
  ctx.beginPath();
  ctx.arc(x, y, r * (1 + out * 1.5), 0, Math.PI * 2);
  ctx.fill();
  [colors.warm, colors.cool].forEach((color, i) => {
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.09 * (1 - t) + 1;
    ctx.beginPath();
    ctx.arc(x, y, r * (0.8 + out * (3.2 - i * 0.7)), 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();
}

export default function FrontPage() {
  // plushies live in a matter.js world drawn on a canvas behind the page,
  // clicking the pfp adds one and they can be dragged around with the mouse
  const canvas = useRef();
  //Matter.js references
  const engine = useRef();
  const render = useRef();
  const runner = useRef();
  const mouse = useRef();
  const mouseConstraint = useRef();
  const walls = useRef({});
  const [holding, setHolding] = useState(false); // check if user is holding plush
  const obstacles = useRef([]); // { el, body, w, h }
  const main = useRef();
  const [clicked, setClicked] = useState(false);
  const [photo, setPhoto] = useState(HERO.avatar);
  const profileImg = useRef();
  const ringCanvas = useRef();
  const pfpClicks = useRef(0); // clicks towards the black hole
  // null unless there's a black hole: { time, caught, swallowed, still, bursted, photo }
  const blackHole = useRef(null);
  // where the projects' fan is blowing on screen, null while it's off
  const fanWind = useRef(null);
  // electric ring, on its own canvas since it has to go over the pfp and the plushies don't
  useEffect(() => {
    const el = ringCanvas.current;
    const ctx = el.getContext("2d");
    let frame;
    let lastTime = 0;
    let lastRoll = -Infinity;
    let ring;
    let colors;
    let pointer = null; // where the mouse or finger is on screen
    let near = 0;
    let drawn = null; // area drawn on last frame, so only that has to be cleared

    const movePointer = (e) => (pointer = { x: e.clientX, y: e.clientY });
    // fingers stop existing once lifted, the mouse is still there after a click
    const liftPointer = (e) => {
      if (e.pointerType !== "mouse") pointer = null;
    };
    const losePointer = () => (pointer = null);

    const draw = (now) => {
      if (!profileImg.current) return; // page is being left
      frame = requestAnimationFrame(draw);
      const delta = Math.min(now - lastTime, 100);
      lastTime = now;

      const ratio = window.devicePixelRatio;
      const width = Math.round(el.clientWidth * ratio);
      const height = Math.round(el.clientHeight * ratio);
      if (el.width !== width || el.height !== height) {
        el.width = width; // changing the size also clears it
        el.height = height;
        drawn = null;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (drawn) ctx.clearRect(...drawn);
      drawn = null;

      const pfp = getPfp();
      const reach = pfp.r * 2.6; // far enough for the arcs and their sparks
      const offScreen = pfp.y + reach < 0 || pfp.y - reach > el.clientHeight;
      if (offScreen || (blackHole.current && !blackHole.current.bursted)) {
        near = 0;
        return;
      }

      const still = reducedMotion();
      if (!ring || (!still && now - lastRoll > RING_REROLL)) {
        ring = rollRing();
        lastRoll = now;
      }
      colors = getEffectColors();

      let target = 0;
      if (pointer && !still) {
        const distance = Math.hypot(pointer.x - pfp.x, pointer.y - pfp.y);
        target = clamp(1.25 - Math.abs(distance - pfp.r) / (pfp.r * 0.8), 0, 1);
        // stays connected everywhere on the photo, like a plasma ball
        if (distance < pfp.r) target = Math.max(target, 0.6);
      }
      near = lerp(near, target, 1 - Math.exp(-delta / 90));
      const power = pfpClicks.current / CLICKS_TO_HOLE;
      drawRing(
        ctx,
        pfp,
        ring,
        colors,
        target > 0 ? pointer : null,
        near,
        power,
      );
      drawn = [pfp.x - reach, pfp.y - reach, reach * 2, reach * 2];
    };
    frame = requestAnimationFrame(draw);

    window.addEventListener("pointermove", movePointer, { passive: true });
    window.addEventListener("pointerdown", movePointer, { passive: true });
    window.addEventListener("pointerup", liftPointer, { passive: true });
    // sent when a touch turns into a scroll
    window.addEventListener("pointercancel", losePointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", losePointer);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", movePointer);
      window.removeEventListener("pointerdown", movePointer);
      window.removeEventListener("pointerup", liftPointer);
      window.removeEventListener("pointercancel", losePointer);
      document.documentElement.removeEventListener("pointerleave", losePointer);
    };
  }, []);

  useEffect(() => {
    initializeRenderer(); //Initialize Matter.js objects
    window.addEventListener("scroll", handleScroll);
    window.addEventListener("resize", resizeRenderer);
    // catches layout changes that aren't a window resize, like fonts or images loading in.
    // watches the whole body since obstacles outside FrontPage (the footer) move too
    const layoutObserver = new ResizeObserver(syncObstacles);
    layoutObserver.observe(document.body);

    return () => {
      //Done when the component closes. Do the opposite.
      clearRenderer(); //Remove all data from Matter.js
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", resizeRenderer);
      layoutObserver.disconnect();
    };
  }, []);

  // elements move on screen when scrolling, so the mouse and obstacles both need updating
  const handleScroll = () => {
    updateMouseOffset();
    syncObstacles();
  };

  //Initialize everything from Matter.js
  const initializeRenderer = () => {
    if (!canvas.current) return; //It's good to always check if your reference exists.

    const width = window.innerWidth;
    const height = window.innerHeight;

    // made here instead of in useRef so StrictMode's remount gets a fresh world
    engine.current = Engine.create();
    render.current = Render.create({
      element: canvas.current,
      engine: engine.current,
      options: {
        width,
        height,
        wireframes: false, // needed to be false for sprites to show
        background: "transparent", // let the site theme show through
        pixelRatio: window.devicePixelRatio,
      },
    });

    // floor, ceiling, and walls just outside the edges of the screen
    const wallOptions = { isStatic: true, friction: 1 };
    walls.current = {
      floor: Bodies.rectangle(
        width / 2,
        height + WALL / 2,
        WALL_LENGTH,
        WALL,
        wallOptions,
      ),
      ceiling: Bodies.rectangle(
        width / 2,
        -WALL / 2,
        WALL_LENGTH,
        WALL,
        wallOptions,
      ),
      left: Bodies.rectangle(
        -WALL / 2,
        height / 2,
        WALL,
        WALL_LENGTH,
        wallOptions,
      ),
      right: Bodies.rectangle(
        width + WALL / 2,
        height / 2,
        WALL,
        WALL_LENGTH,
        wallOptions,
      ),
    };
    Composite.add(engine.current.world, Object.values(walls.current));
    syncObstacles();
    // mouse is on the body since the canvas sits behind the page and can't get clicks
    mouse.current = Mouse.create(document.body);
    removeBlockingListeners(mouse.current);
    document.body.addEventListener("mousedown", blockPressOnPlushie);
    document.body.addEventListener("touchstart", blockPressOnPlushie, {
      passive: false,
    });
    updateMouseOffset();
    mouseConstraint.current = MouseConstraint.create(engine.current, {
      mouse: mouse.current,
      constraint: { stiffness: 0.2, render: { visible: false } },
      collisionFilter: { mask: 0x0001 }, // only plushies (default category) can be grabbed
    });
    Composite.add(engine.current.world, mouseConstraint.current);
    // only fires when a plushie is actually grabbed, unlike raw mouse/touch events
    Events.on(mouseConstraint.current, "startdrag", () => setHolding(true));
    Events.on(mouseConstraint.current, "enddrag", () => setHolding(false));
    // both do nothing unless there's a black hole
    Events.on(engine.current, "beforeUpdate", updateHole);
    Events.on(render.current, "afterRender", renderHole);
    Events.on(engine.current, "beforeUpdate", blowPlushies);

    Render.run(render.current);
    runner.current = Runner.create();
    Runner.run(runner.current, engine.current);
  };

  // every element with data-physics gets an invisible static body matching its spot
  // on screen, so plushies bounce off it. function instead of const so it's hoisted
  // for initializeRenderer and the ResizeObserver
  function syncObstacles() {
    if (!engine.current) return;
    const world = engine.current.world;
    // whole page, not just FrontPage, so things like the footer in App.jsx count too.
    // other pages never read data-physics so it's harmless there
    const elements = [...document.body.querySelectorAll("[data-physics]")];

    // drop bodies whose element is gone
    obstacles.current = obstacles.current.filter((o) => {
      if (elements.includes(o.el)) return true;
      Composite.remove(world, o.body);
      return false;
    });

    for (const el of elements) {
      const rect = el.getBoundingClientRect();
      const centre = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      const existing = obstacles.current.find((o) => o.el === el);

      // same size means it only moved (scrolling), so just move the body
      if (existing && existing.w === rect.width && existing.h === rect.height) {
        Body.setPosition(existing.body, centre);
        continue;
      }

      // new element or its size changed, bodies can't be resized so make a new one
      if (existing) Composite.remove(world, existing.body);
      const opts = {
        isStatic: true,
        friction: 0.3,
        render: { visible: false },
        collisionFilter: { category: OBSTACLE_CATEGORY },
      };
      // corner radius from data-radius, defaulting to 16 to match rounded-2xl on the cards
      const radius = el.dataset.radius ? parseInt(el.dataset.radius, 10) : 16;
      const body =
        el.dataset.physics === "circle"
          ? Bodies.circle(centre.x, centre.y, rect.width / 2, opts)
          : Bodies.rectangle(centre.x, centre.y, rect.width, rect.height, {
              ...opts,
              // only round the corners when there's a radius, square things skip it
              ...(radius > 0 && { chamfer: { radius } }),
            });
      Composite.add(world, body);

      if (existing)
        Object.assign(existing, { body, w: rect.width, h: rect.height });
      else obstacles.current.push({ el, body, w: rect.width, h: rect.height });
    }
  }

  // Matter's mouse calls preventDefault on wheel and touch events, which would stop
  // the page from scrolling and taps from clicking. Swap those listeners for ones
  // that only block the browser while a plushie is actually being dragged.
  const removeBlockingListeners = (m) => {
    m.element.removeEventListener("wheel", m.mousewheel);
    m.element.removeEventListener("touchmove", m.mousemove);
    m.element.removeEventListener("touchstart", m.mousedown);
    m.element.removeEventListener("touchend", m.mouseup);

    const forwardTouch = (handler) => (event) =>
      handler({
        changedTouches: event.changedTouches,
        preventDefault: () => {
          if (mouseConstraint.current?.body) event.preventDefault();
        },
      });
    m.touchmove = forwardTouch(m.mousemove);
    m.touchstart = forwardTouch(m.mousedown);
    m.touchend = forwardTouch(m.mouseup);
    m.element.addEventListener("touchmove", m.touchmove, { passive: false });
    m.element.addEventListener("touchstart", m.touchstart, { passive: false });
    m.element.addEventListener("touchend", m.touchend, { passive: false });
  };

  // true if the screen point is on a plushie (walls are static so they're skipped),
  // the canvas is fixed at the top left so screen coords are world coords
  const isOverPlushie = (x, y) =>
    Query.point(
      Composite.allBodies(engine.current.world).filter((b) => !b.isStatic),
      { x, y },
    ).length > 0;

  // stop the browser selecting text / scrolling when the press lands on a plushie,
  // has to happen on the press itself since a selection can't be undone once started
  const blockPressOnPlushie = (event) => {
    if (!engine.current) return;
    const point = event.touches ? event.touches[0] : event;
    if (isOverPlushie(point.clientX, point.clientY)) event.preventDefault();
  };

  // Matter gives mouse positions relative to the whole page, but the canvas is fixed
  // to the screen, so shift by the scroll amount
  const updateMouseOffset = () => {
    if (!mouse.current) return;
    Mouse.setOffset(mouse.current, { x: -window.scrollX, y: -window.scrollY });
  };

  // keep the canvas and walls matching the window size
  const resizeRenderer = () => {
    if (!render.current) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    Render.setSize(render.current, width, height);
    Body.setPosition(walls.current.floor, {
      x: width / 2,
      y: height + WALL / 2,
    });
    Body.setPosition(walls.current.ceiling, { x: width / 2, y: -WALL / 2 });
    Body.setPosition(walls.current.right, {
      x: width + WALL / 2,
      y: height / 2,
    });
    Body.setPosition(walls.current.left, { x: -WALL / 2, y: height / 2 });
    syncObstacles();
  };

  // I always reuse OLD CODE MWHAHAHAHAHAHA
  const getPokemonImage = async () => {
    const speciesRes = await fetch(
      "https://pokeapi.co/api/v2/pokemon-species?limit=0",
    );
    const speciesData = await speciesRes.json();
    const total = speciesData.count;
    const randomId = Math.floor(Math.random() * total + 1);

    const pokemonRes = await fetch(
      `https://pokeapi.co/api/v2/pokemon/${randomId}`,
    );
    const pokemon = await pokemonRes.json();
    const shinyChance = Math.floor(Math.random() * 4096 + 1);
    if (shinyChance === 1) {
      const shinySpriteUrl = pokemon.sprites.front_shiny;
      return {
        path: shinySpriteUrl,
        name: pokemon.name,
      };
    } else {
      const spriteUrl = pokemon.sprites.front_default;
      return { path: spriteUrl, name: pokemon.name };
    }
  };
  // drop a random plushie in near the top middle of the screen
  const addPlushie = async () => {
    // weighting is 50% 3 star, 35% 4 star, 15% 5 star
    // it's magic numbers for the record
    const rollOdds = Math.random();
    let rarityObtained = 3; // 3 by default
    let count = 0;
    for (let i = 0; i < weights.length; i++) {
      const w = weights[i];
      if (rollOdds <= w.weight + count && rollOdds >= count) {
        // && is not technically needed since should be impossible
        rarityObtained = w.rarity;
        break;
      }
      count += w.weight;
    }
    const plushesForRarity = POSSIBLE_PLUSHES.filter(
      (p) => p.rarity === rarityObtained,
    );

    const plush = plushesForRarity[0]
      ? plushesForRarity[Math.floor(Math.random() * plushesForRarity.length)]
      : await getPokemonImage();
    // load the image first so its pixels can be traced into the body's shape
    const img = new Image();
    img.crossOrigin = "anonymous"; // has to be before src so other sites' images can be read

    img.onload = () => {
      if (!engine.current) return;
      const shape = getPlushShape(img, plush.path);
      const x = window.innerWidth / 2 + (Math.random() - 0.5) * 200;
      const options = { label: plush.name, restitution: 0.4, friction: 0.3 };
      let body;
      if (shape) {
        // y = PLUSH_SIZE keeps the whole shape below the ceiling (which ends at y = 0)
        body = Bodies.fromVertices(x, PLUSH_SIZE, shape.vertices, {
          ...options,
          render: {
            sprite: {
              texture: plush.path,
              xScale: shape.scale,
              yScale: shape.scale,
            },
          },
        });
        // matter guesses the offset from the body's bounds while creating it, which is
        // wrong when the image has transparent padding, so it's set after
        body.render.sprite.xOffset = shape.xOffset;
        body.render.sprite.yOffset = shape.yOffset;
      } else {
        // couldn't read the pixels, fall back to a circle the size of the whole image
        const scale =
          PLUSH_SIZE / Math.max(img.naturalWidth, img.naturalHeight);
        body = Bodies.circle(x, PLUSH_SIZE, PLUSH_SIZE / 2, {
          ...options,
          render: {
            sprite: { texture: plush.path, xScale: scale, yScale: scale },
          },
        });
      }
      Composite.add(engine.current.world, body);
    };
    img.src = plush.path;
  };

  //Remove everything when closed. Self-explanatory.
  const clearRenderer = () => {
    if (mouse.current) {
      const m = mouse.current;
      m.element.removeEventListener("mousemove", m.mousemove);
      m.element.removeEventListener("mousedown", m.mousedown);
      m.element.removeEventListener("mouseup", m.mouseup);
      m.element.removeEventListener("touchmove", m.touchmove);
      m.element.removeEventListener("touchstart", m.touchstart);
      m.element.removeEventListener("touchend", m.touchend);
      mouse.current = null;
    }
    document.body.removeEventListener("mousedown", blockPressOnPlushie);
    document.body.removeEventListener("touchstart", blockPressOnPlushie);

    if (!render.current) return;
    Render.stop(render.current);
    Runner.stop(runner.current);
    render.current.canvas.remove();
    render.current.textures = {};
    render.current = null;

    if (!engine.current) return;
    blackHole.current = null; // whatever it swallowed goes with it
    pfpClicks.current = 0;
    obstacles.current = [];
    Composite.clear(engine.current.world);
    Engine.clear(engine.current);
    engine.current = null;
  };

  const ProfileHandling = () => {
    if (!clicked) {
      // on first click spawn a big plush of krish544 icon
      const img = new Image();
      img.onload = () => {
        if (!engine.current) return;
        const scale = profileImg.current.width / img.naturalWidth;
        const shape = getPlushShape(img, HERO.avatar, false, scale);
        // screen coords like the canvas, img.x would be page coords and the left edge
        const rect = profileImg.current.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const options = { label: HERO.name, restitution: 0.4, friction: 0.3 };
        let body;
        if (shape) {
          // made at y 0 then moved under the pfp below, once its real height is known
          body = Bodies.fromVertices(x, 0, shape.vertices, {
            ...options,
            render: {
              sprite: {
                texture: HERO.avatar,
                xScale: shape.scale,
                yScale: shape.scale,
              },
            },
          });
          // matter guesses the offset from the body's bounds while creating it, which is
          // wrong when the image has transparent padding, so it's set after
          body.render.sprite.xOffset = shape.xOffset;
          body.render.sprite.yOffset = shape.yOffset;
        } else {
          // couldn't read the pixels, fall back to a circle the size of the whole image
          body = Bodies.circle(x, 0, rect.width / 2, {
            ...options,
            render: {
              sprite: { texture: HERO.avatar, xScale: scale, yScale: scale },
            },
          });
        }
        // drop it in where the rope/button is: top edge right at the bottom of the pfp, so it
        // doesn't start inside the pfp's obstacle. kept above the floor if the pfp is low on screen
        const height = body.bounds.max.y - body.bounds.min.y;
        const top = Math.min(rect.bottom, window.innerHeight - height);
        Body.setPosition(body, {
          x,
          y: body.position.y + (top - body.bounds.min.y),
        });
        Composite.add(engine.current.world, body);
      };
      img.src = HERO.avatar;
      setClicked(true);
      // swap to real photo of me
      setPhoto(MePhoto);
      return;
    }

    // clicks after that make it more and more unstable until it's a black hole
    if (blackHole.current || !engine.current) return;
    pfpClicks.current++;
    if (pfpClicks.current >= CLICKS_TO_HOLE) {
      openHole();
      return;
    }
    const power = pfpClicks.current / CLICKS_TO_HOLE;
    const { x, y } = getPfp();
    for (const body of getPlushies()) {
      const dx = x - body.position.x;
      const dy = y - body.position.y;
      const pull = (3 + power * 9) / (Math.hypot(dx, dy) || 1);
      Body.setVelocity(body, {
        x: body.velocity.x + dx * pull,
        y: body.velocity.y + dy * pull,
      });
    }
    if (reducedMotion()) return;
    const shake = 2 + power * 9; // px
    const frames = Array.from({ length: 8 }, (_, i) => {
      const left = 1 - i / 7; // dies down to 0
      const [sx, sy, turn] = rollJags(3).map((n) => n * shake * left);
      return {
        transform: `translate(${sx}px, ${sy}px) rotate(${turn * 0.6}deg)`,
      };
    });
    // scrolling mid shake could leave the pfp's obstacle a bit off
    profileImg.current.animate(frames, 380).onfinish = syncObstacles;
  };

  // centre and radius of the pfp on screen. offsetWidth because the rect's size changes
  // while the photo is being spun around
  const getPfp = () => {
    const rect = profileImg.current.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      r: profileImg.current.offsetWidth / 2,
    };
  };

  // walls and obstacles are static, so everything else is a plushie
  const getPlushies = () =>
    Composite.allBodies(engine.current.world).filter((b) => !b.isStatic);

  // push plushies that are in front of the fan away from it, harder the closer they are
  const blowPlushies = () => {
    const wind = fanWind.current;
    if (!wind || blackHole.current) return;
    for (const body of getPlushies()) {
      const { x, y } = body.position;
      if (x < wind.left || y < wind.top || y > wind.bottom) continue;
      const near = 1 - (x - wind.left) / (wind.right - wind.left);
      // gravity is mass * 0.001, so right at the fan it's a bit stronger than that
      const push = body.mass * 0.0014 * wind.power * lerp(0.4, 1, near);
      Body.applyForce(body, body.position, { x: push, y: -push * 0.3 });
    }
  };

  const openHole = () => {
    const still = reducedMotion();
    const photo = profileImg.current.animate(
      still
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { transform: "none", opacity: 1 },
            { transform: "scale(0.7) rotate(200deg)", opacity: 1, offset: 0.6 },
            {
              transform: "scale(0.05) rotate(720deg)",
              opacity: 0,
              offset: 0.98,
            },
            // back to full size while invisible so it still works as an obstacle
            { transform: "none", opacity: 0 },
          ],
      { duration: HOLE_OPENED, easing: "ease-in", fill: "forwards" },
    );
    photo.onfinish = syncObstacles;
    blackHole.current = {
      time: 0,
      caught: new Map(), // plushies on their way in
      swallowed: [], // plushies inside, thrown back out at the end
      still,
      bursted: false,
      photo,
      gravity: engine.current.gravity.scale,
    };
    engine.current.gravity.scale = 0;
  };

  // runs before every physics step, moves the plushies by hand instead of with forces
  // so every single one is guaranteed to make it in
  const updateHole = ({ delta }) => {
    const hole = blackHole.current;
    // the pfp is gone for a moment before clearRenderer runs when leaving the page
    if (!hole || !profileImg.current) return;
    hole.time += delta;
    const pfp = getPfp();

    if (hole.time >= HOLE_BURSTS) {
      if (!hole.bursted) burstHole(hole);
      while (hole.swallowed[0]?.leavesAt <= hole.time)
        throwPlushie(hole.swallowed.shift(), pfp, hole.still);
      if (hole.time >= HOLE_DONE && !hole.swallowed.length)
        blackHole.current = null;
      return;
    }

    for (const body of getPlushies()) {
      // also gets the ones spawned while the hole is open
      if (!hole.caught.has(body)) {
        const { sprite } = body.render;
        const dx = body.position.x - pfp.x;
        const dy = body.position.y - pfp.y;
        hole.caught.set(body, {
          body,
          mask: body.collisionFilter.mask,
          xScale: sprite.xScale,
          yScale: sprite.yScale,
          position: { ...body.position },
          size: Math.max(
            body.bounds.max.x - body.bounds.min.x,
            body.bounds.max.y - body.bounds.min.y,
          ),
          start: hole.time,
          // has to be in before the hole starts shrinking
          lasts: Math.min(
            lerp(4000, 8000, Math.random()),
            Math.max(HOLE_SHRINKS - hole.time, 400),
          ),
          from: Math.hypot(dx, dy),
          orbit: lerp(1.5, 2.1, Math.random()),
          angle: Math.atan2(dy, dx),
          turn: body.angle,
        });
        // goes through everything now, and can't be grabbed
        body.collisionFilter.mask = 0;
        // let go if it's being held, there's no enddrag when it's done by hand. has to be
        // after the mask or the mouse just grabs it again
        if (mouseConstraint.current.body === body) {
          const { constraint } = mouseConstraint.current;
          constraint.bodyB = mouseConstraint.current.body = null;
          constraint.pointB = null;
          setHolding(false);
        }
      }
      movePlushieIn(hole, hole.caught.get(body), pfp, delta);
    }
  };

  const movePlushieIn = (hole, plush, { x, y, r }, delta) => {
    const { body } = plush;
    const { sprite } = body.render;
    const age = hole.time - plush.start;
    const swallow = () => {
      Composite.remove(engine.current.world, body);
      hole.caught.delete(body);
      hole.swallowed.push(plush);
    };

    // no flying around with reduced motion, they just fade away where they are
    if (hole.still) {
      body.render.opacity = clamp(1 - age / HOLE_OPENED, 0, 1);
      Body.setVelocity(body, { x: 0, y: 0 });
      Body.setAngularVelocity(body, 0);
      if (age >= HOLE_OPENED) swallow();
      return;
    }

    const t = age / plush.lasts;
    if (t >= 1) {
      swallow();
      return;
    }
    const LIFT = 0.35; // part of the trip spent getting to its orbit
    const lift = ease(clamp(t / LIFT, 0, 1));
    const fall = clamp((t - LIFT) / (1 - LIFT), 0, 1);
    const orbit = clamp(plush.from, r * 1.4, r * plush.orbit);
    const distance = lerp(plush.from, orbit, lift) * (1 - fall ** 2.2);
    // faster the closer it is, like real orbits
    const speed =
      2.4 * lift * ((1.5 * r) / Math.max(distance, r * 0.35)) ** 1.2;
    plush.angle += (speed * delta) / 1000;
    Body.setPosition(body, {
      x: x + Math.cos(plush.angle) * distance,
      y: y + Math.sin(plush.angle) * distance,
    });
    Body.setVelocity(body, { x: 0, y: 0 });

    // turns to point at the hole, then gets stretched towards it and shrinks
    const close = lift * clamp(1 - distance / (r * 1.4), 0, 1);
    const facing = lerp(plush.turn + age * 0.0015 * lift, plush.angle, close);
    Body.setAngle(body, facing);
    Body.setAngularVelocity(body, 0);
    // the big jolteon would cover the whole hole so it gets shrunk down first
    const fit = Math.min(1, (r * 0.8) / plush.size);
    const scale = lerp(1, fit, lift) * (1 - close * 0.9);
    sprite.xScale = plush.xScale * scale * (1 + close * 2.2);
    sprite.yScale = plush.yScale * scale;
  };

  const burstHole = (hole) => {
    hole.bursted = true;
    engine.current.gravity.scale = hole.gravity;
    pfpClicks.current = 0;
    // anything that spawned too late to fall all the way in
    for (const [body, plush] of hole.caught) {
      Composite.remove(engine.current.world, body);
      hole.swallowed.push(plush);
    }
    hole.caught.clear();
    hole.swallowed.forEach((plush, i) => {
      const wait = hole.still ? 0 : (i / hole.swallowed.length) * 600;
      plush.leavesAt = HOLE_BURSTS + wait;
    });
    hole.photo.cancel();
    profileImg.current.animate(
      hole.still
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { transform: "scale(0.05) rotate(-240deg)", opacity: 0 },
            { transform: "scale(1.12) rotate(8deg)", opacity: 1, offset: 0.6 },
            { transform: "none", opacity: 1 },
          ],
      { duration: 550, easing: "ease-out" },
    ).onfinish = syncObstacles;
  };

  // put a swallowed plushie back how it was, outside the pfp and flying away from it
  const throwPlushie = (plush, { x, y, r }, still) => {
    const { body, size } = plush;
    body.collisionFilter.mask = plush.mask;
    body.render.sprite.xScale = plush.xScale;
    body.render.sprite.yScale = plush.yScale;
    body.render.opacity = 1;
    let position = plush.position;
    let velocity = { x: 0, y: 0 };
    const above = y + r < 0;
    if (!still && (above || y - r > window.innerHeight)) {
      // the pfp got scrolled away, so they come in from that edge of the screen. looks for a
      // spot without a card in it, further from the edge every try, since starting inside of
      // one can push them out of the screen
      const TRIES = 40;
      const obstacleBodies = obstacles.current.map((o) => o.body);
      for (let i = 0; i < TRIES; i++) {
        const top = lerp(size / 2, window.innerHeight - size / 2, i / TRIES);
        position = {
          x: lerp(size / 2, window.innerWidth - size / 2, Math.random()),
          y: above ? top : window.innerHeight - top,
        };
        const area = {
          min: { x: position.x - size / 2, y: position.y - size / 2 },
          max: { x: position.x + size / 2, y: position.y + size / 2 },
        };
        if (!Query.region(obstacleBodies, area).length) break;
      }
      velocity = {
        x: (Math.random() - 0.5) * 8,
        y: lerp(4, 10, Math.random()) * (above ? 1 : -1),
      };
    } else if (!still) {
      const away = r + size * 0.6;
      const land = (angle) => ({
        x: clamp(
          x + Math.cos(angle) * away,
          size / 2,
          window.innerWidth - size / 2,
        ),
        y: clamp(
          y + Math.sin(angle) * away,
          size / 2,
          window.innerHeight - size / 2,
        ),
      });
      let angle = Math.random() * Math.PI * 2;
      position = land(angle);
      // not enough room on that side of the pfp, there always is under it
      if (Math.hypot(position.x - x, position.y - y) < away * 0.95) {
        angle = Math.PI / 2 + (Math.random() - 0.5) * 0.5;
        position = land(angle);
      }
      const speed = lerp(12, 20, Math.random());
      velocity = { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
    }
    Body.setPosition(body, position);
    Body.setVelocity(body, velocity);
    Body.setAngularVelocity(body, still ? 0 : (Math.random() - 0.5) * 0.4);
    Composite.add(engine.current.world, body);
  };

  // on the plushies' canvas so it's over them but behind the page's text
  const renderHole = () => {
    const hole = blackHole.current;
    if (!hole || !render.current || !profileImg.current) return;
    const { context, options } = render.current;
    const { time, still } = hole;
    const pfp = getPfp();
    const colors = getEffectColors();
    context.save();
    context.setTransform(options.pixelRatio, 0, 0, options.pixelRatio, 0, 0);
    if (time < HOLE_BURSTS) {
      const opened = ease(clamp(time / HOLE_OPENED, 0, 1));
      const closing = clamp(
        (time - HOLE_SHRINKS) / (HOLE_BURSTS - HOLE_SHRINKS),
        0,
        1,
      );
      if (still) {
        drawHole(context, pfp, colors, 1, 0, opened * (1 - closing));
      } else {
        // shakes more and more while it shrinks
        const [shakeX, shakeY] = rollJags(2).map(
          (n) => n * closing * pfp.r * 0.06,
        );
        drawHole(
          context,
          { x: pfp.x + shakeX, y: pfp.y + shakeY, r: pfp.r },
          colors,
          opened * (1 - closing ** 2 * 0.75),
          time / 1000,
        );
      }
    } else if (!still && time < HOLE_DONE) {
      drawBurst(
        context,
        pfp,
        colors,
        (time - HOLE_BURSTS) / (HOLE_DONE - HOLE_BURSTS),
      );
    }
    context.restore();
  };

  return (
    <>
      <div ref={canvas} className="pointer-events-none fixed inset-0 z-0" />
      {/* electric ring, over the content but under the nav (z-50) */}
      <canvas
        ref={ringCanvas}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 size-full"
      />
      {/* relative + z-10 puts all the content above the canvas, bg-transparent so
          .section-page's background doesn't hide it (body already has the same bg) */}
      <main
        className={`section-page relative z-10 mx-auto w-full max-w-5xl bg-transparent px-4 sm:px-6 lg:px-8 ${holding ? "cursor-grabbing select-none" : ""}`}
        ref={main}
      >
        {/* title, pfp, and buttons */}
        <section className="grid grid-cols-1 items-center gap-8 py-10 sm:py-16 md:grid-cols-[1fr_auto] md:gap-12 lg:py-24">
          <div className="z-[inherit] order-2 text-center md:order-1 md:text-left">
            <p className="mb-3 text-sm font-semibold tracking-[0.2em] text-muted-foreground uppercase">
              {HERO.descriptor}
            </p>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              {HERO.name}
            </h1>
            <p className="mt-2 text-2xl font-bold text-accent sm:text-3xl dark:text-primary">
              aka {HERO.nickname}
            </p>
            <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground sm:text-lg md:mx-0">
              {HERO.tagline}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
              <WhirlpoolConicButton to="/contactme">
                Contact me
              </WhirlpoolConicButton>
              <CenterPillFillButton href={`/${krish_resume}`} external>
                Resume
              </CenterPillFillButton>
            </div>
          </div>
          {/* relative wrapper so the spawn controls can hang off the pfp */}
          <div className="relative order-1 mx-auto md:order-2">
            <img
              src={photo}
              alt={HERO.name}
              draggable={false}
              className="size-40 select-none rounded-full border-4 border-primary object-cover shadow-xl shadow-primary/30 sm:size-56 lg:size-72"
              onClick={ProfileHandling}
              data-physics="circle"
              dataset-radius="16"
              ref={profileImg}
            />
            <PlushSpawner onSpawn={addPlushie} />
          </div>
        </section>
        {/* About me area */}
        <section id="about" className="py-10 sm:py-14">
          <SectionHeading title="About Me" />
          <div className="max-w-prose space-y-4 text-base leading-relaxed text-muted-foreground sm:text-lg whitespace-pre-line">
            {ABOUT.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
        {/* Skills: tarot deck that deals out 3 cards once it scrolls into view, the cards and deck are plushie obstacles too */}
        <TarotSkills onMove={syncObstacles} />
        {/* Newest projects as photos on a wire, they're plushie obstacles too and the fan next to them blows the plushies */}
        <ProjectShowcase
          onMove={syncObstacles}
          onWind={(wind) => (fanWind.current = wind)}
        />
        {/* Work history, education, and projects as one timeline, the bubbles are plushie obstacles too */}
        <Timeline pins={TIMELINE} onMove={syncObstacles} />
        <p className="flex mt-10 justify-center">MORE IS PLANNED STAY TUNED!</p>
      </main>
    </>
  );
}

// Old Pokemon front page, kept for reference
// import Ampharos from "../../assets/Ampharos.png";
// import { useState, useEffect } from "react";

// function PokemonImage({ pokemonId, getPokemonPic }) {
//   const [imgUrl, setImgUrl] = useState(null);
//   useEffect(() => {
//     let isMounted = true;
//     getPokemonPic(pokemonId).then((url) => {
//       if (isMounted) setImgUrl(url);
//     });
//     return () => {
//       isMounted = false;
//     };
//   }, [pokemonId, getPokemonPic]);

//   if (!imgUrl) return <div>Loading...</div>;

//   return <img src={imgUrl} alt="Pokemon" />;
// }

// export default function FrontPage() {
//   const [pokedexCompletion, setPokedexCompletion] = useState(
//     Array(1026).fill(0),
//   );
//   const [pic, setPic] = useState("./Krish544 Icon.png");
//   const [pokemonName, setPokemonName] = useState("Krish544 Icon");
//   const [pokemonFound, setPokemonFound] = useState(1);
//   const [pokeCheck, setPokeCheck] = useState(true);
//   if (localStorage.getItem("pokedexCompletion") != null && pokeCheck) {
//     setPokedexCompletion(JSON.parse(localStorage.getItem("pokedexCompletion")));
//     setPokemonFound(
//       pokedexCompletion.reduce(
//         (amount, val) => (val === 1 || val === 2 ? amount + 1 : amount),
//         0,
//       ),
//     );
//     setPokeCheck(false);
//   }
//   if (pokedexCompletion[0] === 0) {
//     pokedexCompletion[0] = 1;
//   }
//   const getPokemonPic = async (id) => {
//     const pokemonRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
//     const pokemonData = await pokemonRes.json();
//     const shinypic = pokemonData.sprites.front_shiny;
//     return shinypic;
//   };
//   const changePic = async () => {
//     const speciesRes = await fetch(
//       "https://pokeapi.co/api/v2/pokemon-species?limit=0",
//     );
//     const speciesData = await speciesRes.json();
//     const total = speciesData.count;
//     const randomId = Math.floor(Math.random() * (total + 1));
//     // this is a hot fix because the pokedex orginally could not hold 1026 pokemon and I want to keep the pokedex completion of previous users
//     if (pokedexCompletion.length < 1026) {
//       pokedexCompletion.push(0);
//       pokedexCompletion[0] = 1;
//     }

//     if (pokeCheck) {
//       setPokedexCompletion(Array(total + 1).fill(0));
//       pokedexCompletion[0] = 1;
//       setPokeCheck(false);
//     }
//     if (randomId === 0) {
//       if (Math.floor(Math.random() * 2) === 0) {
//         setPic("./Krish544 Icon.png");
//       } else {
//         setPic(Ampharos);
//       }
//       return;
//     }
//     if (pokedexCompletion[randomId] === 0) {
//       pokedexCompletion[randomId] = 1;
//     }
//     const pokemonRes = await fetch(
//       `https://pokeapi.co/api/v2/pokemon/${randomId}`,
//     );
//     const pokemon = await pokemonRes.json();
//     const shinyChance = Math.floor(Math.random() * 4096 + 1);
//     if (shinyChance < 10 && pokemonFound === 1026) {
//       const shinySpriteUrl = pokemon.sprites.front_shiny;
//       setPic(shinySpriteUrl);
//       console.log("Shiny!");
//       pokedexCompletion[randomId] = 2;
//     } else if (shinyChance === 1) {
//       const shinySpriteUrl = pokemon.sprites.front_shiny;
//       setPic(shinySpriteUrl);
//       console.log("Shiny!");
//       pokedexCompletion[randomId] = 2;
//     } else {
//       const spriteUrl = pokemon.sprites.front_default;
//       setPic(spriteUrl);
//     }
//     localStorage.setItem(
//       "pokedexCompletion",
//       JSON.stringify(pokedexCompletion),
//     );
//     setPokemonName(pokemon.name);
//     setPokemonFound(
//       pokedexCompletion.reduce(
//         (amount, val) => (val === 1 || val === 2 ? amount + 1 : amount),
//         0,
//       ),
//     );
//   };
//   return (
//     <>
//       <div className="flex flex-col relative items-center justify-center mb-12 lg:mt-14">
//         <img
//           src={`${pic}`}
//           onClick={changePic}
//           alt={pokemonName}
//           className="lg:w-1/5 w-4/5 hover:animate-smallspin"
//         ></img>
//         <h3 className="text-2xl">
//           {pokemonFound === 0
//             ? "Pokedex Data Loaded"
//             : `Amount of Pokemon Found: ${pokemonFound}`}
//         </h3>
//         <h2 className="text-3xl">Krish Bharal&apos;s Portfolio</h2>
//       </div>
//       <div className="hidden lg:flex flex-row flex-wrap items-center justify-center space-x-0">
//         {pokedexCompletion ? (
//           pokedexCompletion.map((item, idx) =>
//             item === 2 ? (
//               <PokemonImage
//                 key={idx}
//                 pokemonId={idx}
//                 getPokemonPic={getPokemonPic}
//               />
//             ) : null,
//           )
//         ) : (
//           <div>No data</div>
//         )}
//       </div>
//     </>
//   );
// }
