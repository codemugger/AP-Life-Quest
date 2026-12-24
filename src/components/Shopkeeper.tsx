// Pengu behind the counter of the Shop: says hello, points out something you can afford, and cheers when
// you buy. The awning wears the seasonal look's colours, and festivals dress up the stall.
import { useEffect, useState } from "react";
import { festivalOn, type FestivalId } from "../../shared/festive";
import { unitPrice } from "../../shared/pricing";
import { resolveTheme, type ThemeId } from "../../shared/themes";
import type { GameState, ShopItem } from "../../shared/types";
import { t } from "../i18n";
import { sfx } from "../sound";
import { Pet } from "../sprites";
import { useGame } from "../store";
import { fmt, localHour } from "../util";
import { INK as K, rects, type Px } from "./px";

const shift = (list: Px[], dx: number): Px[] => list.map(([x, y, w, h, c]) => [x + dx, y, w, h, c]);

/** Two shelves of goods, 46 units wide: a kopi, a gift, cake, a ticket and books, or a plant, a cup and a fish. */
const GOODS_A: Px[] = [
  [0, 34, 46, 2, "#8a5a3c"], [0, 54, 46, 2, "#8a5a3c"],
  [4, 26, 8, 8, K], [5, 27, 6, 6, "#fff"], [5, 29, 6, 3, "#8a5a3c"], [12, 28, 2, 3, K], [18, 25, 8, 9, K], [19, 26, 6, 7, "#ff5d7a"], [21, 26, 2, 7, "#ffd84d"], [19, 28, 6, 1, "#ffd84d"], [31, 28, 9, 6, K], [32, 29, 7, 4, "#fff1d6"], [32, 29, 7, 1, "#ff8fc1"], [35, 26, 1, 2, "#ff5d6c"],
  [4, 46, 12, 8, K], [5, 47, 10, 6, "#ffd84d"], [7, 49, 6, 1, "#d98a00"], [7, 51, 4, 1, "#d98a00"], [22, 44, 4, 10, "#7c5cff"], [26, 45, 4, 9, "#4fd1a5"], [30, 43, 4, 11, "#ff8fc1"], [34, 46, 4, 8, "#5ab8ff"],
];
const GOODS_B: Px[] = [
  [0, 34, 46, 2, "#8a5a3c"], [0, 54, 46, 2, "#8a5a3c"],
  [4, 24, 7, 10, K], [5, 25, 5, 8, "#c9f5e4"], [5, 28, 5, 5, "#d39a60"], [7, 21, 1, 4, "#ff5d7a"], [17, 28, 9, 6, "#c8553d"], [18, 23, 3, 5, "#4fae5a"], [21, 21, 3, 7, "#7ad37a"], [31, 26, 9, 8, K], [32, 27, 7, 6, "#5ab8ff"], [34, 29, 3, 2, "#fff"],
  [4, 45, 10, 9, K], [5, 46, 8, 7, "#e1d9ff"], [8, 48, 2, 3, "#7c5cff"], [19, 47, 12, 7, K], [20, 48, 10, 5, "#ff9f43"], [22, 49, 2, 2, "#fff"], [27, 49, 2, 2, "#fff"], [36, 44, 5, 10, "#2aa88e"], [37, 46, 3, 3, "#fff"],
];

/** Something seasonal on the counter (it stands on y = 0). */
const ON_COUNTER: Partial<Record<ThemeId | FestivalId, Px[]>> = {
  // a vase of blossom, ais kacang, a paper lantern, a mug of something hot
  spring: [[146, -9, 6, 9, K], [147, -8, 4, 7, "#5ab8ff"], [148, -17, 1, 8, "#6d4630"], [145, -19, 3, 3, "#f6a3d2"], [149, -21, 3, 3, "#ff8fc1"], [151, -16, 3, 3, "#f6a3d2"]],
  summer: [[143, -5, 14, 2, K], [144, -5, 12, 1, "#fff"], [147, -3, 6, 3, "#c9d3e2"], [145, -9, 10, 4, "#fff"], [146, -12, 8, 3, "#ff5d7a"], [148, -15, 5, 3, "#5ab8ff"], [149, -17, 3, 2, "#7ad37a"]],
  autumn: [[144, -12, 12, 11, K], [145, -11, 10, 9, "#ff8a3d"], [148, -11, 1, 9, "#ffd166"], [152, -11, 1, 9, "#ffd166"], [147, -14, 6, 2, "#8a5a3c"], [149, -17, 2, 3, "#8a5a3c"]],
  winter: [[145, -10, 9, 10, K], [146, -9, 7, 8, "#c8553d"], [154, -8, 2, 5, K], [147, -7, 5, 2, "#fff"], [147, -14, 1, 3, "#fff"], [150, -15, 1, 4, "#fff"]],
  // a little tree, a bowl of mandarins, a flag
  xmas: [[148, -4, 4, 4, "#8a5a3c"], [143, -9, 14, 5, "#2e9a6a"], [145, -14, 10, 5, "#3fbf8a"], [147, -18, 6, 4, "#2e9a6a"], [149, -21, 2, 3, "#ffd84d"], [145, -7, 2, 2, "#ff5d7a"], [152, -8, 2, 2, "#ffd84d"], [149, -12, 2, 2, "#5ab8ff"]],
  cny: [[143, -5, 14, 5, K], [144, -4, 12, 3, "#c8102e"], [145, -9, 4, 4, "#ff9f43"], [150, -9, 4, 4, "#ff8a3d"], [147, -13, 4, 4, "#ff9f43"], [148, -14, 3, 1, "#4fae5a"], [146, -10, 1, 1, "#4fae5a"]],
  nday: [[146, -20, 1, 20, "#c9d3e2"], [147, -20, 12, 4, "#e5484d"], [147, -16, 12, 4, "#fff"], [149, -19, 1, 2, "#fff"], [151, -19, 1, 1, "#fff"], [153, -18, 1, 1, "#fff"], [143, -2, 7, 2, K]],
};

const HAT: Record<FestivalId, string> = { xmas: "santa", cny: "lion", nday: "ndcap" };
/** The stall is drawn this far past both edges, for wide screens. */
const [X0, X1] = [-288, 464];
/** The top of the counter. */
const TOP = 74;
const LIGHTS = ["#ff5d7a", "#ffd84d", "#7dffb0", "#5ab8ff"];

function Back() {
  const planks: Px[] = [];
  for (let x = X0; x < X1; x += 20) planks.push([x, 0, 1, TOP, "#e0b074"]);
  return (
    <>
      {rects([[X0, 0, X1 - X0, TOP, "#f4c98e"], ...planks])}
      {[-250, -192, -134, -76, 178, 236, 294, 352].map((x, i) => (
        <g key={x}>{rects(shift(i % 2 ? GOODS_B : GOODS_A, x))}</g>
      ))}
      {rects(shift(GOODS_A, -28))}
      {rects(shift(GOODS_B, 78))}
      {rects(shift(GOODS_A, 126))}
    </>
  );
}

function Front({ look, fest }: { look: ThemeId; fest: FestivalId | null }) {
  const [a, b] = look === "original" ? ["#ff5d7a", "#fffaf0"] : ["var(--trim-a)", "var(--trim-b)"];
  const stripes: Px[] = [];
  const front: Px[] = [];
  const bits: Px[] = [];
  for (let x = X0, i = 0; x < X1; x += 16, i++) stripes.push([x, 0, 16, 11, i % 2 ? b : a], [x + 2, 11, 12, 3, i % 2 ? b : a]);
  for (let x = X0; x < X1; x += 34) front.push([x, TOP + 8, 28, 14, "#a06a40"]);
  for (let x = X0, i = 0; x < X1; x += 8, i++) {
    if (fest === "xmas") bits.push([x + 2, 14 + (i % 2) * 2, 3, 3, LIGHTS[i % 4]], [x, 13, 8, 1, "#2e9a6a"]);
    if (fest === "nday") bits.push([x, 13, 7, 2, i % 2 ? "#fff" : "#e5484d"], [x + 1, 15, 5, 2, i % 2 ? "#fff" : "#e5484d"], [x + 3, 17, 1, 1, i % 2 ? "#fff" : "#e5484d"]);
    if (fest === "cny" && i % 4 === 0) bits.push([x + 3, 14, 1, 2, "#ffb703"], [x, 16, 7, 6, "#e5484d"], [x + 1, 15, 5, 8, "#e5484d"], [x + 2, 16, 1, 6, "#ff8a7a"], [x + 3, 23, 1, 3, "#ffb703"]);
  }
  return (
    <>
      {rects([[X0, TOP, X1 - X0, 2, K], [X0, TOP + 2, X1 - X0, 4, "#c07a3e"], [X0, TOP + 6, X1 - X0, 20, "#8a5a3c"], ...front])}
      {/* a jar of coins */}
      <g transform={`translate(0 ${TOP})`}>
        {rects([[6, -12, 12, 12, K], [7, -11, 10, 10, "#ffd84d"], [10, -8, 4, 4, "#d98a00"], [8, -14, 8, 2, "#c9d3e2"]])}
        {rects(ON_COUNTER[fest ?? look] ?? [])}
      </g>
      {rects([...stripes, [X0, 0, X1 - X0, 1, K], ...bits])}
    </>
  );
}

/** What Pengu may point at: things you'd be glad to have. Never waiver tickets, and never alcohol. */
const canSuggest = (i: ShopItem, level: number) => !!i.active && i.min_level <= level && !i.trigger_metric && !["Calorie Waiver", "Alcohol"].includes(i.category);

function suggest(s: GameState, turn: number): { item: ShopItem; price: number; short: number } | null {
  const list = s.shop.filter((i) => canSuggest(i, s.player.level)).map((item) => ({ item, price: unitPrice(item) }));
  const can = list.filter((x) => x.price <= s.player.ap);
  if (can.length) return { ...can[turn % can.length], short: 0 };
  const near = list.sort((x, y) => x.price - y.price)[0];
  return near ? { ...near, short: near.price - s.player.ap } : null;
}

/** `sold`: what was just bought (a new object each time), so Pengu can cheer. */
export function Shopkeeper({ onBuy, sold }: { onBuy: (i: ShopItem) => void; sold: { name: string } | null }) {
  const { state } = useGame();
  const [turn, setTurn] = useState(() => Math.floor(Date.parse(state.today) / 86_400_000));
  const [cheer, setCheer] = useState<{ name: string } | null>(null);
  useEffect(() => {
    if (!sold) return;
    setCheer(sold);
    const timer = setTimeout(() => (setCheer(null), setTurn((n) => n + 1)), 7000);
    return () => clearTimeout(timer);
  }, [sold]);
  const look = resolveTheme(state.settings.look ?? "original", state.today);
  const fest = festivalOn(state.today)?.id ?? null;
  const pick = suggest(state, turn);
  const h = localHour(state);
  const hello = [
    h < 5 ? t("Still up? The stall never sleeps.") : h < 12 ? t("Good morning! Kopi first, shopping after.") : h < 18 ? t("Welcome, welcome! Have a look around.") : t("Good evening! You've earned a browse."),
    t("You worked hard for those coins. Spend them on something nice."),
    t("Treats taste better when you've earned them."),
  ][turn % 3];
  return (
    <div className="shopkeeper">
      <svg className="sk-art" viewBox="0 0 170 96" shapeRendering="crispEdges" aria-hidden="true">
        <Back />
      </svg>
      <button className={`sk-pengu ${cheer ? "cheer" : ""}`} onClick={() => (sfx.click(), setCheer(null), setTurn((n) => n + 1))} aria-label={t("Talk to Pengu the shopkeeper")}>
        <Pet stage={2} mood={cheer ? "happy" : "content"} species="penguin" color="navy" face="glasses" hat={fest && HAT[fest]} scale={6} />
      </button>
      <svg className="sk-art sk-front" viewBox="0 0 170 96" shapeRendering="crispEdges" aria-hidden="true">
        <Front look={look} fest={fest} />
      </svg>
      <div className="sk-bubble" aria-live="polite">
        {cheer ? (
          <b>{t("Sold! Enjoy your {item}. 🎉", { item: cheer.name })}</b>
        ) : (
          <>
            <span>{hello}</span>
            {pick && pick.short === 0 && (
              <button className="btn xs primary" onClick={() => onBuy(pick.item)}>
                {t("{item}? {ap} AP", { item: `${pick.item.emoji} ${pick.item.name}`, ap: fmt(pick.price) })}
              </button>
            )}
            {pick && pick.short > 0 && <b className="small">{t("{n} AP more and {item} is yours.", { n: fmt(pick.short), item: `${pick.item.emoji} ${pick.item.name}` })}</b>}
          </>
        )}
      </div>
    </div>
  );
}
