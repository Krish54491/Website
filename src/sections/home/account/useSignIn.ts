// what happens after logging in or registering: remember it, sync scores and go back to where they were
import { useLocation, useNavigate } from "react-router-dom";
import { syncScores } from "../../utils/scores";

export function useSignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  // whoever sends people to /login passes state={{ from: "/page" }}
  const from: string = location.state?.from ?? "/";

  return {
    linkState: { from }, // give this to links between login and register so it doesn't get lost
    finishSignIn() {
      localStorage.setItem("loggedIn", "true");
      syncScores();
      navigate(from, { replace: true }); // replace so the back button skips the login page
    },
  };
}
