# Translations (English + Simplified Chinese, Singapore usage)

The app is written in English. English text is the key: `t("Save")` shows "Save" in English and the
Chinese from the dictionary in Chinese. The Worker never loads a dictionary, so everything it builds stays
English; the app translates what it shows.

- `shared/i18n.ts`: `t`, `tp`, `N`, `locale`, `joinList` (safe in shared code that the Worker also runs)
- `src/i18n.tsx`: everything above plus `tx` (text with React parts), `st` (starter content),
  `trServer` (server sentences), `useLang`, `localizeState`
- `src/i18n/zh/<group>.ts`: the Chinese, one file per group of screens, merged in `index.ts`
- `tests/i18n.test.ts`: checks every key has Chinese, slots match, nothing is stale, no clashes

## Writing translatable code

1. **Literal English as the first argument.** `t("Saved!")`. Never a template literal (`` t(`Saved ${x}`) ``
   fails the test). Changing parts go in `{slots}`: `t("{n} kcal over budget", { n: fmt(x) })`.
2. **Whole sentences, one key.** Don't glue fragments (`t("You have") + n + t("quests")`); Chinese word
   order differs. Use one key with slots so the translation can reorder.
3. **Sentences with React parts** use `tx`: `tx("Tap {btn} to start", { btn: <b>Go</b> })`. A slot can hold
   any node (an input, a chip, a link).
4. **One or many:** `tp(n, "{n} day", "{n} days")` (`n` is filled in for you). Both keys get the same
   Chinese ("{n}天").
5. **Never call `t()` at module top level** (it runs before the language loads). For lists of labels defined
   at the top of a file, mark each with `N("Camp")` and translate where shown: `t(item.label)`.
   A ternary of two literals is fine: `t(done ? "Done" : "Not yet")`.
6. **Translate attributes too:** `aria-label`, `title`, `placeholder`, `alt`, `confirm()`, `alert()`,
   toasts, `throw new Error("…")` messages that reach the screen.
7. **Keep emoji inside the key** exactly as shown: `t("🔮 30-day EMA planner")`.
8. **Leave alone:** CSS classes, ids, API paths, values sent to the server or compared in code, keys,
   localStorage keys, `console` messages, and anything the person typed (quest titles they wrote, notes,
   names, pet name).
9. **Dates:** use `prettyDate`, `shortDay`, `dayOfWeek`, `dateText(date, opts)`, `weekdayShort(i)` from
   `shared/dates.ts`, or `locale()` for `toLocaleDateString`/`toLocaleTimeString`. Never hard-code
   `"en-SG"` for dates or times. Numbers keep `fmt()` (same digits and commas in both languages).
10. **Data:**
    - `useGame().state` is already translated for starter content (quest titles, tracker names, shop items,
      vouchers, achievements, goals, purchases, promises), the level title, season names and history
      lines. Don't translate those again.
    - Other starter text you meet (notebook names "Notes"/"Journal", template names) → `st(text)`.
    - Sentences the server wrote (fx toasts, history lines, rule texts, error messages) → `trServer(text)`.
      API errors are already translated in `ApiError`.
    - Labels defined in `shared/` (themes, fonts, levels, cosmetics, pet species and forms, difficulty,
      rarity, priority, schedule words) are marked with `N()` there and their Chinese lives in the
      **shared** group. Show them with `t(label)`; don't add them to your group.
11. **Same English, same Chinese.** If your text already exists in another group file, use exactly the same
    Chinese (grep `src/i18n/zh/` first). If a word needs a different translation in your context, change
    the English slightly so it is a different key.

## Dictionary files

`src/i18n/zh/<group>.ts`: a `Record<string, string>`, English → Chinese, grouped with a comment per source
file, in the order the text appears. Keep `{slots}` exactly as in the English (same names, any order).

## Chinese style (Singapore)

- Simplified characters, the way Singapore writes them (联合早报, gov.sg). Friendly and short, like a
  cute game talking to a friend: use 你 (not 您). Don't over-translate: clear everyday words.
- Full-width punctuation in Chinese sentences: ，。：；！？（）「」、 and …… for ellipsis where natural
  (a single … in short labels is fine). No space between Chinese characters.
- Numbers: Arabic digits with commas as in English (1,800). A Chinese measure word follows without a
  space ("3天", "5个任务"); a Latin unit or abbreviation keeps a space after the number ("1,800 kcal",
  "55 kg", "20 AP"). Chinese next to a Latin word needs no space ("30天EMA", "获得AP").
- Keep as-is: AP, XP, HP, BMI, EMA, 3DMA, kcal, kg, cm, mmHg, Lv, PWA, iPhone, Android, Excel, CSV,
  JSON, Google, Face ID, Touch ID, Web Push, app names, "AP LIFE QUEST", the pet's and player's names.
- Avoid Taiwan/Hong Kong forms: 软件 (not 軟體), 视频, 信息, 文件 (not 檔案), 设置 (not 設定), 网络,
  默认, 登录 (not 登入), 用户, 打印, 屏幕, 链接, 菜单, 鼠标.

### Glossary (use these exact words)

| English | Chinese | | English | Chinese |
|---|---|---|---|---|
| quest | 任务 | | daily (quest) | 每日任务 |
| weekly (quest) | 每周任务 | | habit | 习惯 |
| to-do | 待办 | | promise (Big 3) | 承诺 |
| Big 3 / Top N | 今日三件事 / 前N件事 | | streak | 连续天数 (🔥 连续3天) |
| camp | 营地 | | pet | 宠物 |
| wardrobe | 衣橱 | | hat | 帽子 |
| scene | 场景 | | look (seasonal) | 外观 |
| level | 等级 (Lv) | | level up | 升级 |
| chest | 宝箱 | | loot | 战利品 |
| critical hit | 暴击 | | faint / fainted | 晕倒 |
| revive | 复活 | | boss | 魔王 |
| sprint | 冲刺 | | goal (life goal) | 人生目标 / 目标 |
| milestone | 里程碑 | | journey | 旅程 |
| trophy / achievement | 奖杯 / 成就 | | history / log | 记录 |
| season (game) | 赛季 | | season (weather) | 季节 |
| New Game+ | 新游戏+ | | factory reset | 恢复出厂设置 |
| shop | 商店 | | bag (inventory) | 背包 |
| voucher | 优惠券 | | ticket | 券 |
| calorie waiver | 卡路里豁免 | | calorie court | 卡路里法庭 |
| price / tax | 价格 / 税 | | discount | 折扣 |
| notes / notebook | 笔记 / 笔记本 | | journal | 日记 |
| label (note) | 标签 | | pin / pinned | 置顶 / 已置顶 |
| archive | 归档 | | trash (bin) | 回收站 |
| reminder | 提醒 | | voice memo | 语音备忘 |
| sketch | 涂鸦 | | checklist | 清单 |
| body | 身体 | | weight | 体重 |
| calories | 卡路里 | | calorie budget | 卡路里预算 |
| tracker | 追踪项 | | target | 目标值 |
| fasting | 断食 | | blood pressure | 血压 |
| sleep | 睡眠 | | water (glasses) | 喝水（杯） |
| steps | 步数 | | trend | 趋势 |
| 30-day EMA | 30天EMA | | band (EMA) | 等级 |
| settings | 设置 | | account | 账户 |
| character | 角色 | | save (game file) | 存档 |
| save point | 存档点 | | backup | 备份 |
| export / import | 导出 / 导入 | | upload / download | 上载 / 下载 |
| log in / log out | 登录 / 登出 | | password | 密码 |
| passkey | 通行密钥 | | two-factor (2FA) | 双重验证 |
| invite | 邀请 | | admin / owner | 管理员 / 拥有者 |
| email | 电邮 | | phone | 手机 |
| notification | 通知 | | push reminder | 推送提醒 |
| guide | 指南 | | edit / delete | 编辑 / 删除 |
| save (button) | 保存 | | cancel | 取消 |
| done | 完成 | | undo | 撤销 |
| today / tomorrow / yesterday | 今天 / 明天 / 昨天 | | overdue | 已逾期 |
| am / pm | 上午 / 下午 | | "4 pm" | 下午4点 |
| quick pick | 随机快选 | | 4D / TOTO | 万字 (4D) / 多多 (TOTO) |
| supper (late night) | 宵夜 | | takeaway | 打包 |
| bubble tea | 珍珠奶茶 | | hawker centre | 小贩中心 |
| HDB flat | 组屋 | | ang bao | 红包 |
| Lunar New Year | 农历新年 | | National Day | 国庆日 |
| Marina Bay | 滨海湾 | | Sentosa | 圣淘沙 |
| Gardens by the Bay | 滨海湾花园 | | Supertrees | 擎天树 |
| Orchard Road | 乌节路 | | Singapore Flyer | 新加坡摩天观景轮 |
| Merlion | 鱼尾狮 | | Mid-Autumn | 中秋节 |

Difficulty: Trivial 很简单 · Easy 简单 · Medium 中等 · Hard 困难 · Epic 史诗.
Rarity: Common 普通 · Uncommon 少见 · Rare 稀有 · Epic 史诗 · Legendary 传说.
Weekdays: 周一 … 周日 (short), 星期一 … 星期日 (long).
