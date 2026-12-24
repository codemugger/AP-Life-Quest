// Copies the songs listed in shared/music.ts from Soundtrack/ (on this PC only, not in git) to public/api/music/
// (also not in git), where `npm run dev` and `npm run build` pick them up. vite.config.ts runs this every time.
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TRACKS } from "../shared/music.ts";

export function installSoundtrack(root = join(dirname(fileURLToPath(import.meta.url)), "..")) {
  const out = join(root, "public", "api", "music");
  const missing = [];
  for (const { id, file } of TRACKS) {
    const from = join(root, "Soundtrack", file);
    const to = join(out, `${id}.mp3`);
    if (!existsSync(from)) {
      if (!existsSync(to)) missing.push(file);
      continue;
    }
    if (existsSync(to) && statSync(to).size === statSync(from).size) continue;
    mkdirSync(out, { recursive: true });
    copyFileSync(from, to);
  }
  if (missing.length) console.warn(`\n♪ Soundtrack: ${missing.length} of ${TRACKS.length} songs are not in Soundtrack/, so they won't play: ${missing.join(", ")}\n`);
  return missing;
}
