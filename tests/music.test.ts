// The soundtrack rules: the Shop song stays in the Shop, the rest is random without repeats.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { drawTrack, musicFor, musicGain, SHOP_TRACK, trackById, TRACKS } from "../shared/music";

describe("soundtrack", () => {
  it("plays the Shop song in the Shop and nowhere else", () => {
    expect(musicFor("shop", null)).toBe("shop");
    expect(musicFor("shop", "title")).toBe("shop");
    expect(musicFor("shop", SHOP_TRACK)).toBe("keep"); // reopening the Shop doesn't restart it
    for (const page of ["camp", "quests", "notes", "body", "journey", "trophies", "log", "settings", "guide", "more", "characters", "account", "admin"])
      expect(musicFor(page, SHOP_TRACK), page).toBe("random");
  });

  it("changes the song with every section, but not for the phone's ☰ More menu", () => {
    expect(musicFor("quests", "title")).toBe("random");
    expect(musicFor("more", "title")).toBe("keep");
    expect(musicFor("more", null)).toBe("random");
  });

  it("never draws the Shop song, never repeats in a row, and plays all before any comes back", () => {
    const others = TRACKS.length - 1;
    for (const rnd of [Math.random, () => 0, () => 0.999999, () => 1]) {
      let bag: string[] = [];
      let last: string | null = null;
      const heard: string[] = [];
      for (let i = 0; i < others * 6; i++) {
        const d = drawTrack(bag, last, rnd);
        expect(d.id).toBeDefined();
        expect(d.id).not.toBe(SHOP_TRACK);
        expect(d.id).not.toBe(last);
        bag = d.bag;
        last = d.id;
        heard.push(d.id);
      }
      expect(new Set(heard.slice(0, others)).size).toBe(others);
    }
  });

  it("has unique ids that are safe in an address", () => {
    expect(new Set(TRACKS.map((x) => x.id)).size).toBe(TRACKS.length);
    for (const x of TRACKS) expect(x.id).toMatch(/^[a-z0-9-]+$/);
    expect(trackById("../../index.html")).toBeUndefined();
  });

  it("turns the slider into a loudness between 0 and 1", () => {
    expect([musicGain(0), musicGain(100), musicGain(-5), musicGain(500)]).toEqual([0, 1, 0, 1]);
    expect(musicGain(40)).toBeCloseTo(0.16);
  });

  // the songs aren't in git, so this only runs on the PC that has them
  const dir = join(__dirname, "..", "Soundtrack");
  it.runIf(existsSync(dir))("lists every song in the Soundtrack folder", () => {
    expect(TRACKS.map((x) => x.file).sort()).toEqual(readdirSync(dir).filter((f) => f.endsWith(".mp3")).sort());
  });
});
