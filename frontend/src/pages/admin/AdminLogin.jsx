import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import logo from "../../assets/logo-light.png";
import { adminLogin } from "../../api/admin";
import { useAdminAuth } from "../../store/useAdminAuth";
import { pillInput } from "../../components/admin/adminUi";

export default function AdminLogin() {
  const token = useAdminAuth((s) => s.token);
  const login = useAdminAuth((s) => s.login);
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [noBackend, setNoBackend] = useState(false);

  if (token) return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await adminLogin(password);
      login(res.token ?? res.access_token);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.status === 401 || err.status === 403 ? "Wrong password." : err.message);
      setNoBackend(err.status === 404 || err.status === 405);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-onyx flex items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-md bg-pearl p-6 lg:p-8 flex flex-col gap-5">
        <div className="flex justify-center -mt-2 rounded bg-onyx py-3">
          <img src={logo} alt="Pieces of Art by Youanna" className="h-20 w-auto object-contain" />
        </div>
        <div className="text-center">
          <h1 className="font-headline text-headline-md text-ink">Admin</h1>
          <p className="font-body text-body-sm text-stone-text">Enter the admin password to manage the store.</p>
        </div>
        <input
          type="password"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          aria-label="Password"
          className={pillInput}
        />
        {error && <p className="font-body text-body-sm text-error -mt-2">{error}</p>}
        <button type="submit" disabled={!password || busy} className="rounded-full bg-deep-teal text-on-deep-teal py-2.5 font-label text-label-lg hover:bg-deep-teal-text disabled:opacity-50">
          {busy ? "Signing in…" : "Log in"}
        </button>
        {/* Dev only: lets you look at the admin pages before the backend login exists. */}
        {import.meta.env.DEV && noBackend && (
          <button
            type="button"
            onClick={() => {
              login("dev-preview");
              navigate("/admin", { replace: true });
            }}
            className="font-label text-label-md text-deep-teal-text hover:underline"
          >
            Preview the admin without logging in (dev only)
          </button>
        )}
      </form>
    </div>
  );
}
