import { useState } from "react";
import { API_ROUTES } from "../utils/apiRoutes.ts";
import { getPasskey } from "../utils/webAuth.js";
import AuthCard from "./account/AuthCard.tsx";
import { useSignIn } from "./account/useSignIn.ts";
import ActionButton from "../../components/ui/ActionButton.tsx";
import FormField, { FormError } from "../../components/ui/FormField.tsx";

export default function Login() {
  const { finishSignIn, linkState } = useSignIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handlePasswordLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(API_ROUTES.PASSWORD_LOGIN, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (data.success) {
        finishSignIn();
      } else {
        setError(data.message);
      }
    } catch {
      setError("Login failed");
    }
    setLoading(false);
  }

  async function handlePasskeyLogin() {
    setError("");
    setLoading(true);
    try {
      const passkey = await getPasskey();
      const res = await fetch(API_ROUTES.PASSKEY_LOGIN, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passkey }),
      });
      const data = await res.json();
      if (data.success) {
        finishSignIn();
      } else {
        setError(data.message);
      }
    } catch {
      setError("Passkey login failed");
    }
    setLoading(false);
  }

  return (
    <AuthCard
      title="Sign in to Krish544"
      passkeyLabel="Sign in with a passkey"
      onPasskey={handlePasskeyLogin}
      loading={loading}
      footer={{
        text: "New here?",
        label: "Create account",
        to: "/register",
        state: linkState,
      }}
    >
      <form onSubmit={handlePasswordLogin} className="space-y-5">
        <FormError message={error} />
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <ActionButton type="submit" disabled={loading} className="w-full">
          Sign in
        </ActionButton>
      </form>
    </AuthCard>
  );
}
