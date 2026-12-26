// GameCube startup intro but with Krish544 and GAMES, then it fades to show the games page.
// ported from https://github.com/vaexenc/gcintro (MIT, see assets/games). the words and the orange logo are already in the model
import { useEffect, useRef, type ReactNode } from "react";
import type { Material, Mesh, MeshBasicMaterial, Object3D } from "three";
import RevealTransition from "./RevealTransition";
import { IntroOverlay, type Intro } from "./SectionIntro";
import modelUrl from "../../assets/games/GamecubeIntro.glb?url";

const SPEED = 1.5;
const MOTION_SECONDS = 5.2; // everything in the original has stopped moving by here
const HOLD_SECONDS = 0.6; // real time the finished logo stays up
const FADE_SECONDS = 0.3;
const GIVE_UP_MS = 3000; // if it hasn't loaded by then just show the page
const MAX_FRAME = 0.1; // seconds, so coming back to a hidden tab doesn't jump ahead

const TRAILS = 15;
const ECHOES = 5; // copies of GAMES that slide in after each other
const NAME_LETTERS = 8;

// the rolling cube goes between dark and bright, trail is the squares it leaves behind
const INDIGO = { dark: 0x1e143c, bright: 0x5f50be, trail: 0x6350bb };
const ORANGE = { dark: 0x301400, bright: 0x9f4800, trail: 0xd9720b };

export default function GamesTransition({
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
        <GamecubeCanvas onDone={intro.finish} />
      </IntroOverlay>
    </>
  );
}

let model: Promise<ArrayBuffer> | null = null;

function loadModel() {
  model ??= fetch(modelUrl)
    .then((response) => {
      if (!response.ok) throw new Error("couldn't load the intro's model");
      return response.arrayBuffer();
    })
    .catch((error) => {
      model = null; // so replay can try again
      throw error;
    });
  return model;
}

// downloads three.js and the model at the same time, if it fails here the intro just tries again
export function preloadGamesTransition() {
  import("three/examples/jsm/loaders/GLTFLoader.js").catch(() => {});
  loadModel().catch(() => {});
}

async function createScene(canvas: HTMLCanvasElement) {
  preloadGamesTransition();
  const file = await loadModel(); // first, so a failed download shows the page right away
  // three is big, so it's only downloaded for this
  const {
    AnimationMixer,
    Color,
    ColorManagement,
    CubeTexture,
    DoubleSide,
    LinearSRGBColorSpace,
    MeshBasicMaterial,
    MeshMatcapMaterial,
    NoColorSpace,
    Scene,
    Vector2,
    WebGLRenderer,
  } = await import("three");
  const { GLTFLoader } = await import(
    "three/examples/jsm/loaders/GLTFLoader.js"
  );
  // parsed every time since everything below changes the model
  const gltf = await new GLTFLoader().parseAsync(file, "");

  // the original's colors were matched without any color conversion, so three's is turned off
  ColorManagement.enabled = false;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const scene = new Scene();
  scene.add(gltf.scene);

  const find = (name: string): Object3D => {
    const object = gltf.scene.getObjectByName(name);
    if (!object) throw new Error(`the intro's model is missing ${name}`);
    return object;
  };
  const mesh = (name: string) => find(name) as Mesh;
  const textureOf = (object: Mesh) => {
    const map = (object.material as MeshBasicMaterial).map!;
    map.colorSpace = NoColorSpace;
    map.needsUpdate = true;
    return map;
  };

  // the model animates opacity as the x position of an empty object
  const fades: { driver: Object3D; materials: Material[]; scale: number }[] =
    [];
  const bindFade = (name: string, materials: Material[], scale = 1) =>
    fades.push({ driver: find(`${name}Opacity`), materials, scale });

  // the site's colors are oklch, which three can't read, so let a canvas convert them
  const styles = getComputedStyle(canvas);
  const pixel = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })!;
  const themeColor = (name: string) => {
    pixel.fillStyle = styles.getPropertyValue(name);
    pixel.fillRect(0, 0, 1, 1);
    const [r, g, b] = pixel.getImageData(0, 0, 1, 1).data;
    return new Color(r / 255, g / 255, b / 255);
  };
  // light mode is orange and dark mode is indigo, same as the rest of the games section
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const colors = dark ? INDIGO : ORANGE;

  // see through cube everything happens on
  const bigCube = mesh("bigCube");
  const envMap = new CubeTexture(Array(6).fill(textureOf(bigCube).image));
  envMap.needsUpdate = true;
  const bigMaterial = new MeshBasicMaterial({
    side: DoubleSide,
    transparent: true,
    envMap,
  });
  bigCube.material = bigMaterial;
  bindFade("bigCube", [bigMaterial], 0.5);

  // little cube that rolls around, shaded the way the GameCube did it: clamp(mix(dark, bright, env) * 2)
  const movingCube = mesh("movingCube");
  const movingMaterial = new MeshMatcapMaterial({
    matcap: textureOf(movingCube),
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -150,
  });
  movingMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uDark = { value: new Color(colors.dark) };
    shader.uniforms.uBright = { value: new Color(colors.bright) };
    shader.uniforms.uTexBias = { value: new Vector2(-0.21, 0.38) };
    shader.fragmentShader =
      "uniform vec3 uDark;\nuniform vec3 uBright;\nuniform vec2 uTexBias;\n" +
      shader.fragmentShader
        .replace(
          "vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;",
          "vec2 uv = normal.xy * 0.5 + uTexBias;",
        )
        .replace(
          "vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;",
          "vec3 outgoingLight = clamp( mix( uDark, uBright, matcapColor.r ) * 2.0, 0.0, 1.0 );",
        );
  };
  movingCube.material = movingMaterial;
  bindFade("movingCube", [movingMaterial]);

  for (let i = 0; i < TRAILS; i++) {
    const trail = mesh(`trail${i}`);
    const material = new MeshBasicMaterial({
      color: colors.trail,
      transparent: true,
      side: DoubleSide,
    });
    trail.renderOrder = 1000;
    trail.material = material;
    bindFade(`trail${i}`, [material]);
  }

  // named after the words they replaced: gamecube is GAMES and nintendo is Krish544
  for (let i = 0; i < ECHOES; i++) {
    const echo = mesh(`gamecube${i}`);
    const material = new MeshBasicMaterial({
      color: themeColor("--foreground"),
      transparent: true,
    });
    echo.renderOrder = 2000;
    echo.material = material;
    bindFade(`gamecube${i}`, [material]);
  }
  for (let i = 0; i < NAME_LETTERS; i++) {
    const front = new MeshBasicMaterial({
      color: themeColor("--muted-foreground"),
      transparent: true,
    });
    const side = new MeshBasicMaterial({
      color: themeColor("--border"),
      transparent: true,
    });
    mesh(`front${i}`).material = front;
    mesh(`side${i}`).material = side;
    bindFade(`nintendo${i}`, [front, side]);
  }

  // the finished logo, its colors are baked into the textures so there's one for each mode
  find(dark ? "logoOrange" : "logoIndigo").visible = false;
  const logo = find(dark ? "logoIndigo" : "logoOrange").children as Mesh[];
  bindFade(
    "xyz",
    logo.map((side) => {
      textureOf(side);
      const material = side.material as MeshBasicMaterial;
      material.transparent = true;
      material.depthWrite = false; // stops it from cutting into the big cube while it's still invisible
      return material;
    }),
  );

  const mixer = new AnimationMixer(gltf.scene);
  const action = mixer.clipAction(gltf.animations[0]);
  action.play();

  return {
    // side of the square canvas in px
    resize: (size: number) => {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(size, size);
    },
    // seconds into the animation
    render: (time: number) => {
      action.time = Math.min(time, action.getClip().duration);
      mixer.update(0);
      for (const { driver, materials, scale } of fades)
        for (const material of materials)
          material.opacity = driver.position.x * scale;
      renderer.render(scene, gltf.cameras[0]);
    },
    dispose: () => {
      mixer.stopAllAction();
      renderer.dispose();
      renderer.forceContextLoss(); // browsers only allow a few webgl contexts, so give it back right away
    },
  };
}

function GamecubeCanvas({ onDone }: { onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let scene: Awaited<ReturnType<typeof createScene>> | null = null;
    let frame = 0;
    let stopped = false;

    const resize = () =>
      scene?.resize(Math.min(window.innerWidth, window.innerHeight));

    const stop = () => {
      stopped = true;
      clearTimeout(giveUp);
      cancelAnimationFrame(frame);
    };
    const showPage = () => {
      stop();
      onDone();
    };
    const giveUp = setTimeout(showPage, GIVE_UP_MS);

    const start = async () => {
      const created = await createScene(canvas);
      if (stopped) {
        created.dispose();
        return;
      }
      clearTimeout(giveUp);
      scene = created;
      resize();
      created.render(0); // the first frame is slow, so get it done before the clock starts

      let time = 0;
      let last = performance.now();
      const tick = (now: number) => {
        time += Math.min(Math.max(now - last, 0) / 1000, MAX_FRAME) * SPEED;
        last = now;
        created.render(time);
        if (time >= MOTION_SECONDS + HOLD_SECONDS * SPEED) onDone();
        else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    // no webgl or a failed download, the page matters more than the intro
    start().catch(() => {
      if (!stopped) showPage();
    });

    window.addEventListener("resize", resize);
    return () => {
      stop();
      window.removeEventListener("resize", resize);
      scene?.dispose();
    };
  }, [onDone]);

  return (
    <div className="flex size-full items-center justify-center">
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
