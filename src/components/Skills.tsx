// Life skills: a level for every area of life, from the XP its quests have paid.
import { AREAS } from "../../shared/skills";
import type { Skill } from "../../shared/types";
import { t, tp } from "../i18n";
import { useServer } from "../store";
import { fmt } from "../util";
import { Empty, Panel } from "./ui";

export default function SkillsTab() {
  const { data, error } = useServer<Skill[]>("skills");
  if (!data) return <Panel>{error ? <Empty emoji="📡">{error}</Empty> : <p className="muted">{t("Loading…")}</p>}</Panel>;
  const top = Math.max(0, ...data.map((s) => s.week));
  return (
    <Panel title={t("🌱 Life skills")} right={<span className="chip">{t("total level {n}", { n: data.reduce((a, s) => a + s.level, 0) })}</span>}>
      <p className="small ink2">{t("Each quest trains the life area it's set to, so you can see which side of life is growing and which could use some care. Change a quest's area with ✎.")}</p>
      <div className="skills">
        {AREAS.map((a) => {
          const s = data.find((x) => x.area === a.id);
          if (!s) return null;
          return (
            <div key={a.id} className="skill panel tight">
              <span className="sk-emoji" style={{ background: a.color }}>
                {a.emoji}
              </span>
              <div className="grow">
                <div className="row between">
                  <b>{t(a.skill)}</b>
                  <span className="lv-badge">LV {s.level}</span>
                </div>
                <div className="bar seg" role="progressbar" aria-valuenow={s.into} aria-valuemin={0} aria-valuemax={s.needed} aria-label={t(a.skill)}>
                  <i style={{ width: `${(100 * s.into) / s.needed}%`, background: a.color }} />
                </div>
                <div className="row between tiny ink2">
                  <span>
                    {s.week > 0 ? t("+{n} XP this week", { n: fmt(s.week) }) : s.quests > 0 ? t("quiet this week") : t("no quests yet")}
                    {s.week > 0 && s.week === top && " 🔥"}
                  </span>
                  <span className="num">
                    {fmt(s.into)}/{fmt(s.needed)}
                  </span>
                </div>
                {s.quests > 0 && <div className="tiny muted">{tp(s.quests, "{n} quest so far", "{n} quests so far")}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
