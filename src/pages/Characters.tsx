// "Choose your save": your characters, plus the create-a-character wizard.
import { useEffect, useState } from "react";
import { EYES, SPECIES } from "../../shared/levels";
import { PET_COLORS } from "../../shared/petgrid";
import { api } from "../api";
import { useAccount, type CharacterInfo } from "../account";
import { useFx } from "../fx";
import { EvolutionLine, Pet } from "../sprites";
import { Empty, Field, Modal } from "../components/ui";
import { st, t, tx } from "../i18n";

export function play(id: string) {
  void api(`characters/${id}/select`, { body: {} }).finally(() => {
    location.hash = "#/";
    location.reload();
  });
}

export default function Characters() {
  const { account, refresh } = useAccount();
  const fx = useFx();
  const [creating, setCreating] = useState(false);
  const [del, setDel] = useState<CharacterInfo | null>(null);
  const [importing, setImporting] = useState(false);
  const full = account.characters.length >= account.user.max_characters;
  useEffect(() => void refresh(), [refresh]); // levels/looks may have changed while playing
  return (
    <>
      <div className="page-head">
        <h1>{t("🎮 Choose your save")}</h1>
        <span className="small ink2">{t("{n}/{max} characters", { n: account.characters.length, max: account.user.max_characters })}</span>
      </div>
      {account.legacy && (
        <div className="alert gold">
          <span className="big">📦</span>
          <div className="grow">
            <b>{t("Your v1 save is waiting.")}</b>
            <div className="small">{t("Bring everything you logged in v1 into a character (one time).")}</div>
          </div>
          <button
            className="btn sm primary"
            disabled={importing}
            onClick={async () => {
              setImporting(true);
              try {
                const r = await api<{ id: string }>("legacy/import", { body: {} });
                fx.toast(t("v1 save imported!"), "📦");
                play(r.id);
              } catch (e) {
                fx.error((e as Error).message);
                setImporting(false);
              }
            }}
          >
            {t(importing ? "Importing…" : "Import")}
          </button>
        </div>
      )}
      <div className="cards" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
        {account.characters.map((ch) => {
          const s = ch.summary;
          const last = account.user.last_character === ch.id;
          return (
            <div key={ch.id} className={`panel char-card ${last ? "tinted" : ""}`} style={{ margin: 4 }}>
              <div className="char-pet">
                {s ? (
                  <Pet stage={s.stage} mood={s.fainted ? "fainted" : "happy"} color={s.color} species={s.species} eyes={s.eyes} hat={s.hat} face={s.face} wear={s.wear} scale={4} maxW={130} maxH={96} className="pet-sprite" />
                ) : (
                  <span style={{ fontSize: 40 }}>❔</span>
                )}
              </div>
              <div className="px-font" style={{ fontSize: 12 }}>
                {s?.name ?? ch.name}
              </div>
              {s && (
                <div className="small ink2">
                  {s.pet_name} · Lv {s.level} {t(s.title)}
                </div>
              )}
              {s && (
                <div className="row wrap" style={{ justifyContent: "center" }}>
                  <span className="chip ap">🪙 {s.ap}</span>
                  <span className="chip warn">🔥 {s.streak}</span>
                  <span className="chip hp">❤️ {s.hp}</span>
                </div>
              )}
              <div className="row" style={{ justifyContent: "center" }}>
                <button className="btn primary" onClick={() => play(ch.id)}>
                  {t("▶ Play")}
                </button>
                <button className="btn xs" onClick={() => setDel(ch)} aria-label={t("Delete {name}", { name: ch.name })}>
                  🗑
                </button>
              </div>
              {last && <span className="tiny muted">{t("last played")}</span>}
            </div>
          );
        })}
        {!full && (
          <button className="panel char-card new" onClick={() => setCreating(true)} style={{ margin: 4 }}>
            <Pet stage={0} mood="content" scale={4} className="pet-sprite" />
            <span className="px-font" style={{ fontSize: 11 }}>
              {t("New character")}
            </span>
            <span className="small muted">{t("Hatch a new adventure")}</span>
          </button>
        )}
      </div>
      {!account.characters.length && !account.legacy && <Empty emoji="✨">{t("Create your first character to start playing.")}</Empty>}
      {creating && (
        <CreateWizard
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            play(id);
          }}
        />
      )}
      {del && (
        <DeleteCharacter
          ch={del}
          onClose={() => setDel(null)}
          onDone={() => {
            setDel(null);
            void refresh();
          }}
        />
      )}
    </>
  );
}

type Step = 0 | 1 | 2;

function CreateWizard({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const { account } = useAccount();
  const fx = useFx();
  const [step, setStep] = useState<Step>(0);
  const [name, setName] = useState(account.characters.length ? "" : account.user.display_name);
  const [pet, setPet] = useState("Mochi");
  const [species, setSpecies] = useState<string>(SPECIES[0].id);
  const [color, setColor] = useState<string>(SPECIES[0].color);
  const [eyes, setEyes] = useState("dot");
  const [tpl, setTpl] = useState<string>(account.templates[0]?.id ?? "starter");
  const [busy, setBusy] = useState(false);
  const look = { species, color, eyes };
  const create = async () => {
    setBusy(true);
    try {
      const copy = tpl.startsWith("copy:") ? tpl.slice(5) : null;
      const r = await api<{ id: string }>("characters", {
        body: { name, pet_name: pet, looks: look, template: copy ? undefined : tpl, copy_from: copy ?? undefined },
      });
      onCreated(r.id);
    } catch (e) {
      fx.error((e as Error).message);
      setBusy(false);
    }
  };
  const options = [
    // template names and descriptions are starter text from the server
    ...account.templates.map((tm) => ({ id: tm.id, name: st(tm.name), description: st(tm.description) })),
    ...account.characters.map((c) => ({
      id: `copy:${c.id}`,
      name: t("Copy {name}'s setup", { name: c.summary?.name ?? c.name }),
      description: t("Same quests, trackers, shop and vouchers. Fresh progress."),
    })),
  ];
  return (
    <Modal
      title={[t("🥚 Who's playing?"), t("🎨 Design your pet"), t("📜 Choose your starting quests")][step]}
      onClose={onClose}
      wide
      actions={
        <>
          {step > 0 && (
            <button className="btn" onClick={() => setStep((step - 1) as Step)}>
              {t("◀ Back")}
            </button>
          )}
          {step < 2 ? (
            <button className="btn primary" disabled={!name.trim() || !pet.trim()} onClick={() => setStep((step + 1) as Step)}>
              {t("Next ▶")}
            </button>
          ) : (
            <button className="btn good" disabled={busy} onClick={create}>
              {t(busy ? "Hatching…" : "🐣 Hatch!")}
            </button>
          )}
        </>
      }
    >
      <div className="center" style={{ marginBottom: 8, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Pet stage={2} mood="happy" {...look} scale={5} maxH={110} className="pet-sprite" />
        <div className="tiny muted">{t("(It starts as an egg and evolves into new forms as you level up.)")}</div>
      </div>
      {step === 0 && (
        <>
          <Field label={t("Character name")} help={t("Your hero's name (often just your own name)")}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus />
          </Field>
          <Field label={t("Pet name")}>
            <input className="input" value={pet} onChange={(e) => setPet(e.target.value)} maxLength={40} />
          </Field>
        </>
      )}
      {step === 1 && (
        <>
          <div className="panel-title">
            <h2>{t("Species")}</h2>
          </div>
          <div className="row wrap">
            {SPECIES.map((sp) => (
              <button
                key={sp.id}
                className={`panel tight trophy ${species === sp.id ? "tinted selected" : ""}`}
                onClick={() => {
                  setSpecies(sp.id);
                  setColor(sp.color);
                }}
                style={{ margin: 4 }}
              >
                <Pet stage={2} mood="content" {...look} species={sp.id} color={species === sp.id ? color : sp.color} scale={3} maxW={70} />
                <span className="small">{t(sp.name)}</span>
              </button>
            ))}
          </div>
          <EvolutionLine species={species} stage={0} look={look} />
          <div className="panel-title" style={{ marginTop: 8 }}>
            <h2>{t("Colour")}</h2>
          </div>
          <div className="row wrap">
            {Object.entries(PET_COLORS).map(([k, c]) => (
              <button key={k} className={`swatch-btn ${color === k ? "on" : ""}`} style={{ background: c.b }} onClick={() => setColor(k)} aria-label={t(c.name)} title={t(c.name)} />
            ))}
            <label className="row small" style={{ marginLeft: 6 }}>
              {t("custom")}
              <input type="color" value={/^#/.test(color) ? color : "#7ec8a0"} onChange={(e) => setColor(e.target.value)} style={{ width: 44, height: 34, border: 0, background: "none" }} />
            </label>
          </div>
          <div className="panel-title" style={{ marginTop: 8 }}>
            <h2>{t("Eyes")}</h2>
          </div>
          <div className="row wrap">
            {EYES.map((e) => (
              <button key={e.id} className={`btn sm ${eyes === e.id ? "pressed gold" : ""}`} onClick={() => setEyes(e.id)}>
                {t(e.name)}
              </button>
            ))}
          </div>
        </>
      )}
      {step === 2 && (
        <div className="col">
          {options.map((o) => (
            <label key={o.id} className={`panel tight tpl ${tpl === o.id ? "tinted" : ""}`} style={{ margin: 3, cursor: "pointer" }}>
              <div className="row">
                <input type="radio" name="tpl" checked={tpl === o.id} onChange={() => setTpl(o.id)} />
                <div className="grow">
                  <b>{o.name}</b>
                  <div className="small ink2">{o.description}</div>
                </div>
              </div>
            </label>
          ))}
          <p className="tiny muted">{t("You can edit, add or delete every quest, tracker, reward and voucher later.")}</p>
        </div>
      )}
    </Modal>
  );
}

function DeleteCharacter({ ch, onClose, onDone }: { ch: CharacterInfo; onClose: () => void; onDone: () => void }) {
  const fx = useFx();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const name = ch.name;
  return (
    <Modal
      title={t("🗑 Delete character")}
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            className="btn danger"
            disabled={busy || typed.trim().toLowerCase() !== name.toLowerCase()}
            onClick={async () => {
              setBusy(true);
              try {
                await api(`characters/${ch.id}`, { method: "DELETE", body: { confirm: typed } });
                fx.toast(t("{name} was deleted", { name }), "🗑");
                onDone();
              } catch (e) {
                fx.error((e as Error).message);
                setBusy(false);
              }
            }}
          >
            {t("Delete forever")}
          </button>
        </>
      }
    >
      <p>
        {tx(
          "This permanently deletes {name}, including all progress, history, pictures and save points. Download a backup first (in that character's Settings) if you might want it back.",
          { name: <b>{name}</b> },
        )}
      </p>
      <Field label={t("Type {name} to confirm", { name })}>
        <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </Field>
    </Modal>
  );
}
