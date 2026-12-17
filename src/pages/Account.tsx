// Account: profile, password, two-factor codes, sessions, and (members) deleting the account.
import { useMemo, useState, type ReactElement } from "react";
import { encode } from "uqr";
import { api } from "../api";
import { useAccount } from "../account";
import { useFx } from "../fx";
import { Field, Modal, Panel } from "../components/ui";
import { t, tx } from "../i18n";

/** QR code drawn as crisp pixel squares (no HTML injection, matches the game style). */
export function QrCode({ text, size = 200 }: { text: string; size?: number }) {
  const qr = useMemo(() => encode(text, { ecc: "M", border: 2 }), [text]);
  const n = qr.data.length;
  const rects: ReactElement[] = [];
  qr.data.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} />);
    }),
  );
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} className="px-art qr" role="img" aria-label={t("QR code")}>
      <rect width={n} height={n} fill="#ffffff" />
      <g fill="#1b1530">{rects}</g>
    </svg>
  );
}

export default function Account() {
  const { account, refresh, logout } = useAccount();
  const fx = useFx();
  const u = account.user;
  const [display, setDisplay] = useState(u.display_name);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [next2, setNext2] = useState("");
  const [totp, setTotp] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [onPw, setOnPw] = useState("");
  const [offPw, setOffPw] = useState("");
  const [deleting, setDeleting] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      fx.toast(ok, "✅");
      await refresh();
    } catch (e) {
      fx.error((e as Error).message);
    }
  };
  return (
    <>
      <div className="page-head">
        <h1>{t("👤 Account")}</h1>
        <span className="small ink2">
          @{u.username} · {u.role === "owner" ? t("👑 owner") : t("member")}
        </span>
      </div>
      <div className="grid2">
        <Panel title={t("🪪 Profile")}>
          <Field label={t("Display name")}>
            <input className="input" value={display} onChange={(e) => setDisplay(e.target.value)} maxLength={40} />
          </Field>
          <button className="btn good" onClick={() => run(() => api("account", { method: "PUT", body: { display_name: display } }), t("Saved"))}>
            {t("Save")}
          </button>
          <p className="tiny muted">{t("Each character has its own name, pet and looks: change those in the game (Camp wardrobe / Settings).")}</p>
        </Panel>

        <Panel title={t("🔑 Password")}>
          <Field label={t("Current password")}>
            <input className="input" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
          </Field>
          <Field label={t("New password")} help={t("At least 10 characters")}>
            <input className="input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label={t("Repeat new password")}>
            <input className="input" type="password" autoComplete="new-password" value={next2} onChange={(e) => setNext2(e.target.value)} />
          </Field>
          <button
            className="btn good"
            disabled={!cur || !next || next !== next2}
            onClick={() =>
              run(async () => {
                await api("account/password", { body: { current: cur, next } });
                setCur("");
                setNext("");
                setNext2("");
              }, t("Password changed. Other devices were logged out."))
            }
          >
            {t("Change password")}
          </button>
        </Panel>

        <Panel title={t("📱 Two-factor codes")} className="span2">
          {u.totp ? (
            <>
              <p className="small">
                <span className="chip good">{t("✓ on")}</span> {t("Logging in needs a 6-digit code from your authenticator (iPhone Passwords, Google Authenticator…).")}
              </p>
              <div className="row wrap">
                <input className="input" style={{ maxWidth: 260 }} type="password" placeholder={t("Your password to turn it off")} value={offPw} onChange={(e) => setOffPw(e.target.value)} />
                <button className="btn danger sm" disabled={!offPw} onClick={() => run(() => api("account/totp/disable", { body: { password: offPw } }).then(() => setOffPw("")), t("2FA turned off"))}>
                  {t("Turn off")}
                </button>
              </div>
            </>
          ) : totp ? (
            <div className="grid2">
              <div className="center">
                <QrCode text={totp.uri} />
                <div className="tiny muted">{t("Scan with your phone's camera or authenticator")}</div>
              </div>
              <div>
                <ol className="small" style={{ paddingLeft: 18 }}>
                  <li>
                    {tx("On iPhone tap {link} (or scan the QR from another device).", {
                      link: (
                        <a href={totp.uri} className="linkbtn">
                          {t("add to Passwords")}
                        </a>
                      ),
                    })}
                  </li>
                  <li>{tx("Or type the setup key: {key}", { key: <span className="kbd">{totp.secret.replace(/(.{4})/g, "$1 ").trim()}</span> })}</li>
                  <li>{t("Enter the 6-digit code it shows, and your password:")}</li>
                </ol>
                <input className="input" type="password" autoComplete="current-password" placeholder={t("Your password")} value={onPw} onChange={(e) => setOnPw(e.target.value)} style={{ maxWidth: 260 }} />
                <div className="row">
                  <input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 140 }} />
                  <button
                    className="btn good"
                    disabled={code.length !== 6 || !onPw}
                    onClick={() =>
                      run(async () => {
                        await api("account/totp/enable", { body: { secret: totp.secret, code, password: onPw } });
                        setTotp(null);
                        setCode("");
                        setOnPw("");
                      }, t("2FA is on! 🛡️"))
                    }
                  >
                    {t("Turn on")}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <p className="small">{t("Add a second lock: even if someone learns your password, they'd also need your phone.")}</p>
              <button className="btn violet" onClick={() => api<{ secret: string; uri: string }>("account/totp/start", { body: {} }).then(setTotp).catch((e) => fx.error(e.message))}>
                {t("Set up 2FA")}
              </button>
            </>
          )}
        </Panel>

        <Panel title={t("🚪 Sessions")}>
          <div className="row wrap">
            <button className="btn" onClick={logout}>
              {t("Log out")}
            </button>
            <button
              className="btn danger"
              onClick={() => confirm(t("Log out on every device (phone, laptop…)?")) && api("account/logout-all", { body: {} }).finally(() => location.reload())}
            >
              {t("Log out everywhere")}
            </button>
          </div>
          <p className="tiny muted">{t("Lost your phone? Log out everywhere from another device, then change your password.")}</p>
        </Panel>

        {u.role !== "owner" && (
          <Panel title={t("🗑 Delete account")}>
            <p className="small ink2">{t("Deletes your account and every character permanently.")}</p>
            <button className="btn danger" onClick={() => setDeleting(true)}>
              {t("Delete my account")}
            </button>
          </Panel>
        )}
      </div>
      {deleting && <DeleteAccount onClose={() => setDeleting(false)} />}
    </>
  );
}

function DeleteAccount({ onClose }: { onClose: () => void }) {
  const fx = useFx();
  const [pw, setPw] = useState("");
  return (
    <Modal
      title={t("🗑 Delete account")}
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            className="btn danger"
            disabled={!pw}
            onClick={() =>
              api("account", { method: "DELETE", body: { password: pw } })
                .then(() => location.replace("/"))
                .catch((e) => fx.error(e.message))
            }
          >
            {t("Delete everything")}
          </button>
        </>
      }
    >
      <p>{t("This can't be undone. Download backups of your characters first if you want to keep anything.")}</p>
      <Field label={t("Your password")}>
        <input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </Field>
    </Modal>
  );
}
