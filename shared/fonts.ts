// App fonts (Settings → Look & sound). Classic is the original pixel font and stays the default.
// Every font is self-hosted (src/fonts, SIL Open Font License) and only downloaded when shown.
// The @font-face rules in src/fonts.css size each one to sit like Classic, and give each a
// "title" twin scaled up to stand as tall as the chunky pixel titles.
import { N } from "./i18n";

export interface AppFont {
  id: string;
  emoji: string;
  name: string;
  blurb: string;
  /** CSS font-family for body text. */
  text: string;
  /** CSS font-family for titles and labels when "Titles: same as text" is on. */
  title: string;
}

const FALLBACK = 'ui-rounded, system-ui, -apple-system, "Segoe UI", sans-serif';
/** Chinese characters in titles: a bold Chinese face scaled to stand as tall as the title letters (src/fonts.css). */
const CJK_TITLE = '"Quest CJK Title"';

export const FONTS: AppFont[] = [
  { id: "classic", emoji: "👾", name: N("Classic"), blurb: N("The original pixel font"), text: `"Quest", ${FALLBACK}`, title: `"Quest Title", ${CJK_TITLE}, ${FALLBACK}` },
  { id: "pixel", emoji: "🕹️", name: N("Pixel Smooth"), blurb: N("The Classic pixel look drawn finer, so long notes read more easily (Jersey 20)"), text: `"Quest Pixel", ${FALLBACK}`, title: `"Quest Pixel Title", ${CJK_TITLE}, ${FALLBACK}` },
  { id: "rounded", emoji: "🍡", name: N("Rounded"), blurb: N("Soft and friendly, easy on the eyes (Nunito)"), text: `"Quest Rounded", ${FALLBACK}`, title: `"Quest Rounded Title", ${CJK_TITLE}, ${FALLBACK}` },
  { id: "legible", emoji: "🔍", name: N("Hyperlegible"), blurb: N("Made for reading: 0 and O, 1, l and I, 5 and S never look alike (Atkinson Hyperlegible)"), text: `"Quest Legible", ${FALLBACK}`, title: `"Quest Legible Title", ${CJK_TITLE}, ${FALLBACK}` },
  { id: "phone", emoji: "📱", name: N("Phone's own"), blurb: N("Your phone's system font, nothing to download"), text: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`, title: `"Quest Phone Title", ${CJK_TITLE}, system-ui, -apple-system, "Segoe UI", sans-serif` },
  { id: "hand", emoji: "✍️", name: N("Handwritten"), blurb: N("Cozy journal handwriting (Patrick Hand)"), text: `"Quest Hand", ${FALLBACK}`, title: `"Quest Hand Title", ${CJK_TITLE}, ${FALLBACK}` },
];

export const FONT_IDS = FONTS.map((f) => f.id);
export const DEFAULT_FONT = "classic";

/** Titles and small labels: the original pixel font ("pixel") or the chosen text font ("text"). */
export const TITLE_FONTS = ["pixel", "text"] as const;
export type TitleFont = (typeof TITLE_FONTS)[number];

/** The pixel title font the stylesheet uses by default. */
export const PIXEL_TITLES = '"Press Start 2P", "Quest CJK Title", "Quest", monospace';

export function fontOf(id: string | undefined): AppFont {
  return FONTS.find((f) => f.id === id) ?? FONTS[0];
}

/**
 * CSS variables to set on <html> for a font choice: --font (text) and --font-px (titles).
 * Classic with pixel titles is the stylesheet's own default, so nothing is set.
 */
export function fontVars(font: string | undefined, titles: string | undefined): Record<string, string> {
  const f = fontOf(font);
  const out: Record<string, string> = {};
  if (f.id !== DEFAULT_FONT) out["--font"] = f.text;
  if (titles === "text") out["--font-px"] = f.title;
  return out;
}

export const FONT_VARS = ["--font", "--font-px"];
