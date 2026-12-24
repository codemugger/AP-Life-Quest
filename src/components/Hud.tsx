// Sticky top HUD, the big pet scene on the Camp page, and the wardrobe.
import { useEffect, useState, type ReactElement } from "react";
import { prettyDate } from "../../shared/dates";
import { FESTIVALS, festivalOn } from "../../shared/festive";
import { EXTRAS, homeFor, HOMES, reached } from "../../shared/homes";
import { COSMETICS, EYES, festiveItems, formName, isFestive, isUnlocked, SPECIES, STAGES, type Slot } from "../../shared/levels";
import { isWide, PET_COLORS } from "../../shared/petgrid";
import { useCampView } from "../camp";
import { petBus, useFx } from "../fx";
import { joinList, t } from "../i18n";
import { useGame } from "../store";
import { Coin, EvolutionLine, Heart, lookOf, Pet, Star } from "../sprites";
import { fmtAP, petLine, petMood } from "../util";
import { Bar, Modal, Tabs } from "./ui";
import { ExtraPic } from "./CampExtras";
import { HomePic } from "./HomeArt";
import { HighwayButton } from "./Highway";
import { Big3Chip } from "./Big3";
import { PetChat } from "./PetChat";
import { SeasonDeco } from "./SeasonDeco";
import { alwaysNight, SceneArt } from "./SceneArt";

function usePetAnim() {
  const [anim, setAnim] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      const kind = (e as CustomEvent).detail as string;
      setAnim("");
      requestAnimationFrame(() => setAnim(kind));
      clearTimeout(timer);
      timer = setTimeout(() => setAnim(""), 600);
    };
    petBus.addEventListener("anim", on);
    return () => {
      petBus.removeEventListener("anim", on);
      clearTimeout(timer);
    };
  }, []);
  return anim;
}

export function Hud() {
  const { state } = useGame();
  const p = state.player;
  const mood = petMood(state);
  const anim = usePetAnim();
  return (
    <header className="hud">
      <div className="hud-inner">
        <div className="pet-mini" onClick={() => (location.hash = "#/")} style={{ cursor: "pointer" }}>
          <Pet stage={p.stage} mood={mood} {...lookOf(state.settings)} wear={isWide(state.settings.wear) ? null : state.settings.wear} scale={2} className={`pet-sprite ${anim} ${mood === "fainted" ? "fainted" : ""}`} />
        </div>
        <div className="hud-bars">
          <Heart scale={2} />
          <div>
            <Bar value={p.hp} max={p.max_hp} kind="hp" label="HP" />
          </div>
          <Star scale={2} />
          <div>
            <Bar value={p.into} max={p.needed} label="XP" />
          </div>
        </div>
        <div className="hud-stats">
          <span className="lv-badge">LV {p.level}</span>
          <span className={`coin-count ${p.ap < 0 ? "neg" : ""}`}>
            <Coin scale={2} /> {fmtAP(p.ap)}
          </span>
          <Big3Chip />
        </div>
        <HighwayButton />
      </div>
    </header>
  );
}

export function PetStage() {
  const { state } = useGame();
  const p = state.player;
  const s = state.settings;
  const mood = petMood(state);
  const anim = usePetAnim();
  const scene = s.scene || "meadow";
  const view = useCampView();
  const { look } = view;
  const night = view.phase === "night" || alwaysNight(scene);
  const [wardrobe, setWardrobe] = useState(false);
  const [chat, setChat] = useState(false);
  const [hearts, setHearts] = useState<number[]>([]);
  const asleep = mood === "sleep";
  // at night it naps by the campfire; otherwise it potters about now and then
  const byFire = asleep && scene === "meadow";
  const alive = !asleep && mood !== "fainted";
  const pat = () => {
    petBus.dispatchEvent(new CustomEvent("anim", { detail: "jump" }));
    const id = Date.now();
    setHearts((h) => [...h.slice(-3), id]);
    setTimeout(() => setHearts((h) => h.filter((x) => x !== id)), 1000);
  };
  return (
    <>
      <div className={`stage scene-${scene} look-${look} ${night ? "night" : ""} ${alive ? "alive" : ""}`}>
        <SceneArt scene={scene} {...view} />
        <SeasonDeco look={look} night={night} />
        <div className="speech">{petLine(state)}</div>
        <div className={`shadow ${byFire ? "by-fire" : ""}`} />
        <button className="pet-wrap" onClick={pat} aria-label={t("Pat {name}", { name: s.pet_name })} style={{ background: "none", border: 0, padding: 0 }}>
          <span className={`pet-walk ${byFire ? "by-fire" : ""}`}>
            <Pet stage={p.stage} mood={mood} {...lookOf(s)} scale={6} maxH={140} className={`pet-sprite ${anim} ${asleep ? "sleeping" : ""} ${mood === "fainted" ? "fainted" : ""}`} />
          </span>
        </button>
        {hearts.map((id) => (
          <span key={id} className="pet-heart" aria-hidden="true">
            💗
          </span>
        ))}
        {asleep && (
          <span className="zzz" style={{ left: byFire ? "calc(50% + 46px)" : "calc(50% + 34px)", bottom: "calc(var(--stage-h) * 0.09 + 104px)" }}>
            z
          </span>
        )}
        <span className="form-tag" title={t("Your pet's form")}>
          {t(formName(s.pet_species, p.stage))}
        </span>
        <div className="stage-btns">
          <button className="btn xs chat-btn" onClick={() => setChat(!chat)} aria-expanded={chat} aria-controls="pet-chat">
            {t("💬 Chat")}
          </button>
          <button className="btn xs wardrobe-btn" onClick={() => setWardrobe(true)}>
            {t("🎀 Wardrobe")}
          </button>
        </div>
      </div>
      {chat && <PetChat onClose={() => setChat(false)} />}
      {wardrobe && <Wardrobe onClose={() => setWardrobe(false)} />}
    </>
  );
}

type WTab = "pet" | "colour" | "home" | Slot;

function Wardrobe({ onClose }: { onClose: () => void }) {
  const { state, act, busy } = useGame();
  const fx = useFx();
  const view = useCampView();
  const s = state.settings;
  const p = state.player;
  const [tab, setTab] = useState<WTab>("pet");
  const look = lookOf(s);
  // previews show the form you have now (an egg previews as a baby)
  const stage = Math.max(1, p.stage);
  const next = STAGES[p.stage + 1];
  const set = (patch: Record<string, unknown>) => act("settings", patch, "PUT").catch(() => {});
  const [custom, setCustom] = useState(/^#/.test(s.pet_color) ? s.pet_color : "#7ec8a0");
  const tile = (key: string, selected: boolean, onClick: () => void, preview: ReactElement, label: string, locked?: string) => (
    <button
      key={key}
      className={`panel tight trophy ${selected ? "tinted selected" : ""} ${locked ? "locked" : ""}`}
      disabled={!!locked || busy}
      onClick={onClick}
      title={locked}
      style={{ margin: 4 }}
    >
      {preview}
      <span className="small">{label}</span>
      {locked && <span className="tiny muted">🔒 {locked}</span>}
    </button>
  );
  const lockText = (id: string) => {
    if (isUnlocked(id, s.hats, p.level, festivalOn(state.today)?.id)) return undefined;
    const c = COSMETICS.find((x) => x.id === id)!;
    if (isFestive(c)) return t("only {when}", { when: t(FESTIVALS.find((f) => f.id === c.unlock)!.when) });
    return c.unlock === "chest" ? t("chest drop") : t("level {n}", { n: c.unlock });
  };
  const fest = state.festive;
  const festName = fest && FESTIVALS.find((f) => f.id === fest.id)!;
  return (
    <Modal title={t("🎀 Wardrobe")} onClose={onClose} wide>
      <div className="center" style={{ marginBottom: 6 }}>
        <div className={`stage mini scene-${s.scene || "meadow"}`}>
          <SceneArt scene={s.scene || "meadow"} {...view} />
          <div className="pet-wrap">
            <Pet stage={p.stage} mood="happy" {...look} scale={5} maxH={108} className="pet-sprite" />
          </div>
        </div>
        <div className="wardrobe-form">
          <b>{t(formName(s.pet_species, p.stage))}</b>{" "}
          <span className="small ink2">{next ? t("· evolves at Lv {n}", { n: next.level }) : t("· final form")}</span>
        </div>
      </div>
      <Tabs<WTab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "pet", label: t("Pet") },
          { id: "colour", label: t("Colour") },
          { id: "hat", label: t("Hats") },
          { id: "face", label: t("Face") },
          { id: "wear", label: t("Outfits") },
          { id: "home", label: t("Home") },
          { id: "scene", label: t("Scene") },
        ]}
      />
      {tab === "pet" && <EvolutionLine species={s.pet_species} stage={p.stage} look={look} />}
      {tab === "pet" && p.stage > 0 && (
        <div className="row" style={{ justifyContent: "center", marginBottom: 6 }}>
          <button className="btn sm" onClick={() => fx.evolve({ from: p.stage - 1, to: p.stage, look, pet: s.pet_name })}>
            {t("✨ Watch the evolution again")}
          </button>
        </div>
      )}
      {fest && festName && (tab === "hat" || tab === "wear") && (
        <div className="alert gold small">
          {fest.kept
            ? t("{emoji} {festival}: these are yours to keep. Wear them any time of the year!", { emoji: festName.emoji, festival: t(festName.name) })
            : t("{emoji} {festival}: finish {need} quests this week to keep the {items}. {done} of {need} so far, until {date}.", {
                emoji: festName.emoji,
                festival: t(festName.name),
                need: fest.need,
                done: Math.min(fest.done, fest.need),
                date: prettyDate(fest.to),
                items: joinList(festiveItems(fest.id).map((c) => t(c.name))),
              })}
        </div>
      )}
      <div className="cards" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 4 }}>
        {tab === "pet" &&
          SPECIES.map((sp) =>
            tile(
              sp.id,
              s.pet_species === sp.id,
              // each animal comes in its natural colour (the Colour tab can still change it)
              () => set({ pet_species: sp.id, pet_color: sp.color }),
              <Pet stage={stage} mood="content" {...look} species={sp.id} color={sp.color} hat={null} wear={null} scale={3} maxW={76} />,
              t(sp.name),
            ),
          )}
        {tab === "pet" &&
          EYES.map((e) =>
            tile(`eyes-${e.id}`, s.pet_eyes === e.id, () => set({ pet_eyes: e.id }), <Pet stage={stage} mood="content" {...look} eyes={e.id} hat={null} face={null} wear={null} scale={3} maxW={76} />, t("{name} eyes", { name: t(e.name) })),
          )}
        {tab === "colour" &&
          Object.entries(PET_COLORS).map(([k, c]) =>
            tile(k, s.pet_color === k, () => set({ pet_color: k }), <Pet stage={stage} mood="content" {...look} color={k} scale={3} maxW={76} />, t(c.name)),
          )}
        {(tab === "hat" || tab === "face" || tab === "wear") &&
          tile("none", !s[tab], () => set({ [tab]: null }), <Pet stage={stage} mood="content" {...look} {...{ [tab]: null }} scale={3} maxW={76} />, tab === "hat" ? t("No hat") : tab === "wear" ? t("No outfit") : t("Nothing"))}
        {(tab === "hat" || tab === "face" || tab === "wear" || tab === "scene") &&
          COSMETICS.filter((c) => c.slot === tab).map((c) =>
            tile(
              c.id,
              (tab === "scene" ? s.scene || "meadow" : s[tab]) === c.id,
              () => set({ [tab]: c.id }),
              tab === "scene" ? (
                <div className={`stage swatch scene-${c.id}`}>
                  <SceneArt scene={c.id} look={view.look} name={s.pet_name} home={view.home} />
                </div>
              ) : (
                <Pet stage={stage} mood="content" {...look} {...{ [tab]: c.id }} scale={isWide(tab === "wear" ? c.id : s.wear) ? 2 : 3} maxW={76} />
              ),
              t(c.name),
              lockText(c.id),
            ),
          )}
      </div>
      {tab === "home" && (
        <>
          <div className="cards home-cards">
            {HOMES.map((h) =>
              tile(
                h.id,
                view.home === h.id,
                // the newest one is the "always the newest" choice, so the next home moves in by itself
                () => set({ home: h.id === homeFor("", s.hats, p.level) ? "" : h.id }),
                <HomePic home={h.id} className="home-pic" />,
                t(h.name),
                reached(h, s.hats, p.level) ? undefined : t("level {n}", { n: h.level }),
              ),
            )}
          </div>
          <p className="tiny muted">{t("Your newest home moves in by itself. Pick an older one to stay there instead.")}</p>
          <h3 className="sub-head">{t("Camp extras")}</h3>
          <div className="cards home-cards">
            {EXTRAS.map((e) => {
              const on = !s.extras_off?.includes(e.id);
              const locked = reached(e, s.hats, p.level) ? undefined : t("level {n}", { n: e.level });
              return tile(
                e.id,
                on && !locked,
                () => set({ extras_off: on ? [...(s.extras_off ?? []), e.id] : s.extras_off.filter((x) => x !== e.id) }),
                <ExtraPic id={e.id} className="home-pic" />,
                t(e.name),
                locked,
              );
            })}
          </div>
          <p className="tiny muted">{t("Tap an extra to hide it or bring it back. The boat, the Merlion and the signpost live in Meadow Camp; the rest also visit the beach and the park.")}</p>
        </>
      )}
      {tab === "colour" && (
        <div className="row wrap" style={{ marginTop: 10 }}>
          <label className="row small">
            {t("Any colour:")}
            <input type="color" value={custom} onChange={(e) => setCustom(e.target.value)} style={{ width: 54, height: 36, border: 0, background: "none" }} />
          </label>
          <button className="btn sm" disabled={busy} onClick={() => set({ pet_color: custom })}>
            {t("Use this colour")}
          </button>
        </div>
      )}
      <p className="tiny muted" style={{ marginTop: 10 }}>
        {t(
          "Animals, eyes and colours are free, and you can switch any time: your pet takes the new animal's form for your level. It evolves at levels {levels}. Hats, faces, outfits, homes and scenes unlock as you level up. Some only drop from chests, and festive ones only come out in season.",
          { levels: joinList(STAGES.slice(1).map((x) => String(x.level))) },
        )}
      </p>
    </Modal>
  );
}
