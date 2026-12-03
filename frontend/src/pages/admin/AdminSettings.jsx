import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Lock, LockOpen } from "lucide-react";
import { fetchSettings, updateSettings, testNotify } from "../../api/admin";
import { useAdminData } from "../../hooks/useAdminData";
import PageHeader from "../../components/admin/PageHeader";
import Notice from "../../components/admin/Notice";
import { fieldLabel, input, primaryBtn } from "../../components/admin/adminUi";
import { num, str } from "../../components/admin/formUtils";

function Section({ id, title, children }) {
  return (
    <section id={id} className="rounded-md bg-sand border border-stone/30 p-4 lg:p-6 flex flex-col gap-4 scroll-mt-24">
      <h2 className="font-headline text-headline-md text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-1">
      <span className={fieldLabel}>{label}</span>
      {children}
      {hint && <span className="font-body text-body-sm text-stone-text">{hint}</span>}
    </label>
  );
}

export default function AdminSettings() {
  const { data, error, setData } = useAdminData(fetchSettings);
  const [f, setF] = useState(null);
  const [lockPassword, setLockPassword] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState({ text: "", tone: "info" });
  const [testResults, setTestResults] = useState(null);

  useEffect(() => {
    if (!data) return;
    setF({
      lock_message: data.lock_message ?? "",
      shipping_egp: str(data.shipping_egp),
      shipping_usd: str(data.shipping_usd),
      free_shipping_over_egp: str(data.free_shipping_over_egp),
      free_shipping_over_usd: str(data.free_shipping_over_usd),
      whatsapp_number: data.whatsapp_number ?? "",
      instagram: data.instagram ?? "",
      notify_email: data.notify_email ?? "",
      notify_whatsapp: data.notify_whatsapp ?? "",
    });
  }, [data]);

  const { hash } = useLocation();
  const ready = !!f;
  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [ready, hash]);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const save = async (body, label) => {
    setBusy(label);
    setMsg({ text: "", tone: "info" });
    try {
      const updated = await updateSettings(body);
      setData((d) => ({ ...d, ...body, ...(updated ?? {}), lock_password: undefined }));
      setMsg({ text: "Saved.", tone: "info" });
      return true;
    } catch (e) {
      setMsg({ text: e.message, tone: "error" });
      return false;
    } finally {
      setBusy("");
    }
  };

  if (error) return <Notice tone="error">{error.message}</Notice>;
  if (!data || !f) return <p className="font-body text-body-md text-stone-text">Loading settings…</p>;

  const locked = !!data.locked;
  const toggleLock = async () => {
    if (!locked && !data.has_lock_password && !lockPassword) {
      setMsg({ text: "Set a password first, so you and your guests can still get in.", tone: "error" });
      return;
    }
    const body = { locked: !locked, lock_message: f.lock_message.trim() || null };
    if (lockPassword) body.lock_password = lockPassword;
    if (await save(body, "lock")) {
      setLockPassword("");
      if (lockPassword) setData((d) => ({ ...d, has_lock_password: true }));
    }
  };

  const runTest = async () => {
    setBusy("test");
    setTestResults(null);
    try {
      const res = await testNotify();
      setTestResults(res?.results ?? []);
    } catch (e) {
      setMsg({ text: e.message, tone: "error" });
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Lock the shop, set shipping, and choose where order alerts go." />
      {msg.text && <Notice tone={msg.tone}>{msg.text}</Notice>}

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start">
        <Section id="lock" title="Site lock">
          <div className={`rounded-md p-4 flex items-center gap-3 ${locked ? "bg-onyx text-on-onyx" : "bg-pearl border border-stone/25"}`}>
            {locked ? <Lock size={22} className="text-diamond-teal" /> : <LockOpen size={22} className="text-deep-teal-text" />}
            <div className="flex-1">
              <p className="font-label text-label-lg">{locked ? "The shop is locked" : "The shop is open"}</p>
              <p className={`font-body text-body-sm ${locked ? "text-on-onyx/70" : "text-stone-text"}`}>
                {locked ? "Visitors need the password to see the shop." : "Anyone can browse and order."}
              </p>
            </div>
          </div>
          <Field label="Message on the lock screen">
            <input value={f.lock_message} onChange={set("lock_message")} placeholder="We're restocking. Back on Friday!" className={input} />
          </Field>
          <Field
            label={data.has_lock_password ? "Change password (optional)" : "Password for guests"}
            hint="Give this to people you want to let in while the shop is locked."
          >
            <input type="password" autoComplete="new-password" value={lockPassword} onChange={(e) => setLockPassword(e.target.value)} className={input} />
          </Field>
          <div className="flex flex-wrap gap-2 justify-end">
            {(lockPassword || f.lock_message !== (data.lock_message ?? "")) && (
              <button
                type="button"
                disabled={!!busy}
                onClick={async () => {
                  const body = { lock_message: f.lock_message.trim() || null };
                  if (lockPassword) body.lock_password = lockPassword;
                  if (await save(body, "lockinfo") && lockPassword) {
                    setLockPassword("");
                    setData((d) => ({ ...d, has_lock_password: true }));
                  }
                }}
                className="rounded-full border border-onyx px-5 py-2 font-label text-label-md text-ink hover:bg-onyx hover:text-on-onyx disabled:opacity-50"
              >
                Save
              </button>
            )}
            <button
              type="button"
              disabled={!!busy}
              onClick={toggleLock}
              className={`rounded-full px-5 py-2 font-label text-label-md disabled:opacity-50 ${locked ? "bg-deep-teal text-on-deep-teal hover:bg-deep-teal-text" : "bg-onyx text-on-onyx hover:bg-ink"}`}
            >
              {busy === "lock" ? "…" : locked ? "Unlock the shop" : "Lock the shop"}
            </button>
          </div>
        </Section>

        <Section id="shipping" title="Shipping">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Shipping (EGP)"><input type="number" min="0" value={f.shipping_egp} onChange={set("shipping_egp")} className={`${input} tabular-nums`} /></Field>
            <Field label="Shipping (USD)"><input type="number" min="0" value={f.shipping_usd} onChange={set("shipping_usd")} className={`${input} tabular-nums`} /></Field>
            <Field label="Free over (EGP)"><input type="number" min="0" value={f.free_shipping_over_egp} onChange={set("free_shipping_over_egp")} placeholder="Never" className={`${input} tabular-nums`} /></Field>
            <Field label="Free over (USD)"><input type="number" min="0" value={f.free_shipping_over_usd} onChange={set("free_shipping_over_usd")} placeholder="Never" className={`${input} tabular-nums`} /></Field>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!!busy}
              onClick={() =>
                save(
                  {
                    shipping_egp: num(f.shipping_egp) ?? 0,
                    shipping_usd: num(f.shipping_usd) ?? 0,
                    free_shipping_over_egp: num(f.free_shipping_over_egp),
                    free_shipping_over_usd: num(f.free_shipping_over_usd),
                  },
                  "shipping"
                )
              }
              className={primaryBtn}
            >
              {busy === "shipping" ? "Saving…" : "Save shipping"}
            </button>
          </div>
        </Section>

        <Section id="alerts" title="Contact & order alerts">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Shop WhatsApp number" hint="Shown to customers."><input value={f.whatsapp_number} onChange={set("whatsapp_number")} placeholder="+20 1xx xxx xxxx" className={input} /></Field>
            <Field label="Instagram"><input value={f.instagram} onChange={set("instagram")} placeholder="@piecesofart" className={input} /></Field>
            <Field label="Send order alerts to email" hint={data.email_alerts_ready ? "Email alerts are ready." : "Email sending isn't set up on the server yet."}>
              <input type="email" value={f.notify_email} onChange={set("notify_email")} className={input} />
            </Field>
            <Field label="Send order alerts to WhatsApp" hint={data.whatsapp_alerts_ready ? "WhatsApp alerts are ready." : "WhatsApp sending isn't set up on the server yet."}>
              <input value={f.notify_whatsapp} onChange={set("notify_whatsapp")} placeholder="+20 1xx xxx xxxx" className={input} />
            </Field>
          </div>
          {testResults && (
            <ul className="rounded bg-pearl border border-stone/25 p-3 font-body text-body-sm text-ink flex flex-col gap-1">
              {testResults.length === 0 && <li>No alert channels are set up.</li>}
              {testResults.map((r, i) => (
                <li key={i}>{typeof r === "string" ? r : `${r.channel ?? "Alert"}: ${r.ok ? "sent" : r.error || r.message || "failed"}`}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" disabled={!!busy} onClick={runTest} className="rounded-full border border-onyx px-5 py-2 font-label text-label-md text-ink hover:bg-onyx hover:text-on-onyx disabled:opacity-50">
              {busy === "test" ? "Sending…" : "Send test alert"}
            </button>
            <button
              type="button"
              disabled={!!busy}
              onClick={() =>
                save(
                  {
                    whatsapp_number: f.whatsapp_number.trim() || null,
                    instagram: f.instagram.trim() || null,
                    notify_email: f.notify_email.trim() || null,
                    notify_whatsapp: f.notify_whatsapp.trim() || null,
                  },
                  "alerts"
                )
              }
              className={primaryBtn}
            >
              {busy === "alerts" ? "Saving…" : "Save"}
            </button>
          </div>
        </Section>
      </div>
    </>
  );
}
