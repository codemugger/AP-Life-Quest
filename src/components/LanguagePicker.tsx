// Settings → Look & sound: the app's language. The label stays in both languages so it can always
// be found again, whichever one is showing.
import type { Lang } from "../../shared/i18n";
import { t, useLang } from "../i18n";
import { useGame } from "../store";

const CHOICES: { id: Lang; name: string; hint: string }[] = [
  { id: "en", name: "English", hint: "" },
  { id: "zh", name: "简体中文", hint: "新加坡" },
];

export function LanguagePicker() {
  const { act, busy } = useGame();
  const { lang, change } = useLang();
  const pick = (id: Lang) => {
    if (id === lang) return;
    act("settings", { lang: id }, "PUT")
      .then(() => change(id))
      .catch(() => {});
  };
  return (
    <div className="field">
      <span>🌐 Language · 语言</span>
      <div className="lang-pick" role="radiogroup" aria-label="Language · 语言">
        {CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={lang === c.id}
            className={`btn sm ${lang === c.id ? "gold" : ""}`}
            disabled={busy}
            onClick={() => pick(c.id)}
            lang={c.id === "zh" ? "zh-Hans-SG" : "en"}
          >
            {c.name} {c.hint && <span className="tiny muted">{c.hint}</span>}
          </button>
        ))}
      </div>
      <span className="help">{t("Dates, buttons and starter items follow your choice. Your own notes and names stay as you wrote them.")}</span>
    </div>
  );
}
