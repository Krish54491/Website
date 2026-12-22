// what happens after logging in or registering: remember it, sync scores and go back to where they were
import { useLocation, useNavigate } from "react-router-dom";
import { syncScores } from "../../utils/scores";

export function useSignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  // whoever sends people to /login passes state={{ from: "/page" }}
  // the comments also pass commentsTop so they can scroll back to the same spot
  const { from = "/", commentsTop } = location.state ?? {};

  return {
    linkState: { from, commentsTop }, // give this to links between login and register so it doesn't get lost
    finishSignIn() {
      localStorage.setItem("loggedIn", "true");
      syncScores();
      navigate(from, { replace: true, state: { commentsTop } }); // replace so the back button skips the login page
    },
  };
}
