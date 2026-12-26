// generic intro: the page's heading, cards, etc. pop up and fade in one after another. nothing covers the page so there's nothing to skip
// plays every time the page is entered, sections with their own intro hold it until that's done
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";

const ITEM_MS = 550;
const STAGGER_MS = 70;
const MAX_STAGGERS = 8; // long pages shouldn't take longer to show, everything after this comes in together

export default function RevealTransition({
  ready = true,
  children,
}: {
  ready?: boolean; // false holds it, e.g. until the content has loaded
  children: ReactNode;
}) {
  const page = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion() ?? false;

  // layout effect so nothing is seen before it's hidden
  useLayoutEffect(() => {
    const main = page.current?.querySelector("main");
    if (reduced || !ready || !main) return;

    // lists, grids, and articles come in piece by piece, everything else as a whole
    const items = [...main.children]
      .flatMap((el) =>
        el.matches("ul, .grid, article") ? [...el.children] : [el],
      )
      .filter((el) => el.getClientRects().length > 0);
    const animations = items.map((el, i) =>
      el.animate(
        [
          { opacity: 0, transform: "translateY(1.75rem) scale(0.97)" },
          { opacity: 1, transform: "none" },
        ],
        {
          duration: ITEM_MS,
          delay: Math.min(i, MAX_STAGGERS) * STAGGER_MS,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "backwards",
        },
      ),
    );
    return () => animations.forEach((animation) => animation.cancel());
  }, [reduced, ready]);

  return (
    <div ref={page} className="contents">
      {children}
    </div>
  );
}
