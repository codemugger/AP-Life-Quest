// Background music: one song at a time, chosen by the section on screen (rules in shared/music.ts).
//
// - Browsers only allow sound after a tap, so the first song starts with the first tap or key press.
// - Each song is downloaded once and kept on the device (Cache Storage), so it also plays offline.
// - It plays through a volume knob in Web Audio, because an iPhone ignores <audio>.volume.
// - It steps aside while a voice memo records or plays (holdMusic) and while the app is in the background.
import { useSyncExternalStore } from "react";
import { drawTrack, musicFor, musicGain, SHOP_TRACK, trackById } from "../shared/music";
import { audioContext } from "./sound";

const CACHE = "aplq-music-v1"; // public/sw.js keeps this one when it tidies up
const SETTLE_MS = 300; // hopping quickly through sections only starts the last one's song
const FADE_S = 0.35;

// ---- what should be playing ----
let on = false;
let volume = 0;
let section: string | null = null; // the page on screen; null = no game open
let holds = 0;
let wanted: string | null = null; // the chosen song
let bag: string[] = [];

// ---- what is playing ----
let el: HTMLAudioElement | null = null;
let gain: GainNode | null = null;
let loaded: { id: string; url: string } | null = null;
let unlocked = false; // has a tap allowed sound yet?
let job = 0; // the newest request wins
let settle: ReturnType<typeof setTimeout> | undefined;
let pausing: ReturnType<typeof setTimeout> | undefined;
let unavailable = false; // the server had no file for the last song (a build without the Soundtrack folder)

// ---- "now playing", for Settings ----
export interface NowPlaying {
  title: string | null;
  unavailable: boolean;
}
let now: NowPlaying = { title: null, unavailable: false };
const listeners = new Set<() => void>();
function announce() {
  const title = loaded && el && !el.paused && allowed() ? (trackById(loaded.id)?.title ?? null) : null;
  if (title === now.title && unavailable === now.unavailable) return;
  now = { title, unavailable };
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = title ? new MediaMetadata({ title, artist: "AP Life Quest" }) : null;
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
export const useNowPlaying = () => useSyncExternalStore(subscribe, () => now);

const allowed = () => on && !!section && holds === 0 && document.visibilityState === "visible";

/**
 * How an iPhone treats our sound. "ambient" = like a game: it follows the silent switch and mixes with your own
 * music. Recording and voice memos need the normal behaviour, so that comes back whenever we're quiet.
 */
function audioSession(type: "ambient" | "auto") {
  const s = (navigator as { audioSession?: { type: string } }).audioSession;
  if (s && s.type !== type) s.type = type;
}

/** One second of silence, to play inside the first tap: from then on the element may start songs by itself. */
function silence(): string {
  const n = 8000;
  const b = new DataView(new ArrayBuffer(44 + n));
  const text = (at: number, s: string) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  b.setUint32(4, 36 + n, true);
  text(8, "WAVEfmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true); // PCM, mono, 8 kHz, 8 bit
  b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true);
  b.setUint32(28, 8000, true);
  b.setUint16(32, 1, true);
  b.setUint16(34, 8, true);
  text(36, "data");
  b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([b.buffer], { type: "audio/wav" }));
}

function player(): HTMLAudioElement {
  if (el) return el;
  el = new Audio();
  el.preload = "auto";
  el.addEventListener("ended", () => loaded && section && choose("random")); // (the Shop song loops)
  el.addEventListener("play", announce);
  el.addEventListener("pause", announce);
  const ctx = audioContext();
  if (ctx) {
    gain = ctx.createGain();
    gain.gain.value = 0;
    ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
  }
  return el;
}

function fadeTo(v: number, secs = FADE_S) {
  if (gain) {
    const at = gain.context.currentTime;
    gain.gain.cancelScheduledValues(at);
    gain.gain.setTargetAtTime(v, at, secs / 3);
  } else if (el) el.volume = v;
}

const GESTURES = ["click", "touchend", "keydown"] as const;
function waitForTap() {
  unlocked = false;
  GESTURES.forEach((g) => window.addEventListener(g, unlock, { capture: true, passive: true }));
}
function unlock() {
  if (!allowed()) return; // nothing to play yet: a later tap will do
  GESTURES.forEach((g) => window.removeEventListener(g, unlock, { capture: true }));
  unlocked = true;
  const a = player();
  void audioContext()?.resume();
  if (!loaded) {
    const url = silence();
    a.src = url;
    a.play().catch((e: Error) => e.name === "NotAllowedError" && waitForTap());
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  sync();
}

/** The song's file: from this device if it was heard before, otherwise downloaded once and kept. */
async function fetchSong(id: string): Promise<Blob | null> {
  const url = `/api/music/${id}`;
  const cache = await globalThis.caches?.open(CACHE).catch(() => null);
  const hit = await cache?.match(url);
  if (hit) return hit.blob();
  const res = await fetch(url, { credentials: "same-origin" });
  if (!res.ok) {
    if (res.status === 404) unavailable = true;
    return null;
  }
  const blob = await res.blob();
  await cache?.put(url, new Response(blob, { headers: { "content-type": "audio/mpeg" } })).catch(() => undefined); // device full: fine
  return blob;
}

/** Offline or a failed download: something heard before is better than silence (never in the Shop). */
async function anyKept(): Promise<{ id: string; blob: Blob } | null> {
  const cache = await globalThis.caches?.open(CACHE).catch(() => null);
  const ids = ((await cache?.keys()) ?? []).map((r) => new URL(r.url).pathname.split("/").pop()!).filter((id) => id !== SHOP_TRACK && trackById(id));
  if (!ids.length) return null;
  const id = ids[Math.floor(Math.random() * ids.length)];
  return { id, blob: await (await cache!.match(`/api/music/${id}`))!.blob() };
}

async function start(id: string) {
  const my = ++job;
  const a = player();
  // in or out of the Shop, the old song goes straight away; otherwise it plays on until the new one is here
  if (loaded && (id === SHOP_TRACK) !== (loaded.id === SHOP_TRACK)) fadeTo(0);
  let song: { id: string; blob: Blob } | null = null;
  try {
    const blob = await fetchSong(id);
    if (blob) {
      song = { id, blob };
      unavailable = false;
    }
  } catch {
    /* offline: below */
  }
  if (!song && id !== SHOP_TRACK) song = await anyKept().catch(() => null);
  if (my !== job) return; // another section was opened meanwhile
  if (!song) {
    fadeTo(0);
    a.pause();
    return announce();
  }
  fadeTo(0);
  if (loaded && !a.paused) await new Promise((ok) => setTimeout(ok, FADE_S * 1000));
  if (my !== job) return;
  const old = loaded?.url;
  loaded = { id: song.id, url: URL.createObjectURL(song.blob) };
  wanted = song.id;
  a.src = loaded.url;
  a.loop = song.id === SHOP_TRACK;
  if (old) URL.revokeObjectURL(old);
  resume();
  void prepareShop();
}

/** Has the Shop song ready early, so walking into the Shop doesn't start with a silent download. */
async function prepareShop() {
  const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (!saving) await fetchSong(SHOP_TRACK).catch(() => null);
}

function resume() {
  if (!allowed() || !unlocked || !loaded || !el) return;
  clearTimeout(pausing);
  audioSession("ambient");
  const ctx = audioContext();
  if (ctx && ctx.state !== "running") void ctx.resume();
  const mine = loaded;
  el.play().then(
    () => {
      if (mine === loaded && allowed()) fadeTo(musicGain(volume));
      announce();
    },
    (e: Error) => e.name === "NotAllowedError" && waitForTap(),
  );
}

/** Makes what you hear match what should be playing. */
function sync() {
  if (!allowed()) {
    if (el && !el.paused) {
      fadeTo(0, 0.15);
      clearTimeout(pausing);
      const stop = () => !allowed() && el?.pause();
      // in the background timers sleep, and a recording must not catch the tail: stop at once
      if (document.visibilityState !== "visible" || holds) stop();
      else pausing = setTimeout(stop, 250);
    }
    audioSession("auto");
    return announce();
  }
  if (!unlocked || !wanted) return;
  if (loaded?.id === wanted) resume();
  else void start(wanted);
}

function choose(what: "shop" | "random") {
  if (what === "shop") wanted = SHOP_TRACK;
  else ({ id: wanted, bag } = drawTrack(bag, loaded?.id ?? wanted));
  sync();
}

// ---- used by the app ----

/** The page on screen changed (null = the game was closed). */
export function musicSection(page: string | null) {
  section = page;
  clearTimeout(settle);
  if (!page) {
    on = false; // the next game loaded says what it wants
    wanted = null;
    job++;
    return sync();
  }
  settle = setTimeout(() => {
    const what = musicFor(page, wanted);
    if (what === "keep") sync();
    else choose(what);
  }, SETTLE_MS);
}

/** The character's settings: music on or off, and how loud (0–100). */
export function setMusic(isOn: boolean, vol: number) {
  const louder = vol !== volume;
  volume = vol;
  if (isOn !== on) {
    on = isOn;
    if (isOn && !unlocked) {
      waitForTap();
      if (navigator.userActivation?.isActive) unlock(); // switched on by a tap just now: that one counts
    }
    sync();
  } else if (louder && allowed() && el && !el.paused) fadeTo(musicGain(volume), 0.1);
}

/** Another random song now. */
export function nextSong() {
  if (section && section !== "shop") choose("random");
}

/** Quiet, please (recording or playing a voice memo). Call the returned function when done. */
export function holdMusic(): () => void {
  holds++;
  sync();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds--;
    sync();
  };
}

if (typeof document !== "undefined") document.addEventListener("visibilitychange", sync);
