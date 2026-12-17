// Translation core. English text is the key: t("Save") returns "Save" in English and the
// registered translation in other languages. The Worker never registers a dictionary, so
// everything it builds stays English; the app loads the Chinese one when it is chosen.
//
// Rules (see src/i18n/README.md):
// - write the English straight into the call: t("Saved!"), never t(`Saved ${x}`)
// - put changing parts in {braces}: t("{n} days left", { n })
// - module-level lists of labels use N("…") so they are found by the checker, and are
//   translated where they are shown: t(item.label)

export type Lang = "en" | "zh";
export const LANGS: readonly Lang[] = ["en", "zh"];
export const isLang = (x: unknown): x is Lang => x === "en" || x === "zh";

let current: Lang = "en";
const dicts: Partial<Record<Lang, Record<string, string>>> = {};

export const getLang = (): Lang => current;
export function setLang(l: Lang) {
  current = l;
}
export function registerDict(l: Lang, d: Record<string, string>) {
  dicts[l] = { ...dicts[l], ...d };
}
export const hasDict = (l: Lang) => l === "en" || !!dicts[l];

export type Vars = Record<string, string | number>;

/** Fill {name} slots. Unknown slots are left as they are. */
export function fill(s: string, vars?: Vars): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** The text in the current language (falls back to the English). */
export function t(en: string, vars?: Vars): string {
  const s = current === "en" ? en : (dicts[current]?.[en] ?? en);
  return fill(s, vars);
}

/** Is there a translation for this exact text? (for data such as starter titles) */
export const known = (en: string) => current !== "en" && dicts[current]?.[en] !== undefined;

/** One or many: tp(n, "{n} day", "{n} days"). Chinese has no plural, both map to one text. */
export function tp(n: number, one: string, many: string, vars?: Vars): string {
  return t(n === 1 ? one : many, { n, ...vars });
}

/** Marks a label for translation where it is defined; translate it with t() where it is shown. */
export const N = (en: string) => en;

/** Locale for dates and numbers. */
export const locale = () => (current === "zh" ? "zh-SG" : "en-SG");

/** Joins a list the way the language does: "a, b and c" / "a、b和c". */
export function joinList(xs: string[]): string {
  if (current === "zh") return xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join("、")}和${xs[xs.length - 1]}`;
  return xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}
