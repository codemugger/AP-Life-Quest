import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/press-start-2p/400.css";
import "./styles.css";
import "./fonts.css";
import "./world.css";
import App from "./App";
import { Boundary } from "./components/Boundary";
import { deviceLang, LangRoot, loadLang } from "./i18n";

// Keep the app shell on the device so it opens fast (game data is never cached by it).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

// The language this device last used comes in before the first paint (Chinese is its own file).
const lang = deviceLang();
void (lang === "en" ? Promise.resolve() : loadLang(lang).catch(() => {})).then(() =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <LangRoot>
        <Boundary outer>
          <App />
        </Boundary>
      </LangRoot>
    </StrictMode>,
  ),
);
