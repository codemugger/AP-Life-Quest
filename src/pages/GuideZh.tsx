// The in-game guide in Simplified Chinese (Singapore usage): the same chapters as Guide.tsx, with the same ids,
// emoji and rule values. Labels that come from shared code (difficulty, priorities, pets, themes, fonts,
// scenes) and starter items go through t() / st(), so they read exactly like the screens. Keep both in step.
// Chinese text stays on one line inside JSX: a line break between two lines of text would add a space.
import type { ReactNode } from "react";
import { bandRange, DEFAULT_EMA_BANDS } from "../../shared/emaplan";
import { FESTIVALS, KEEP_QUESTS } from "../../shared/festive";
import { FONTS } from "../../shared/fonts";
import { POSTCARD_DAYS } from "../../shared/garden";
import { EXTRAS, HOMES } from "../../shared/homes";
import { COSMETICS, festiveItems, SPECIES } from "../../shared/levels";
import { LIGHTS, PLACES } from "../../shared/postcards";
import { PRIORITIES, PRIORITY_ORDER, drainHp } from "../../shared/priority";
import type { Settings } from "../../shared/rules";
import { DIFFICULTY } from "../../shared/rules";
import { PALETTES, THEMES } from "../../shared/themes";
import { TRAIL_END } from "../../shared/trail";
import { WELCOME_AFTER, WELCOME_BONUS, WELCOME_QUESTS } from "../../shared/welcome";
import { joinList, st, t } from "../i18n";
import { fmt } from "../util";

export const pct = (n: number) => `${Math.round(n * 100)}%`;

export interface Chapter {
  id: string;
  emoji: string;
  title: string;
  body: (s: Settings) => ReactNode;
}

// Labels from shared code as the screens show them (called while drawing, never at load).
const theme = (id: string) => {
  const x = THEMES.find((th) => th.id === id)!;
  return `${x.emoji} ${t(x.name)}`;
};
const font = (id: string) => {
  const f = FONTS.find((x) => x.id === id)!;
  return `${f.emoji} ${t(f.name)}`;
};
const scene = (id: string) => `「${t(COSMETICS.find((c) => c.id === id)!.name)}」`;
const catForms = () => SPECIES.find((x) => x.id === "cat")!.forms.slice(1).map((f) => t(f)).join(" → ");
const palettes = () => {
  const names = PALETTES.map((p) => t(p.name));
  return `${names.slice(0, -1).join("、")}或${names[names.length - 1]}`;
};
const bands = () => joinList(DEFAULT_EMA_BANDS.map((b, i) => `${b.emoji} ${st(b.name)}（${bandRange(DEFAULT_EMA_BANDS, i, (v) => fmt(v))}）`));
const homes = () => HOMES.slice(1).map((h) => `${h.level}级${t(h.name)}`).join("、");
const festivals = () => FESTIVALS.map((f) => `${f.emoji} ${t(f.name)}（${festiveItems(f.id).map((c) => t(c.name)).join("、")}）`).join("、");
const doNow = () => `「${PRIORITIES.do.emoji} ${t(PRIORITIES.do.label)}」`;

export const CHAPTERS_ZH: Chapter[] = [
  {
    id: "start",
    emoji: "🌱",
    title: "你的第一天",
    body: () => (
      <ol>
        <li>
          <b>营地</b>就是你的家：你的宠物、今天的每日任务、你的待办和快速记录都在这里。每天早上打开看看：它会为刚结束的那一天显示一份<i>你不在的时候</i>报告。
        </li>
        <li>
          做完任务就打勾。每个任务都会给你<b>AP</b>（拿来花）和<b>XP</b>（用来升级）。
        </li>
        <li>在快速记录里记下体重和卡路里；追踪项会自动勾选它们的任务。</li>
        <li>在商店用AP换真实的小奖励，等你要享受的时候，再从背包里使用。</li>
        <li>打造属于你的游戏：所有东西（任务、奖励、规则）都可以修改。找找✎和＋。</li>
      </ol>
    ),
  },
  {
    id: "points",
    emoji: "🪙",
    title: "AP、XP、HP和等级",
    body: (s) => (
      <ul>
        <li>
          <b>AP 🪙</b>就是钱：从任务、宝箱、奖杯、目标和冲刺赚来，在商店里花掉。
        </li>
        <li>
          <b>XP ⭐</b>永远不会被花掉。从1级升到2级需要100 XP，之后每升一级多需要50。每次升级都会掉落一个宝箱，帮你回满HP，很多等级还会带来新东西：宠物的新形态、新的家、服装或场景（看<a href="#/guide/grow">小径、花园、技能和明信片</a>）。
        </li>
        <li>
          <b>HP ❤️</b>（上限{s.max_hp}）是你的自律生命值。漏做每日任务、坏习惯和逾期的待办都会扣血；每完成一个任务回复{s.complete_heal} HP；完美的一天回复
          {s.perfect_day_heal} HP。
        </li>
        <li>
          <b>你的宠物</b>在3级孵化，之后在10级、20级和35级进化成更大的新形态（例如{catForms()}）。在🎀 衣橱（营地场景上的按钮）里选择动物，进化路线会把你还没达到的形态显示成剪影。它的心情会跟着你的HP和今天的努力变化。
        </li>
        <li>
          <b>💬 聊天</b>（营地场景上的另一个按钮）：可以问你的宠物📊 你的身体数据（体重、BMI、今天的卡路里、30天EMA）、📈 过去一周和一个月的趋势、📌 今天紧急的待办、💬 今天的金句、🎲 一组万字随机快选，或🎱 一组多多随机快选（纯属随机，只供娱乐）。
        </li>
        <li>
          <b>难度</b>决定任务的奖励：{Object.values(DIFFICULTY).map((d) => `${t(d.label)} ${d.ap} AP`).join(" · ")}。
        </li>
      </ul>
    ),
  },
  {
    id: "quests",
    emoji: "⚔️",
    title: "任务和重复规则",
    body: () => (
      <ul>
        <li>
          <b>每日任务</b>在排定的日子到期；漏做的话，当天结算时会扣掉它的HP。重复方式：选定星期几、每N天、每N周的某几天（例如隔周星期日）、每月的某个日期（26号）或某个星期几（第2个星期日），或者每年一次。没排到的日子不算。
        </li>
        <li>
          <b>每周任务</b>：每周做N次（星期日晚上结算）。
        </li>
        <li>
          <b>习惯</b>：随时都能点。好习惯会给奖励（有单位的按小时计）；坏习惯会扣AP和HP。
        </li>
        <li>
          <b>待办</b>：一次性的任务，有优先级和截止日期（见下一章）。待办也可以重复：完成一个，下一个就会带着新日期出现。
        </li>
        <li>
          <b>追踪任务</b>（🍱、⚖️、📔……）在你记录对应的追踪项时会自动打勾，改了数值也会自动取消勾选。
        </li>
        <li>按错了？再点一下勾就能撤销，所有变化都会还原。</li>
      </ul>
    ),
  },
  {
    id: "todos",
    emoji: "📋",
    title: "待办优先级（艾森豪威尔矩阵）",
    body: () => (
      <>
        <p>按照有多紧急、有多重要，给每个待办分类。错过截止时间要扣多少HP，就看它落在哪一格：</p>
        <ul>
          {PRIORITY_ORDER.map((p) => {
            const x = PRIORITIES[p];
            return (
              <li key={p}>
                <b>
                  {x.emoji} {t(x.label)}
                </b>
                （{t(x.quadrant)}）：
                {x.hp
                  ? `截止时间一过就扣${x.hp} HP${x.fine ? "，还会失去它的AP" : ""}${x.drain ? `，之后每逾期一天再扣${drainHp(x.hp)} HP（最多7天）` : ""}${x.early ? "；提前完成的话奖励+25%" : ""}。`
                  : "永远不会受罚。"}
              </li>
            );
          })}
        </ul>
        <p>
          逾期才完成只拿一半奖励。要有截止日期才会受罚（{doNow()}没选日期的话，默认今天到期）。没分类的待办不会受罚。每个待办扣多少HP都可以单独修改。
        </p>
      </>
    ),
  },
  {
    id: "big3",
    emoji: "🎯",
    title: "重点承诺：锁定你最重要的待办",
    body: (s) => (
      <ul>
        <li>
          每天早上，承诺<i>今天</i>完成最多<b>{s.promise_max}</b>个待办（营地 → 🎯 今日前{s.promise_max}件事，每个承诺占一格；每天只问一次）。它们在任务板上会标上🎯，顶栏也会计数。
        </li>
        <li>
          <b>兑现</b>：在其他所有奖励之外，再加<b>+{pct(s.promise_bonus)} AP和XP</b>。承诺跟每日任务一样，在那天结算前都算数：也就是到隔天{Math.max(s.grace_hours, s.day_start_hour)}
          :00为止（你的宽限时间）。昨天还没完成的承诺会显示在营地上，并附上剩余时间。<b>没兑现</b>：那天结算时每个扣<b>{s.promise_hp} HP</b>，也会写进<i>你不在的时候</i>
          报告。
        </li>
        <li>许下承诺后10分钟内可以收回（以防手滑）。之后就锁定了；就算删掉那个待办，也算没兑现。</li>
        <li>🤝 承诺连续天数：连续每天都兑现所有承诺的天数。到3、7、14、30、60和100天会掉落宝箱。没有承诺的日子不会中断它；休息日会把它冻结。</li>
        <li>承诺的数量、奖励加成和扣的HP，都可以在设置 → 游戏规则里修改。</li>
      </ul>
    ),
  },
  {
    id: "reminders",
    emoji: "🔔",
    title: "手机提醒",
    body: (s) => (
      <ul>
        <li>
          设置 → 🔔 手机提醒 → <b>在这台设备开启</b>。iPhone要从主屏幕上的应用开启（先点「共享」→「添加到主屏幕」）；iPhone只允许已添加到主屏幕的网页应用发通知。
        </li>
        <li>
          ☀️ 早晨简报{s.push_morning ? `（${s.push_morning}）` : ""}：今天到期的、已逾期的，还会提醒你选今日三件事。🌙 晚间检查{s.push_evening ? `（${s.push_evening}）` : ""}
          ：还没完成的承诺、截止事项和每日任务（全部完成就不会打扰你）。⏰ 笔记提醒会在你设定的时间送到。
        </li>
        <li>关掉👀 显示待办和笔记名称，锁屏上就只显示数量。消息专为你的设备加密，所以推送服务也读不到。</li>
        <li>提醒属于这个角色。旧手机记得从设备列表里移除。</li>
      </ul>
    ),
  },
  {
    id: "streaks",
    emoji: "🔥",
    title: "连续天数、暴击和宝箱",
    body: (s) => (
      <ul>
        <li>
          <b>连续天数</b>：每天完成当天至少{pct(s.streak_threshold)}的每日任务，就+1。连续天数每多一天，每个任务的AP就多+{pct(s.streak_bonus_per_day)}（最多+
          {pct(s.streak_bonus_cap)}）。第3、7、14、30、60和100天会掉落宝箱。🛡️ {st("Streak Shield")}可以保住它一次。
        </li>
        <li>
          <b>暴击</b>：完成任务时有{pct(s.crit_chance)}的机会拿到×{s.crit_mult} AP。
        </li>
        <li>
          <b>完美的一天</b>（每日任务全部完成）：+{s.perfect_day_heal} HP，还有{pct(s.perfect_day_chest_chance)}的机会得到宝箱。
        </li>
        <li>
          <b>宝箱 🎁</b>来自升级、连续天数、完美的一天、金奖杯和白金奖杯、冲刺胜利和目标。在营地打开，可以得到AP、XP、帽子和场景。
        </li>
        <li>
          <b>一天</b>从{s.day_start_hour}:00开始。昨天会一直开放到今天{Math.max(s.grace_hours, s.day_start_hour)}:00（你的宽限时间：16 = 下午4点，12 = 中午，0 =
          一天结束就结算），所以早上还能补勾。🏖️ {st("Rest Day Pass")}可以在生病的日子冻结一切。
        </li>
      </ul>
    ),
  },
  {
    id: "faint",
    emoji: "😵",
    title: "晕倒和重新站起来",
    body: (s) => (
      <p>
        HP一降到0，你的宠物就会晕倒：你会失去{pct(s.faint_ap_pct)}的AP（至少{s.faint_min_ap} AP），连续天数归零，任务奖励只剩×{s.fainted_earn_mult}，直到你完成
        {s.revive_quests}个任务把它复活（复活时有{s.revive_hp} HP）。只要撤销害你晕倒的那件事，晕倒也会跟着取消。商店里的🧪 {st("Health Potion")}能回复30 HP。
      </p>
    ),
  },
  {
    id: "trackers",
    emoji: "📝",
    title: "补记任何一天、快速记录和导入",
    body: () => (
      <ul>
        <li>营地的📝 快速记录会按你排好的顺序，显示你选的追踪项（⚙）。📅 日期框可以帮其他日子记录。</li>
        <li>今天和昨天的记录会算进任务和AP；更早的日子只会进入你的记录和图表。</li>
        <li>有好几年的旧数据（例如电子表格里的体重记录）？身体 → 那个追踪项 → 导入。下一章有更多说明。</li>
      </ul>
    ),
  },
  {
    id: "body",
    emoji: "💗",
    title: "追踪项和健康",
    body: () => (
      <ul>
        <li>身体页面显示每个追踪项的图表、你的BMI（新加坡标准）和30天移动平均，比每天的体重数字更稳定。</li>
        <li>
          <b>卡路里的30天EMA</b>（指数移动平均）：最新一天的数字分量最重，越早的日子影响慢慢变小，而不是一下子从计算里消失。
          <div className="formula">
            EMA<sub>今天</sub> = α × 卡路里<sub>今天</sub> + (1 − α) × EMA<sub>之前</sub>
            <br />
            α = 2 ÷ (30 + 1) ≈ 0.065
          </div>
          所以今天约占6.5%，之前的EMA占其余的93.5%。它从你第一次记录的那天开始，每记录一天卡路里就前进一步（没记录的日子会跳过，不会当成0）。例子：EMA是1,800，今天吃了2,400 → 0.065 × 2,400 + 0.935 × 1,800 ≈ <b>1,839</b>。
          <b>3DMA</b>更简单：就是你最近3个有记录的日子的简单平均，所以反应很快，而EMA显示的是趋势。
        </li>
        <li>
          <b>30天EMA等级</b>：你的EMA会像BMI一样得到一个标签：{bands()}。标签按你看到的整数来算。在EMA规划里用🎨 等级可以改名称、表情、颜色和范围，也可以增加或删除等级（↺ 会把6个默认等级放回来）。
        </li>
        <li>
          <b>🔮 30天EMA规划</b>（身体）：输入你今天可能还会吃多少，就能看到今天的新总量、它会带来的EMA和等级，以及再吃多少还能留在你现在的等级。今天每多吃1 kcal，EMA就会上升α ≈ 0.065 kcal，所以多吃2,000 kcal，EMA大约+129。下面可以选天数和每天的摄入量，看看EMA每天会落在哪里（假设你每天都记录；摄入量固定的话，EMA会慢慢被拉向它）。
        </li>
        <li>记录方式选「一天内累加」的追踪项（喝水、CSD时数）会把当天的数值加起来；选「每天一个数值」的追踪项（体重、卡路里）每天只保留一个数值。</li>
        <li>用＋ 追踪项建立你自己的追踪项，再把任务、奖杯和优惠券连接到它们。</li>
        <li>
          <b>任何一天：</b>记录窗口和营地的📝 快速记录都有日期选择。今天和昨天照常算进任务；更早的日子只进入你的记录和图表（没有AP，也不算任务或连续天数）。晚了一周以内才补记的卡路里，照样会送上卡路里法庭。
        </li>
        <li>
          <b>快速记录：</b>点⚙选择营地上显示哪些追踪项、按什么顺序（也可以在追踪项里勾选「在营地的快速记录中显示」）。
        </li>
        <li>
          <b>导入历史记录：</b>身体 → 某个追踪项 → <i>导入</i>，然后选Excel文件、CSV，或者粘贴两栏（日期、数值）。你会先看到预览；已经记录过的日子会保留原来的数值，除非你选择用文件里的。体重目标会保留原来的起始体重。
        </li>
      </ul>
    ),
  },
  {
    id: "shop",
    emoji: "🛒",
    title: "商店、优惠券、背包和法庭",
    body: () => (
      <ul>
        <li>🐧 Pengu在顾摊位，会介绍你买得起的东西。点它一下，听它多说几句。</li>
        <li>用AP买奖励。有些会再乘上税率；买到的东西会放进背包，等你使用。</li>
        <li>优惠券可以打折。有些会自动检查条件（例如这个月赚到的AP、这周的CSD、你的生日）；其他的就靠你自觉。</li>
        <li>
          <b>⚖️ 卡路里法庭</b>：某天的卡路里落在豁免区间，就需要那个区间的券。到商店 → 法庭处理（用一张、买一张，或者破例豁免）；不理它的话，当天结算时会自动按全价扣款。
        </li>
        <li>买错了？到记录里作废它（前提是还没使用）。</li>
      </ul>
    ),
  },
  {
    id: "journey",
    emoji: "🗺️",
    title: "目标、冲刺和大事",
    body: () => (
      <ul>
        <li>
          <b>目标</b>可以用里程碑、追踪项（例如减到55 kg）或手动来追踪你的大梦想。完成一个就能拿到它的奖励和一个传说宝箱。
        </li>
        <li>
          <b>冲刺</b>是为期1–4周的魔王讨伐战：你每完成一项任务，就打魔王一下。在结束日期前打赢，就能拿到史诗宝箱。在战斗记录里点✕可以清理（奖励会保留）。
        </li>
        <li>
          <b>大事</b>是你期待的事情，过去之后会变成一条照片时间线。
        </li>
        <li>可以从笔记的🔗菜单，把笔记（会议记录、计划）连接到其中任何一个。</li>
      </ul>
    ),
  },
  {
    id: "grow",
    emoji: "🥾",
    title: "小径、花园、技能和明信片",
    body: () => (
      <ul>
        <li>
          <b>🥾 小径</b>（旅程 → 小径）是一张地图，画出每一级会带来什么，一直到{TRAIL_END}级。金色石头有新东西。营地会显示接下来的三样，点一下就能打开地图。
        </li>
        <li>
          <b>🏡 你的家</b>会跟着你长大：{homes()}。最新的家会自动换上；想住旧的家，可以在🎀 衣橱 → 家里选。从{EXTRAS[0].level}级起，营地也会多一些装饰（风筝、萤火虫、热气球……），在同一个地方点一下就能收起。
        </li>
        <li>
          <b>🎽 服装</b>（衣橱 → 服装）可以配任何帽子。<b>节日限定</b>的只在当季出现：{festivals()}，也就是整个12月、农历新年前10天到元宵节，以及8月1日至16日。在节日的某个星期里（星期一到星期天）完成{KEEP_QUESTS}个任务，它们就永远属于你。
        </li>
        <li>
          <b>✨ 进化</b>：宠物长成新形态的时候，你可以亲眼看着它变。点一下可以跳过，也可以在衣橱里再看一次。
        </li>
        <li>
          <b>🌷 花园</b>：每玩一天就种下一格。有开始是嫩芽，完成一半的每日任务是绿叶，全部完成会开花，连承诺也全部兑现就开金花，休息日是小池塘。只看你完成了什么，从不看卡路里或体重。
        </li>
        <li>
          <b>🌱 技能</b>：每个生活领域都有自己的等级，来自它的任务给的XP。用✎可以更改任务的领域。新游戏+不会动到它们。
        </li>
        <li>
          <b>📮 明信片</b>：一个星期里有{POSTCARD_DAYS}天完成一半以上的每日任务（休息日也算，但至少三天要真的有做），你的宠物星期天就会去新加坡某个地方玩，再寄一张明信片给你。一共有{PLACES.length * LIGHTS.length}张可以收集：{PLACES.length}个地方，各有白天、日落和夜晚的样子。
        </li>
        <li>
          <b>👋 欢迎回来</b>：连续{WELCOME_AFTER}天以上什么都没做之后，接下来的{WELCOME_QUESTS}个任务XP多{pct(WELCOME_BONUS)}。错过的日子该扣的还是照扣。
        </li>
      </ul>
    ),
  },
  {
    id: "trophies",
    emoji: "🏆",
    title: "奖杯",
    body: () => (
      <p>
        奖杯在你达到条件时会自动解锁（完成的任务、连续天数、减掉的体重、写日记的天数……），「手动」奖杯则由你自己领取。金奖杯和白金奖杯还会掉落宝箱。用＋做你自己的奖杯；它们每个赛季都会重置，所以你可以再赢一次。
      </p>
    ),
  },
  {
    id: "notebook",
    emoji: "📒",
    title: "笔记本和日记",
    body: () => (
      <ul>
        <li>上面是活页夹分页，下面是Keep风格的卡片。可以置顶、上色、加标签、搜索、归档；回收站会把笔记保留30天。</li>
        <li>支持富文本、清单、表格、照片、涂鸦和语音备忘。笔记会自动保存。</li>
        <li>
          <b>📔 日记</b>：点一下就能写今天的日记。写满30个字就会勾选日记任务；每天都写会累积连续天数，还能解锁写作奖杯。
        </li>
        <li>☀️ 把笔记显示在营地上，🔗 把它连接到目标/冲刺/大事，⏰ 提醒你（应用内）。</li>
      </ul>
    ),
  },
  {
    id: "highway",
    emoji: "🛣️",
    title: "快捷通道（你常用的网站）",
    body: () => (
      <ul>
        <li>在任何页面点顶栏的🛣️（或营地上的那一排），再点一个网站：它会在新窗口打开。</li>
        <li>
          点✎ 编辑，然后<b>拖动</b>图块来移动它（用手指或鼠标都行），或者点它来改名、更换或移除。每个图标可以用网站自己的图标（看起来不对就点↻ 换一个图标）、一个表情，或你自己的图片或像素画。
        </li>
        <li>你所有的角色都共用同一条快捷通道。图标只获取一次，就保存在你的应用里，绝不会从其他网站加载。</li>
      </ul>
    ),
  },
  {
    id: "looks",
    emoji: "🎨",
    title: "季节外观、字体和音乐",
    body: () => (
      <ul>
        <li>
          设置 → 🎨 外观与声音 → <b>季节与节日主题</b>：{theme("original")}、{theme("spring")}（滨海湾花园的胡姬花）、{theme("summer")}
          （圣淘沙的沙滩、国庆日彩旗和夜晚的烟花）、{theme("autumn")}（中秋节灯笼和满月）、{theme("winter")}（乌节路的灯饰和雪花）或{theme("cny")}
          （红色和金色、灯笼、红包和柑橘）。
        </li>
        <li>
          📅 <b>自动</b>会跟着日历走：农历新年前大约10天到元宵节用{theme("cny")}，其他时候就用当月的季节。
        </li>
        <li>{theme("original")}的配色：{palettes()}，也可以自己挑颜色（会自动算出深浅，让文字保持清楚）。</li>
        <li>
          每个外观都有浅色和深色版本：在同一个面板的<b>浅色或深色</b>里选。「自动」跟着你的手机；<b>🕗 按时间切换</b>会照着时钟换（例如20:00起深色，07:00起浅色）。每个外观也会给页面加上一层淡淡的专属壁纸。
        </li>
        <li>
          <b>营地场景</b>（🎀 衣橱 → 场景）：{scene("meadow")}是你的营地和家，背后是新加坡的天际线；{scene("beach")}就是圣淘沙；{scene("city")}是夜晚的滨海湾；
          {scene("sakura")}是滨海湾花园；{scene("space")}则远在太空。天空跟着你所在地的真实时间：日出、白天、日落和夜晚（也可以在设置 → 🎨 外观与声音 → <b>营地天空</b>改成跟着浅色和深色模式）。你的宠物不时会走来走去，深夜会在营火旁打盹，你点它一下，它就会带着💗跳起来。
        </li>
        <li>在手机上开启「减弱动态效果」，装饰和宠物的走动就会停下来。</li>
        <li>
          <b>字体</b>（同一个面板）：{font("classic")}（原本的像素字体）、{font("pixel")}（笔画更细致的像素字体）、{font("rounded")}、{font("legible")}
          （0/O、1/l/I和5/S绝不会看混）、{font("phone")}或{font("hand")}。<b>标题和标签</b>可以保留粗大的像素字，也可以用同一种字体，小标签会更容易看。笔记默认用「应用字体」，除非你给某篇笔记另选字体（🔤）。
        </li>
        <li>
          <b>🌐 语言</b>：在设置 → 🎨 外观与声音 → 🌐 Language · 语言，可以把应用切换成English或简体中文（新加坡）。你自己写的笔记和名称会保持原样。
        </li>
        <li>
          <b>🎵 背景音乐</b>（同一个面板）：商店有自己的专属歌曲，其他页面会随机播放一首。取消勾选就是静音，也可以拉动音量，或点⏭ 下一首。你第一次点击屏幕后，音乐才会开始；录音或播放语音备忘时会先安静下来。
        </li>
      </ul>
    ),
  },
  {
    id: "log",
    emoji: "📜",
    title: "记录（什么都能撤销）",
    body: () => (
      <p>
        每一笔AP、XP和HP的变化，都是记录里的一行，写着发生的日期和时间。↩ 作废可以撤销其中一笔（任务、购买、惩罚）。± 调整可以手动加一笔修正，并写下原因。作废一次晕倒，连续天数也会还给你。
      </p>
    ),
  },
  {
    id: "saves",
    emoji: "💾",
    title: "存档点、导出和重置",
    body: () => (
      <ul>
        <li>
          <b>存档点</b>是你的游戏在云端的副本：每周一次、每次重置前，以及任何你想存的时候。读取存档点时，可以让笔记本保持原样。
        </li>
        <li>
          <b>备份文件</b>（.json）可以还原游戏；<b>Excel / CSV导出</b>是让你在电子表格里查看数据的。
        </li>
        <li>
          <b>🌱 新游戏+</b>会开始全新的赛季（AP、XP、等级、连续天数、奖杯），但保留你的设置和记录。<b>🧨 恢复出厂设置</b>会回到初始内容。两者都会先建一个存档点，也都会保留你的笔记本。
        </li>
      </ul>
    ),
  },
];
