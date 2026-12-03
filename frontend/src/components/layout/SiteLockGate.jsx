import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import logo from "../../assets/logo-light.png";
import { fetchSite, unlockSite, getSiteToken, clearSiteToken, LOCK_EVENT } from "../../api/site";

// Shows a password screen instead of the shop while the owner has the site locked.
export default function SiteLockGate({ children }) {
  const [site, setSite] = useState(null);
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchSite()
      .then((s) => {
        if (cancelled) return;
        setSite(s);
        if (s.locked && !getSiteToken()) setLocked(true);
      })
      .catch(() => {});
    const onLocked = () => {
      clearSiteToken();
      setLocked(true);
    };
    window.addEventListener(LOCK_EVENT, onLocked);
    return () => {
      cancelled = true;
      window.removeEventListener(LOCK_EVENT, onLocked);
    };
  }, []);

  if (!locked) return children;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await unlockSite(password);
      window.location.reload(); // reload so every page refetches with the token
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const wa = site?.whatsapp_number?.replace(/\D/g, "");

  return (
    <div className="min-h-screen bg-onyx text-on-onyx flex items-center justify-center px-4">
      <div className="w-full max-w-sm flex flex-col items-center text-center gap-6">
        <img src={logo} alt="Pieces of Art by Youanna" className="h-28 w-auto object-contain" />
        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-headline-md flex items-center justify-center gap-2">
            <Lock size={20} className="text-diamond-teal" /> We'll be back soon
          </h1>
          <p className="font-body text-body-md text-on-onyx/75">
            {site?.message || "The shop is closed for a little while. Have the password? Enter it below."}
          </p>
        </div>
        <form onSubmit={submit} className="w-full flex flex-col gap-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            aria-label="Password"
            className="w-full rounded-full bg-white/10 border border-white/25 px-4 py-2.5 font-body text-body-md text-on-onyx placeholder:text-on-onyx/50 outline-none focus:border-diamond-teal"
          />
          {error && <p className="font-body text-body-sm text-error">{error}</p>}
          <button type="submit" disabled={!password || busy} className="rounded-full bg-diamond-teal text-on-diamond-teal py-2.5 font-label text-label-lg disabled:opacity-50">
            {busy ? "Checking…" : "Enter"}
          </button>
        </form>
        <div className="flex gap-4 font-label text-label-md">
          {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="text-diamond-teal hover:underline">WhatsApp</a>}
          {site?.instagram && (
            <a href={site.instagram.startsWith("http") ? site.instagram : `https://instagram.com/${site.instagram.replace("@", "")}`} target="_blank" rel="noreferrer" className="text-diamond-teal hover:underline">
              Instagram
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
