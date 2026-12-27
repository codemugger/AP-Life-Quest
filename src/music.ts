// Background music: one song at a time, chosen by the section on screen (rules in shared/music.ts).
//
// - Browsers only allow sound after a tap, so the first song starts with the first tap or key press.
// - Each song is downloaded once and kept on the device (Cache Storage), so it also plays offline.
// - It plays through a volume knob in Web Audio, because an iPhone ignores <audio>.volume.
// - The next song is fetched ahead, so a new section doesn't wait for a download. A slow or failed one is
//   covered by a song already on the device, and tried again.
// - Whatever stops the sound (a phone call, a broken file), the next tap or the check every few seconds restarts it.
// - It steps aside while a voice memo records or plays (holdMusic) and while the app is in the background.
import { useSyncExternalStore } from "react";
import { drawTrack, musicFor, musicGain, SHOP_TRACK, trackById } from "../shared/music";
import { audioContext } from "./sound";

const CACHE = "aplq-music-v1"; // public/sw.js keeps this one when it tidies up
const SETTLE_MS = 300; // hopping quickly through sections only starts the last one's song
const FADE_S = 0.35;
const SLOW_MS = 1500; // a download slower than this is covered by a song the device already has
const STALL_MS = 15_000; // no data for this long: the download is stuck
const CHECK_MS = 3000;

// ---- what should be playing ----
let on = false;
let volume = 0;
let section: string | null = null; // the page on screen; null = no game open
let holds = 0;
let wanted: string | null = null; // the chosen song
let bag: string[] = [];
let upcoming: string | null = null; // the next random song, fetched ahead
let paused = false; // paused with a headset or keyboard button, until the next tap or section

// ---- what is playing ----
let el: HTMLAudioElement | null = null;
let gain: GainNode | null = null;
let loaded: { id: string; url: string } | null = null;
let unlocked = false; // has a tap allowed sound yet?
let starting: string | null = null; // the song being fetched to play now
let level = 0; // where the volume knob is heading
let tries = 0; // failures in a row
let retry: ReturnType<typeof setTimeout> | undefined;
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
  const title = loaded && el && !el.paused && allowed() && audioContext()?.state !== "suspended" ? (trackById(loaded.id)?.title ?? null) : null;
  if (title === now.title && unavailable === now.unavailable) return;
  now = { title, unavailable };
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = title ? new MediaMetadata({ title, artist: "AP Life Quest" }) : null;
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
export const useNowPlaying = () => useSyncExternalStore(subscribe, () => now);

const allowed = () => on && !paused && !!section && holds === 0 && document.visibilityState === "visible";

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
  el.addEventListener("ended", () => {
    if (!loaded || !section) return; // (the Shop song loops)
    if (starting && starting !== SHOP_TRACK) resume(); // the next song is still on its way: this one again
    else if (!starting) choose("random");
  });
  el.addEventListener("error", () => loaded && el?.src === loaded.url && broken());
  el.addEventListener("play", announce);
  el.addEventListener("pause", announce);
  setInterval(check, CHECK_MS);
  if ("mediaSession" in navigator) {
    const button = (stop: boolean) => () => ((paused = stop), sync());
    try {
      navigator.mediaSession.setActionHandler("pause", button(true));
      navigator.mediaSession.setActionHandler("play", button(false));
    } catch {
      /* an older browser: its buttons just pause until the next check */
    }
  }
  const ctx = audioContext();
  if (ctx) {
    gain = ctx.createGain();
    gain.gain.value = 0;
    ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
    ctx.addEventListener("statechange", () => (ctx.state === "running" && allowed() && el?.paused ? sync() : announce()));
  }
  return el;
}

function fadeTo(v: number, secs = FADE_S) {
  level = v;
  if (gain) {
    const at = gain.context.currentTime;
    gain.gain.cancelScheduledValues(at);
    gain.gain.setTargetAtTime(v, at, secs / 3);
  } else if (el) el.volume = v;
}

/** The browser wants a tap before it plays anything (again). */
function needTap() {
  unlocked = false;
  announce();
}

/**
 * Every tap and key press: the first one allows sound, and any later one brings it back if something stopped it.
 * (Browsers only listen to a request made inside the tap itself, so nothing here may wait.)
 */
function onTap() {
  paused = false;
  if (!allowed()) return; // nothing to play yet: a later tap will do
  const a = player();
  wake();
  if (unlocked && !a.paused) return;
  if (!unlocked && (!loaded || loaded.id !== wanted)) {
    drop();
    const url = silence();
    a.loop = false;
    a.src = url;
    a.play().catch((e: Error) => e.name === "NotAllowedError" && needTap());
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  unlocked = true;
  sync();
}

/** After a phone call or a while in the background the audio engine can be asleep. */
function wake() {
  const ctx = audioContext();
  if (ctx && ctx.state !== "running") void ctx.resume().catch(() => undefined);
}

/** Forget the song in the player. */
function drop() {
  const url = loaded?.url;
  loaded = null;
  if (url) URL.revokeObjectURL(url);
}

const songUrl = (id: string) => `/api/music/${id}`;
const openCache = () => globalThis.caches?.open(CACHE).catch(() => null);
const saving = () => !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

async function download(id: string): Promise<Blob | null> {
  const stuck = new AbortController();
  let timer = setTimeout(() => stuck.abort(), STALL_MS);
  try {
    const res = await fetch(songUrl(id), { credentials: "same-origin", signal: stuck.signal });
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("audio/")) {
      if (res.status === 404) unavailable = true;
      return null;
    }
    const parts: BlobPart[] = [];
    for (const reader = res.body!.getReader(); ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value as BlobPart);
      clearTimeout(timer);
      timer = setTimeout(() => stuck.abort(), STALL_MS);
    }
    const blob = new Blob(parts, { type: "audio/mpeg" });
    if (!blob.size) return null;
    unavailable = false;
    // (kept for next time; playing doesn't wait for it, and a full device is fine)
    void openCache()?.then((c) => c?.put(songUrl(id), new Response(blob, { headers: { "content-type": "audio/mpeg" } }))).catch(() => undefined);
    return blob;
  } finally {
    clearTimeout(timer);
  }
}

/** A song kept on this device. One the phone can't read any more is thrown away. */
async function kept(id: string): Promise<Blob | null> {
  try {
    const blob = await (await (await openCache())?.match(songUrl(id)))?.blob();
    if (blob?.size) return blob;
    if (blob) await forget(id);
  } catch {
    await forget(id);
  }
  return null;
}
const forget = async (id: string) => void (await (await openCache())?.delete(songUrl(id)).catch(() => false));

/** The song's file: from this device if it was heard before, otherwise downloaded (once, however often it's asked for). */
const fetching = new Map<string, Promise<Blob | null>>();
function fetchSong(id: string): Promise<Blob | null> {
  let p = fetching.get(id);
  if (!p) {
    p = kept(id)
      .then((blob) => blob ?? download(id))
      .catch(() => null)
      .finally(() => fetching.delete(id));
    fetching.set(id, p);
  }
  return p;
}

/** Another song this device already has (never the Shop's). */
async function anyKept(): Promise<Song | null> {
  try {
    const ids = ((await (await openCache())?.keys()) ?? [])
      .map((r) => new URL(r.url).pathname.split("/").pop()!)
      .filter((id) => id !== SHOP_TRACK && id !== loaded?.id && trackById(id));
    while (ids.length) {
      const [id] = ids.splice(Math.floor(Math.random() * ids.length), 1);
      const blob = await kept(id);
      if (blob) return { id, blob };
    }
  } catch {
    /* no storage here */
  }
  return null;
}

interface Song {
  id: string;
  blob: Blob;
}

async function start(id: string) {
  const my = ++job;
  starting = id;
  clearTimeout(retry);
  retry = undefined;
  const a = player();
  // in or out of the Shop, the old song goes straight away; otherwise it plays on until the new one is here
  const crossing = !!loaded && (id === SHOP_TRACK) !== (loaded.id === SHOP_TRACK);
  if (crossing) fadeTo(0);
  const asked = fetchSong(id).then((blob): Song | null => (blob ? { id, blob } : null));
  let song: Song | null | undefined;
  if (id === SHOP_TRACK) song = await asked;
  else {
    const silent = crossing || !loaded || a.paused || level === 0;
    song = await (silent ? Promise.race([asked, wait(SLOW_MS).then(() => undefined)]) : asked);
    song ??= (await anyKept()) ?? (await asked);
  }
  if (my !== job) return; // something else is wanted by now
  if (!song) {
    starting = null;
    if (loaded && loaded.id !== SHOP_TRACK && id !== SHOP_TRACK) {
      wanted = loaded.id; // nothing else to be had: this one again
      return resume();
    }
    fadeTo(0);
    a.pause();
    tryLater();
    return announce();
  }
  fadeTo(0);
  if (loaded && !a.paused) await wait(FADE_S * 1000);
  if (my !== job) return;
  starting = null;
  if (song.id !== id) upcoming = id; // it was slow: its turn comes next
  drop();
  loaded = { id: song.id, url: URL.createObjectURL(song.blob) };
  wanted = song.id;
  bag = bag.filter((x) => x !== song.id);
  a.src = loaded.url;
  a.loop = song.id === SHOP_TRACK;
  resume();
  void prepare();
}

/** Has the Shop song and the next random one ready early, so a new section doesn't start with a silent download. */
async function prepare() {
  if (saving()) return;
  await fetchSong(SHOP_TRACK);
  if (!upcoming || upcoming === loaded?.id) ({ id: upcoming, bag } = drawTrack(bag, loaded?.id ?? null));
  await fetchSong(upcoming);
}

/** Nothing could be played: again soon, then less and less often. */
function tryLater() {
  clearTimeout(retry);
  retry = setTimeout(
    () => {
      retry = undefined;
      if (allowed() && unlocked && !starting) choose(section === "shop" ? "shop" : "random");
    },
    Math.min(60_000, 1000 * 2 ** tries++),
  );
}

/** The player can't play this file: get a fresh copy, and if that's no better, something else. */
const mended = new Set<string>();
function broken() {
  if (!loaded) return;
  const { id } = loaded;
  drop();
  void forget(id).then(() => {
    if (mended.has(id)) return tryLater();
    mended.add(id);
    sync();
  });
  announce();
}

function resume() {
  if (!allowed() || !unlocked || !loaded || !el) return;
  clearTimeout(pausing);
  audioSession("ambient");
  wake();
  const mine = loaded;
  el.play().then(
    () => {
      if (mine !== loaded) return;
      tries = 0;
      // (not while the Shop's song is replacing this one, or the other way round)
      const leaving = starting && (starting === SHOP_TRACK) !== (mine.id === SHOP_TRACK);
      if (allowed() && !leaving) fadeTo(musicGain(volume));
      announce();
    },
    (e: Error) => {
      if (e.name === "NotAllowedError") needTap();
      else if (e.name === "NotSupportedError" && mine === loaded) broken();
      // (AbortError: paused or replaced meanwhile)
    },
  );
}

/** Every few seconds: is the music that should be playing really playing? */
let lastAt = -1;
let stuck = 0;
function check() {
  if (!allowed() || !unlocked || !wanted || starting || retry || !el) return void (stuck = 0);
  const ctx = audioContext();
  if (ctx && ctx.state !== "running") {
    wake(); // (if the phone insists on a tap, the next one does it)
    return announce();
  }
  if (loaded?.id !== wanted || el.paused) return sync();
  stuck = el.currentTime === lastAt ? stuck + 1 : 0;
  lastAt = el.currentTime;
  if (stuck === 2) void ctx?.suspend().then(() => ctx.resume()).catch(() => undefined);
  else if (stuck >= 4) {
    stuck = 0;
    drop();
    return sync();
  }
  if (level !== musicGain(volume)) fadeTo(musicGain(volume));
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
  if (!wanted) return;
  if (!unlocked) {
    if (!saving()) void fetchSong(wanted); // ready for the first tap
    return announce();
  }
  if (loaded?.id === wanted) {
    if (starting) {
      job++; // back before the other song arrived (out of the Shop and in again): it mustn't take over
      starting = null;
    }
    resume();
  } else if (starting !== wanted) void start(wanted);
}

function choose(what: "shop" | "random") {
  paused = false;
  if (what === "shop") wanted = SHOP_TRACK;
  // a new random song is already on its way (or waits for the first tap): that's the one, however many sections go by
  else if (!wanted || wanted === SHOP_TRACK || (unlocked && starting !== wanted)) {
    if (upcoming && upcoming !== loaded?.id) wanted = upcoming;
    else ({ id: wanted, bag } = drawTrack(bag, loaded?.id ?? wanted));
    upcoming = null;
  }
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
    starting = null;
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
    if (isOn && navigator.userActivation?.isActive) onTap(); // switched on by a tap just now: that one counts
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

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pageshow", sync);
  window.addEventListener("online", () => {
    tries = 0;
    if (retry) tryLater();
  });
  for (const g of ["click", "touchend", "keydown"]) window.addEventListener(g, onTap, { capture: true, passive: true });
}
