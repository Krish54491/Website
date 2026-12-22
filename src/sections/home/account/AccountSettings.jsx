// settings tab of the account page, every action opens a modal to confirm it
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_ROUTES } from "../../utils/apiRoutes.ts";
import { createPasskey, getPasskey } from "../../utils/webAuth.js";
import { clearScores, sendAllScores } from "../../utils/scores.ts";
import ActionButton from "../../../components/ui/ActionButton.tsx";
import FormField, { FormError } from "../../../components/ui/FormField.tsx";
import InfoPanel from "../../../components/ui/InfoPanel.tsx";
import Modal from "../../../components/ui/Modal.tsx";

function SettingRow({ title, description, children }) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <h4 className="font-semibold">{title}</h4>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row">{children}</div>
    </div>
  );
}

// a modal that's just a form: some content, then cancel and submit
function FormModal({
  isOpen,
  onClose,
  title,
  error,
  loading,
  onSubmit,
  submitLabel,
  loadingLabel = submitLabel,
  danger = false,
  children,
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <form onSubmit={onSubmit} className="space-y-5">
        <FormError message={error} />
        {children}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <ActionButton variant="outline" onClick={onClose}>
            Cancel
          </ActionButton>
          <ActionButton
            type="submit"
            variant={danger ? "danger" : "primary"}
            disabled={loading}
          >
            {loading ? loadingLabel : submitLabel}
          </ActionButton>
        </div>
      </form>
    </Modal>
  );
}

export default function AccountSettings({ user, refreshUser }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [modal, setModal] = useState(null);

  const [newUsername, setNewUsername] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function openModal(name) {
    setError("");
    setModal(name);
    setNewUsername("");
    setCurrentPassword("");
    setNewPassword("");
    setEmail("");
    setPassword("");
  }

  async function handleChangeUsername(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(API_ROUTES.CHANGE_USERNAME, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newUsername }),
      });
      const data = await res.json();
      if (data.success) {
        setModal(null);
        refreshUser();
      } else {
        setError(data.message);
      }
    } catch {
      setError("Failed to change username");
    }
    setLoading(false);
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(API_ROUTES.PASSWORD_CHANGE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setModal(null);
      } else {
        setError(data.message);
      }
    } catch {
      setError("Failed to change password");
    }
    setLoading(false);
  }

  async function handleChangePasskey(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const passkey = await createPasskey();
      const res = await fetch(API_ROUTES.PASSKEY_CHANGE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passkey }),
      });
      const data = await res.json();
      if (data.success) {
        setModal(null);
        refreshUser();
      } else {
        setError(data.message);
      }
    } catch {
      setError("Passkey registration failed");
    }
    setLoading(false);
  }

  async function handleAddPassword(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const passkey = await getPasskey();
      const res = await fetch(API_ROUTES.PASSKEY_ADD_PASSWORD, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passkey, email, password }),
      });
      const data = await res.json();
      if (data.success) {
        setModal(null);
        refreshUser();
      } else {
        setError(data.message);
      }
    } catch {
      setError("Failed to add password");
    }
    setLoading(false);
  }

  async function handleAddPasskey(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const passkey = await createPasskey();
      const res = await fetch(API_ROUTES.PASSWORD_ADD_PASSKEY, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passkey, password }),
      });
      const data = await res.json();
      if (data.success) {
        setModal(null);
        refreshUser();
      } else {
        setError(data.message);
      }
    } catch {
      setError("Failed to add passkey");
    }
    setLoading(false);
  }

  async function handleDeletePasskey(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const passkey = await getPasskey();
      const res = await fetch(API_ROUTES.PASSKEY_DELETE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passkey }),
      });
      const data = await res.json();
      if (data.success) {
        setModal(null);
        refreshUser();
      } else {
        setError(data.message);
      }
    } catch {
      setError("Failed to delete passkey");
    }
    setLoading(false);
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      let body;
      if (user.hasPassword && user.hasPasskey) {
        const passkey = await getPasskey();
        body = { password, passkey };
      } else if (user.hasPassword) {
        body = { password };
      } else {
        const passkey = await getPasskey();
        body = { passkey };
      }
      const res = await fetch(API_ROUTES.DELETE_ACCOUNT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem("loggedIn", "false");
        clearScores();
        navigate("/");
      } else {
        setError(data.message);
      }
    } catch {
      setError("Failed to delete account");
    }
    setLoading(false);
  }

  async function handleLogout() {
    const scoresSaved = await sendAllScores(); // has to happen while still logged in
    try {
      await fetch(API_ROUTES.LOGOUT, { method: "POST" });
    } catch {
      // ignore
    }
    localStorage.setItem("loggedIn", "false");
    if (scoresSaved) clearScores(); // if they couldn't be saved keep them here so they aren't lost
    navigate("/");
  }

  // what every modal below has in common
  const modalProps = (name) => ({
    isOpen: modal === name,
    onClose: () => setModal(null),
    error,
    loading,
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <InfoPanel title="Account">
        <div className="divide-y divide-border">
          <SettingRow title="Username" description={user.username}>
            <ActionButton
              variant="outline"
              onClick={() => openModal("changeUsername")}
            >
              Change username
            </ActionButton>
          </SettingRow>
          <SettingRow
            title="Log out"
            description="Your scores are saved to your account first."
          >
            <ActionButton variant="outline" onClick={handleLogout}>
              Log out
            </ActionButton>
          </SettingRow>
        </div>
      </InfoPanel>

      <InfoPanel title="Sign-in methods">
        <div className="divide-y divide-border">
          <SettingRow
            title="Password"
            description={
              user.hasPassword
                ? "You can sign in with your email and password."
                : "Add an email and password as another way to sign in."
            }
          >
            {user.hasPassword ? (
              <ActionButton
                variant="outline"
                onClick={() => openModal("changePassword")}
              >
                Change password
              </ActionButton>
            ) : (
              <ActionButton onClick={() => openModal("addPassword")}>
                Add password
              </ActionButton>
            )}
          </SettingRow>
          <SettingRow
            title="Passkey"
            description={
              user.hasPasskey
                ? "You can sign in with your fingerprint, face or PIN."
                : "Sign in with your fingerprint, face or PIN instead."
            }
          >
            {user.hasPasskey ? (
              <>
                <ActionButton
                  variant="outline"
                  onClick={() => openModal("changePasskey")}
                >
                  Change passkey
                </ActionButton>
                <ActionButton
                  variant="outline"
                  onClick={() => openModal("deletePasskey")}
                >
                  Delete passkey
                </ActionButton>
              </>
            ) : (
              <ActionButton onClick={() => openModal("addPasskey")}>
                Add passkey
              </ActionButton>
            )}
          </SettingRow>
        </div>
      </InfoPanel>

      <InfoPanel title="Danger zone" className="border-destructive">
        <div>
          <SettingRow
            title="Delete account"
            description="Permanently deletes your account, comments and scores."
          >
            <ActionButton
              variant="danger"
              onClick={() => openModal("deleteAccount")}
            >
              Delete account
            </ActionButton>
          </SettingRow>
        </div>
      </InfoPanel>

      <FormModal
        {...modalProps("changeUsername")}
        title="Change username"
        onSubmit={handleChangeUsername}
        submitLabel="Save"
      >
        <FormField
          label="New username"
          autoComplete="username"
          required
          value={newUsername}
          onChange={(e) => setNewUsername(e.target.value)}
        />
      </FormModal>

      <FormModal
        {...modalProps("changePassword")}
        title="Change password"
        onSubmit={handleChangePassword}
        submitLabel="Change password"
      >
        <FormField
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <FormField
          label="New password"
          hint="8 characters or more"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
      </FormModal>

      <FormModal
        {...modalProps("addPassword")}
        title="Add password"
        onSubmit={handleAddPassword}
        submitLabel="Verify passkey & add"
        loadingLabel="Verifying..."
      >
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
      </FormModal>

      <FormModal
        {...modalProps("addPasskey")}
        title="Add passkey"
        onSubmit={handleAddPasskey}
        submitLabel="Create passkey"
        loadingLabel="Registering..."
      >
        <FormField
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </FormModal>

      <FormModal
        {...modalProps("changePasskey")}
        title="Change passkey"
        onSubmit={handleChangePasskey}
        submitLabel="Create new passkey"
        loadingLabel="Registering..."
      >
        <p className="text-muted-foreground">
          Your browser will ask you to make a new passkey. It replaces the one
          you use now.
        </p>
      </FormModal>

      <FormModal
        {...modalProps("deletePasskey")}
        title="Delete passkey"
        onSubmit={handleDeletePasskey}
        submitLabel="Delete passkey"
        loadingLabel="Deleting..."
        danger
      >
        <p className="text-muted-foreground">
          Your browser will ask for your passkey one last time to confirm. You
          need a password on your account to delete it.
        </p>
      </FormModal>

      <FormModal
        {...modalProps("deleteAccount")}
        title="Delete account"
        onSubmit={handleDeleteAccount}
        submitLabel="Delete account"
        loadingLabel="Deleting..."
        danger
      >
        <p className="text-muted-foreground">
          This is permanent and can&apos;t be undone. Your account, comments and
          scores will all be deleted.
          {user.hasPasskey && " You'll be asked for your passkey to confirm."}
        </p>
        {user.hasPassword && (
          <FormField
            label="Current password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </FormModal>
    </div>
  );
}
