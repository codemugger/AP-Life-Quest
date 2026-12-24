// A small picture of anything a level can bring (shared/trail.ts), for the trail and the level-up window.
import { isWide } from "../../shared/petgrid";
import type { Reward } from "../../shared/trail";
import { COSMETICS } from "../../shared/levels";
import { Pet, type PetLook } from "../sprites";
import { ExtraPic } from "./CampExtras";
import { HomePic } from "./HomeArt";
import { SceneArt } from "./SceneArt";

/** `stage` is the form the pet has now; a form it hasn't reached yet stays a silhouette. */
export function RewardPic({ r, look, stage }: { r: Reward; look: PetLook; stage: number }) {
  const inside = () => {
    switch (r.kind) {
      case "home":
        return <HomePic home={r.id} />;
      case "extra":
        return <ExtraPic id={r.id} />;
      case "scene":
        return (
          <div className={`stage swatch scene-${r.id}`}>
            <SceneArt scene={r.id} />
          </div>
        );
      case "evolve":
        return <Pet stage={Number(r.id)} mood="happy" {...look} hat={null} face={null} wear={null} silhouette={Number(r.id) > stage} scale={2} maxW={40} maxH={40} />;
      case "wear": {
        const slot = COSMETICS.find((c) => c.id === r.id)?.slot ?? "hat";
        const wide = isWide(slot === "wear" ? r.id : null);
        return <Pet stage={Math.max(1, stage)} mood="content" {...look} hat={null} face={null} wear={null} {...{ [slot]: r.id }} scale={wide ? 1 : 2} maxW={wide ? 28 : 34} maxH={34} />;
      }
      default:
        return <span className="rp-title">🏅</span>;
    }
  };
  return (
    <span className={`reward-pic rp-${r.kind}`} aria-hidden="true">
      {inside()}
    </span>
  );
}
