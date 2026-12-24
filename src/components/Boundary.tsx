// Keeps one broken screen from taking the whole app down: it shows a "reload" card instead of a blank page.
import { Component, lazy, type ComponentType, type ReactNode } from "react";
import { clearCachedStates } from "../api";
import { t } from "../i18n";

const RELOADED = "aplq-reloaded";

/** Reload, unless that was already tried a moment ago (or there's no internet, when it can't help). */
function reloadOnce(): boolean {
  if (!navigator.onLine) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) < 60_000) return false;
    sessionStorage.setItem(RELOADED, String(Date.now()));
  } catch {
    return false;
  }
  location.reload();
  return true;
}

/**
 * React.lazy for a page of the app. Right after an update, an app that was still open asks for page files
 * that are gone from the server: reloading once brings in the new version.
 */
export const lazyPage = <T extends ComponentType<any>>(load: () => Promise<{ default: T }>) =>
  lazy(() =>
    load().catch((e) => {
      if (reloadOnce()) return new Promise<never>(() => {}); // on its way out
      throw e;
    }),
  );

export class Boundary extends Component<{ children: ReactNode; /** around the whole app */ outer?: boolean }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });

  render() {
    if (!this.state.failed) return this.props.children;
    const { outer } = this.props;
    const reload = () => {
      if (outer) clearCachedStates(); // in case the copy kept on this device is what broke
      location.reload();
    };
    const card = (
      <div className="panel login">
        <div style={{ fontSize: 40 }}>🩹</div>
        <h1>{t("Oops, this page tripped")}</h1>
        <p className="muted">
          {navigator.onLine
            ? t("Your data is safe on the server. Reloading usually fixes it.")
            : t("You're offline and this page isn't on this device yet. Try again when you're back online.")}
        </p>
        <button className="btn primary" onClick={reload}>
          {t("Reload")}
        </button>
      </div>
    );
    return outer ? <div className="login-wrap">{card}</div> : card;
  }
}
