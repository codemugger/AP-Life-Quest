// Simplified Chinese (Singapore) for the "core" group: dates, the language picker, the EMA planner
// and band messages (shared/emaplan.ts). English text → Chinese. See ../README.md.
const zh: Record<string, string> = {
  // ---- dates (shared/dates.ts, src/util.ts) ----
  Mon: "周一",
  Tue: "周二",
  Wed: "周三",
  Thu: "周四",
  Fri: "周五",
  Sat: "周六",
  Sun: "周日",
  today: "今天",
  yesterday: "昨天",

  // ---- language picker ----
  "Dates, buttons and starter items follow your choice. Your own notes and names stay as you wrote them.":
    "日期、按钮和预设项目会跟着切换。你自己写的笔记和名称保持原样。",

  // ---- 30-day EMA planner (src/components/EmaPlanner.tsx) ----
  "🔮 30-day EMA planner": "🔮 30天EMA规划",
  "🎨 Bands": "🎨 等级",
  "More to eat {day}": "{day}还想吃",
  "More kcal to eat {day}": "{day}还想吃多少千卡",
  Clear: "清除",
  "Calories {day}": "{day}的卡路里",
  "nothing logged yet": "还没记录",
  "30-day EMA": "30天EMA",
  "⚠️ That's {over} kcal past the limit: {room} more is the most that keeps you {band}.":
    "⚠️ 超出上限 {over} kcal：最多只能再吃 {room}，才能保持在{band}。",
  "✅ Up to {room} more kcal {day} keeps you {band} ({left} left after this).":
    "✅ {day}再吃不超过 {room} kcal，就能保持在{band}（吃完还剩 {left}）。",
  "✅ Up to {room} more kcal {day} keeps you {band}.": "✅ {day}再吃不超过 {room} kcal，就能保持在{band}。",
  "⚠️ Even eating nothing more {day} can't keep you {band}.": "⚠️ 就算{day}不再吃东西，也保持不了{band}。",
  "{next} {days} days at {kcal} kcal a day:": "{next}{days}天，每天{kcal}kcal：",
  Next: "接下来",
  "Days ahead": "往后天数",
  "kcal a day": "每天kcal",
  "EMA on {date}: {ema} {band}": "{date}的EMA：{ema} {band}",
  "back in {band} from {date}": "{date}起回到{band}",
  "into {band} from {date}": "{date}起进入{band}",
  "stays {band} all day": "全天保持{band}",
  "stays {band} all {n} days": "{n}天都保持{band}",
  "EMA day by day": "每日EMA",
  "Eating {kcal} a day, your EMA heads toward {kcal}. Assumes you log every day (starting {day}); a day you don't log doesn't move it.":
    "每天吃 {kcal}，EMA就会慢慢靠近 {kcal}。这里假设你每天都记录（从{day}开始）；没记录的那天EMA不变。",
  "Eating {kcal} a day, your EMA heads toward {kcal}. Assumes you log every day (after {day}); a day you don't log doesn't move it.":
    "每天吃 {kcal}，EMA就会慢慢靠近 {kcal}。这里假设你每天都记录（从{day}之后开始）；没记录的那天EMA不变。",
  "New band": "新等级",
  "🎨 30-day EMA bands": "🎨 30天EMA等级",
  "↺ My 6 bands": "↺ 我的6个等级",
  "Save bands": "保存等级",
  "Each band starts at a whole kcal and runs until the next one starts. Your EMA is judged on the number you see (2,300.4 shows as 2,300). The first band always starts at 0.":
    "每个等级从一个整数kcal开始，一直到下一个等级开始为止。EMA按你看到的数字来判断（2,300.4显示为2,300）。第一个等级一定从0开始。",
  Emoji: "表情",
  Name: "名称",
  Colour: "颜色",
  "Starts at": "起点",
  "Band {n} emoji": "第{n}级表情",
  "Band {n} name": "第{n}级名称",
  "Band {n} colour": "第{n}级颜色",
  "Band {n} starts at (kcal)": "第{n}级起点（kcal）",
  "Remove {name}": "删除{name}",
  "Remove band": "删除等级",
  "＋ Add band": "＋ 添加等级",

  // ---- band rules (shared/emaplan.ts) ----
  "Have at least 2 bands": "至少要有2个等级",
  "At most {n} bands": "最多{n}个等级",
  "Each band needs a name, a start and a colour": "每个等级都要有名称、起点和颜色",
  "Each band needs a name (up to 24 letters)": "每个等级都要有名称（最多24个字）",
  "Use one emoji per band": "每个等级用一个表情",
  "Colours look like #3fae5a": "颜色格式像 #3fae5a",
  "Starts are whole kcal from 0 to 20,000": "起点要是0到20,000之间的整数kcal",
  "The first band starts at 0": "第一个等级从0开始",
  "Each band must start higher than the one before": "每个等级的起点都要比前一个高",
  "below {n}": "低于 {n}",
  "{n} and up": "{n} 及以上",
};

export default zh;
