// Simplified Chinese (Singapore usage). Loaded only when Chinese is chosen.
import app from "./app";
import body from "./body";
import camp from "./camp";
import core from "./core";
import guide from "./guide";
import notes from "./notes";
import pet from "./pet";
import shared from "./shared";
import shop from "./shop";

/** Words on the screens, by English text. */
export const ui: Record<string, string> = { ...core, ...shared, ...app, ...camp, ...pet, ...notes, ...body, ...shop, ...guide };

/** Starter content (worker/seed.ts): quest titles, tracker and shop names, notes, units. */
export { default as starter } from "./starter";

/** Text the server writes: error messages, history lines, rule descriptions. Keys with {slots} are patterns. */
export { default as server } from "./server";
