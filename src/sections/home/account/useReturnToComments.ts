// puts the comments back where they were on screen after coming back from logging in or registering
import { useEffect, type RefObject } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const SETTLE_TIME = 3000; // ms to keep adjusting while images and comments load

export function useReturnToComments(ref: RefObject<HTMLElement | null>) {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    // distance from the top of the screen, sent along by the login button and useSignIn
    const top: number | undefined = location.state?.commentsTop;
    if (top === undefined) return;
    navigate(location, { replace: true, state: null }); // so a refresh doesn't scroll again

    // runs right away, then again every time the page changes height
    const observer = new ResizeObserver(() => {
      if (!ref.current) return;
      window.scrollBy(0, ref.current.getBoundingClientRect().top - top);
    });
    observer.observe(document.body);

    // stop once they start using the page so it doesn't fight them
    const stop = () => observer.disconnect();
    const events = ["wheel", "touchstart", "pointerdown", "keydown"];
    events.forEach((name) => window.addEventListener(name, stop));
    const timer = setTimeout(stop, SETTLE_TIME);
    return () => {
      stop();
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, stop));
    };
    // only when the page is first opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
