// Postcards: after a good week the pet spends Sunday somewhere in Singapore and sends a card.
// 18 places, each drawn three ways (day, sunset, night), so there's a new card for a year of good weeks.
import { N } from "./i18n";

export const PLACES: { id: string; name: string; note: string }[] = [
  { id: "ubin", name: N("Pulau Ubin"), note: N("Rented a bicycle. A wild boar overtook me.") },
  { id: "eastcoast", name: N("East Coast Park"), note: N("Counted ships until I fell asleep on the sand.") },
  { id: "hawpar", name: N("Haw Par Villa"), note: N("The statues stared at me. I stared back.") },
  { id: "botanic", name: N("Botanic Gardens"), note: N("Said hello to a swan. It was busy.") },
  { id: "merlion", name: N("Merlion Park"), note: N("Everyone wanted a photo. With the other one.") },
  { id: "barrage", name: N("Marina Barrage"), note: N("Flew a kite. The kite nearly flew me.") },
  { id: "chinatown", name: N("Chinatown"), note: N("So many lanterns. I tried to count them twice.") },
  { id: "littleindia", name: N("Little India"), note: N("This house has more colours than my whole wardrobe.") },
  { id: "kampongglam", name: N("Kampong Glam"), note: N("The golden dome is even shinier up close.") },
  { id: "jewel", name: N("Jewel Changi"), note: N("A waterfall. Indoors! I stood here for an hour.") },
  { id: "zoo", name: N("Singapore Zoo"), note: N("An orangutan waved. We're friends now.") },
  { id: "sentosa", name: N("Sentosa"), note: N("Took the cable car and kept my eyes open. Mostly.") },
  { id: "macritchie", name: N("MacRitchie TreeTop Walk"), note: N("Very high. Very wobbly. Very proud.") },
  { id: "tiongbahru", name: N("Tiong Bahru"), note: N("Kaya toast first, then a very long nap.") },
  { id: "joochiat", name: N("Joo Chiat"), note: N("Picked out our next front door. It's pink.") },
  { id: "laupasat", name: N("Lau Pa Sat"), note: N("Ten sticks of satay. I'm not sorry.") },
  { id: "kusu", name: N("Kusu Island"), note: N("Raced a tortoise. It was close.") },
  { id: "flyer", name: N("Singapore Flyer"), note: N("I could see our Camp from the top!") },
];

export const LIGHTS = ["day", "sunset", "night"] as const;
export type Light = (typeof LIGHTS)[number];

export const placeOf = (id: string) => PLACES.find((p) => p.id === id);
export const LIGHT_NAMES: Record<Light, string> = { day: N("by day"), sunset: N("at sunset"), night: N("at night") };

/**
 * The next card: a place not seen yet in this light. Every place comes by day first, then at sunset,
 * then at night, then round again. `roll` is a random number from 0 to 1.
 */
export function nextPostcard(have: { place: string; light: string }[], roll: number): { place: string; light: Light } {
  const count = (place: string, light: string) => have.filter((h) => h.place === place && h.light === light).length;
  for (let round = 0; ; round++)
    for (const light of LIGHTS) {
      const left = PLACES.filter((p) => count(p.id, light) <= round);
      if (left.length) return { place: left[Math.min(left.length - 1, Math.floor(roll * left.length))].id, light };
    }
}
