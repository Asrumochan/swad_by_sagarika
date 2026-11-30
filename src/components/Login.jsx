import { useState } from "react";
import { login } from "../api.js";
import { checkLocal, rememberUser, updateToken } from "../auth.js";

export default function Login({ notice, onLoggedIn, onRefresh }) {
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const name = username.trim().toLowerCase();
    if (!name || !pin) return setError("Enter your username and PIN");
    setBusy(true);
    setError("");
    try {
      const local = await checkLocal(name, pin);
      if (local) {
        onLoggedIn({ username: local.username, name: local.name, role: local.role }, local.token);
        // Refresh the token and role in the background; failures are fine offline.
        login(name, pin)
          .then((r) => {
            updateToken(r.user, r.token);
            onRefresh(r.user, r.token);
          })
          .catch(() => {});
        return;
      }
      const r = await login(name, pin);
      await rememberUser(r.user, pin, r.token);
      onLoggedIn(r.user, r.token);
    } catch (err) {
      if (err.status === 401 || err.status === 429) setError(err.message);
      else setError("Can't reach the server. If it was idle it may be waking up, so try again in a minute.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lock">
      <form className="lock-card" onSubmit={submit}>
        <div className="logo">🍜</div>
        <h1>Swaad by Sagarika</h1>
        <p className="muted">Log in to continue</p>
        {notice && <div className="notice">{notice}</div>}
        <input
          className="auth-input"
          placeholder="Username"
          autoCapitalize="none"
          autoComplete="username"
          autoFocus
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          className="auth-input"
          type="password"
          inputMode="numeric"
          placeholder="PIN"
          autoComplete="current-password"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
        />
        {error && <div className="error">{error}</div>}
        <button className="btn primary wide" disabled={busy}>
          {busy ? "Signing in… (server may be waking up)" : "Log in"}
        </button>
        <p className="lock-foot">With love, Asrumochan ❤️</p>
      </form>
    </div>
  );
}
