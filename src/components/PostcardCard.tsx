// One postcard: the picture with your pet in it, and the note on the back.
import { addDays, prettyDate } from "../../shared/dates";
import { LIGHT_NAMES, placeOf, type Light } from "../../shared/postcards";
import type { Postcard } from "../../shared/types";
import { t } from "../i18n";
import { PetIn, type PetLook } from "../sprites";
import { PET_AT, PostcardArt } from "./PostcardArt";

/** `now`: the pet as it is today, for a card that didn't save how it looked. */
export function PostcardCard({ card, now, name, small }: { card: Postcard; now: PetLook & { stage: number }; name: string; small?: boolean }) {
  const place = placeOf(card.place);
  const light: Light = card.light === "sunset" || card.light === "night" ? card.light : "day";
  const pet = card.pet ?? now;
  const [cx, bottom, width] = PET_AT[card.place] ?? [50, 5, 20];
  const title = place ? t(place.name) : card.place;
  return (
    <figure className={`postcard ${small ? "small" : ""}`}>
      <div className="pc-pic">
        <PostcardArt place={card.place} light={light} />
        <svg className="pc-art pc-pet" viewBox="0 0 96 60" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" role="img" aria-label={t("{pet} at {place}", { pet: name, place: title })}>
          <PetIn x={(cx * 96) / 100} y={60 - (bottom * 60) / 100} height={width * 0.9 + pet.stage * 0.8} {...pet} />
        </svg>
      </div>
      <figcaption>
        <b>{title}</b>
        <span className="pc-when">
          {t(LIGHT_NAMES[light])} · {prettyDate(addDays(card.week, 6))}
        </span>
        {!small && place && <span className="pc-note">{t(place.note)}</span>}
        {!small && <span className="pc-sign">{t("Love, {pet} 🐾", { pet: name })}</span>}
      </figcaption>
      {!small && (
        <svg className="pc-stamp" viewBox="0 0 14 16" shapeRendering="crispEdges" aria-hidden="true">
          <rect width="14" height="16" fill="#fff" />
          <rect x="1" y="1" width="12" height="14" fill="#ff8fc1" />
          <rect x="3" y="4" width="3" height="3" fill="#fff" />
          <rect x="8" y="4" width="3" height="3" fill="#fff" />
          <rect x="5" y="8" width="4" height="4" fill="#fff" />
        </svg>
      )}
    </figure>
  );
}
