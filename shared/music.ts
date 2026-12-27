// The soundtrack: which songs there are and which one plays where (src/music.ts plays them).
// The MP3s are other people's music, so they are NOT in git and never public: they stay in Soundtrack/ on
// the owner's PC, vite.config.ts copies them into the build, and worker/index.ts hands them only to
// logged-in players (/api/music/<id>).
//
// Adding a song: put the MP3 in Soundtrack/, add a line here, deploy.

export interface Track {
  /** in the address /api/music/<id>; a changed file needs a new id (devices keep their copy) */
  id: string;
  title: string;
  /** file name inside Soundtrack/ */
  file: string;
}

/** Plays in the Shop, only in the Shop, and nothing else plays there. */
export const SHOP_TRACK = "shop-bgm";

export const TRACKS: readonly Track[] = [
  { id: SHOP_TRACK, title: "Shop BGM", file: "122. Shop BGM.mp3" },
  { id: "rest-n-peace", title: "Rest N Peace", file: "04. Rest N Peace.mp3" },
  { id: "jungle-book", title: "Jungle Book", file: "14. Jungle Book.mp3" },
  { id: "snowy-village", title: "Snowy Village", file: "20. Snowy Village.mp3" },
  { id: "tower-of-goddess", title: "Tower of Goddess", file: "74. Tower of Goddess.mp3" },
  { id: "nautilus", title: "Nautilus", file: "85. Nautilus.mp3" },
  { id: "amorian-challenge", title: "Amorian Challenge", file: "95. Amorian Challenge.mp3" },
  { id: "cbd-field", title: "CBD Field", file: "118. CBD Field.mp3" },
  { id: "title", title: "Title", file: "123. Title.mp3" },
  { id: "remembrance", title: "Remembrance", file: "132. Remembrance.mp3" },
  { id: "time-temple", title: "Time Temple", file: "134. Time Temple.mp3" },
  { id: "queens-garden", title: "Queen's Garden", file: "141. Queen's Garden.mp3" },
  { id: "crystal-cave", title: "Crystal Cave", file: "145. Crystal Cave.mp3" },
  { id: "rien-village", title: "Rien Village", file: "147. Rien Village.mp3" },
  { id: "go-picnic", title: "Go Picnic", file: "02. Go Picnic.mp3" },
  { id: "missing-you", title: "Missing You", file: "15. Missing You.mp3" },
  { id: "blue-sky", title: "Blue Sky", file: "18. Blue Sky.mp3" },
  { id: "shinin-harbor", title: "Shinin' Harbor", file: "24. Shinin' Harbor.mp3" },
  { id: "warm-regard", title: "Warm Regard", file: "26. Warm Regard.mp3" },
  { id: "flying-in-a-blue-dream", title: "Flying in a Blue Dream", file: "36. Flying in a Blue Dream.mp3" },
  { id: "aquarium", title: "Aquarium", file: "58. Aquarium.mp3" },
  { id: "deep-sea", title: "Deep Sea", file: "65. Deep Sea.mp3" },
  { id: "ariant", title: "Ariant", file: "75. Ariant.mp3" },
  { id: "hot-desert", title: "Hot Desert", file: "80. Hot Desert.mp3" },
  { id: "feeling", title: "Feeling", file: "112. Feeling.mp3" },
  { id: "dusk-of-god", title: "Dusk of God", file: "129. Dusk of God.mp3" },
  { id: "repentance", title: "Repentance", file: "133. Repentance.mp3" },
  { id: "bamboo-gym", title: "Bamboo Gym", file: "144. Bamboo Gym.mp3" },
  { id: "kerning-square-field", title: "Kerning Square Field", file: "158. Kerning Square Field.mp3" },
];

export const trackById = (id: string) => TRACKS.find((x) => x.id === id);

/** What a section of the app asks for: the Shop song, any other song, or "keep what's playing". */
export function musicFor(page: string, playing: string | null): "shop" | "random" | "keep" {
  if (page === "shop") return playing === SHOP_TRACK ? "keep" : "shop";
  // ☰ More is only the phone's menu on the way to a section: it doesn't use up a song
  if (page === "more" && playing && playing !== SHOP_TRACK) return "keep";
  return "random";
}

/**
 * Random songs without repeats: like drawing from a shuffled bag, so every song comes up before one
 * comes back, and never the same one twice in a row. Returns the song and what is left in the bag.
 */
export function drawTrack(bag: readonly string[], last: string | null, rnd: () => number = Math.random): { id: string; bag: string[] } {
  const all = TRACKS.map((x) => x.id).filter((id) => id !== SHOP_TRACK);
  const left = bag.length ? bag : all;
  const pool = left.filter((id) => id !== last);
  const from = pool.length ? pool : all.filter((id) => id !== last);
  const id = from[Math.min(from.length - 1, Math.floor(rnd() * from.length))];
  return { id, bag: left.filter((x) => x !== id) };
}

/** The slider's 0–100 as a loudness: ears hear in ratios, so the low end needs finer steps. */
export const musicGain = (volume: number) => (Math.max(0, Math.min(100, volume)) / 100) ** 2;
