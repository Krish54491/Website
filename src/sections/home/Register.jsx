import { useState } from "react";
import { API_ROUTES } from "../utils/apiRoutes.ts";
import { createPasskey } from "../utils/webAuth.js";
import AuthCard from "./account/AuthCard.tsx";
import TosContent from "./account/TosContent.tsx";
import { useSignIn } from "./account/useSignIn.ts";
import ActionButton from "../../components/ui/ActionButton.tsx";
import FormField, { FormError } from "../../components/ui/FormField.tsx";
import Modal from "../../components/ui/Modal.tsx";

export default function Register() {
  const { finishSignIn, linkState } = useSignIn();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [tosOpen, setTosOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(e) {
    e.preventDefault();
    setError("");

    if (!agreed) {
      setError("You must agree to the Terms of Service");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(API_ROUTES.PASSWORD_REGISTER, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });
      const data = await res.json();
      if (data.success) {
        finishSignIn();
      } else {
        setError(data.message);
      }
    } catch {
      setError("Registration failed");
    }
    setLoading(false);
  }

  async function handlePasskeyRegister() {
    setError("");

    if (!agreed) {
      setError("You must agree to the Terms of Service");
      return;
    }

    setLoading(true);
    try {
      const passkey = await createPasskey();
      const res = await fetch(API_ROUTES.PASSKEY_REGISTER, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passkey, username }),
      });
      const data = await res.json();
      if (data.success) {
        finishSignIn();
      } else {
        setError(data.message);
      }
    } catch {
      setError("Passkey registration failed");
    }
    setLoading(false);
  }

  return (
    <>
      <AuthCard
        title="Create a Krish544 account"
        passkeyLabel="Sign up with a passkey"
        onPasskey={handlePasskeyRegister}
        loading={loading}
        footer={{
          text: "Already have an account?",
          label: "Sign in",
          to: "/login",
          state: linkState,
        }}
      >
        <form onSubmit={handleRegister} className="space-y-5">
          <FormError message={error} />
          <FormField
            label="Username"
            hint="optional"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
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
            hint="8 characters or more"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
            <label className="flex cursor-pointer items-center gap-2 py-1">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="size-4 accent-ring"
              />
              I agree to the
            </label>
            <button
              type="button"
              onClick={() => setTosOpen(true)}
              className="py-1 font-semibold text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
            >
              Terms of Service
            </button>
          </div>
          <ActionButton type="submit" disabled={loading} className="w-full">
            Create account
          </ActionButton>
        </form>
      </AuthCard>
      <Modal
        isOpen={tosOpen}
        onClose={() => setTosOpen(false)}
        title="Terms of Service"
        size="lg"
      >
        <TosContent />
      </Modal>
    </>
  );
}
