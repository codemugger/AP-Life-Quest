// The postcard album, and how this week is going.
import { useState } from "react";
import { addDays, weekdayShort } from "../../shared/dates";
import { LIGHTS, PLACES } from "../../shared/postcards";
import type { Postcard, PostcardAlbum } from "../../shared/types";
import { t } from "../i18n";
import { lookOf } from "../sprites";
import { useGame, useServer } from "../store";
import { gradeName, TilePic } from "./Garden";
import { PostcardCard } from "./PostcardCard";
import { Empty, Modal, Panel } from "./ui";

export default function PostcardsTab() {
  const { state } = useGame();
  const { data, error } = useServer<PostcardAlbum>("postcards");
  const [open, setOpen] = useState<Postcard | null>(null);
  const name = state.settings.pet_name;
  if (!data) return <Panel>{error ? <Empty emoji="📡">{error}</Empty> : <p className="muted">{t("Loading…")}</p>}</Panel>;
  const now = { ...lookOf(state.settings), stage: state.player.stage };
  const seen = new Set(data.cards.map((c) => `${c.place}-${c.light}`)).size;
  // days that can still turn out well: every one that hasn't closed and isn't good yet
  const left = data.grades.filter((g, i) => addDays(data.week, i) > state.closed && (g ?? 0) < 2).length;
  return (
    <>
      <Panel title={t("📮 This week")} right={<span className={`chip ${data.earned ? "good" : ""}`}>{t("{n} of {need} good days", { n: data.good, need: data.need })}</span>}>
        <div className="pc-week">
          {data.grades.map((g, i) => (
            <span key={i}>
              <TilePic grade={g} />
              <span className="tiny muted">{weekdayShort(i)}</span>
              <span className="sr-only">{g === null ? t("not yet") : gradeName(g)}</span>
            </span>
          ))}
        </div>
        <p className="small ink2">
          {data.earned
            ? t("{pet} is packing for Sunday! The postcard arrives when Sunday closes.", { pet: name })
            : data.good + left >= data.need
              ? t("Do half or more of your dailies on {need} days of the week, and {pet} spends Sunday out in Singapore and sends you a postcard.", { need: data.need, pet: name })
              : t("No trip this Sunday, but every Monday starts a new week.")}
        </p>
      </Panel>
      <Panel title={t("📖 Album")} right={<span className="chip">{t("{n} of {total} cards", { n: seen, total: PLACES.length * LIGHTS.length })}</span>}>
        {data.cards.length ? (
          <div className="pc-album">
            {data.cards.map((c) => (
              <button key={c.week} onClick={() => setOpen(c)}>
                <PostcardCard card={c} now={now} name={name} small />
              </button>
            ))}
          </div>
        ) : (
          <Empty emoji="📮">{t("No postcards yet. The first one comes after a good week!")}</Empty>
        )}
      </Panel>
      {open && (
        <Modal title={t("📮 Postcard")} onClose={() => setOpen(null)}>
          <PostcardCard card={open} now={now} name={name} />
        </Modal>
      )}
    </>
  );
}
