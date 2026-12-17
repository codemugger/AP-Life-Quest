// Camp → 💬 Chat → Quote of the day: classic sayings in both languages. Chinese classics keep their
// original wording (with an English rendering); the others are well-sourced lines with a Chinese
// translation. Only quotes whose source is known are here (no "attributed to" internet quotes).

export interface Quote {
  /** the language the saying was written in (shown below the translation) */
  orig: "zh" | "en";
  zh: string;
  en: string;
  by: { zh: string; en: string };
}

export const QUOTES: Quote[] = [
  // ---- Chinese classics ----
  {
    orig: "zh",
    zh: "学而时习之，不亦说乎？",
    en: "Is it not a joy to learn something and practise it often?",
    by: { zh: "孔子《论语·学而》", en: "Confucius, The Analects" },
  },
  {
    orig: "zh",
    zh: "温故而知新，可以为师矣。",
    en: "Review the old to discover the new, and you may be a teacher of others.",
    by: { zh: "孔子《论语·为政》", en: "Confucius, The Analects" },
  },
  {
    orig: "zh",
    zh: "工欲善其事，必先利其器。",
    en: "A craftsman who wants to do his work well must first sharpen his tools.",
    by: { zh: "孔子《论语·卫灵公》", en: "Confucius, The Analects" },
  },
  {
    orig: "zh",
    zh: "吾日三省吾身。",
    en: "Every day I examine myself on three counts.",
    by: { zh: "曾子《论语·学而》", en: "Zengzi, The Analects" },
  },
  {
    orig: "zh",
    zh: "士不可以不弘毅，任重而道远。",
    en: "A scholar must be broad-minded and resolute, for the load is heavy and the road is long.",
    by: { zh: "曾子《论语·泰伯》", en: "Zengzi, The Analects" },
  },
  {
    orig: "zh",
    zh: "岁寒，然后知松柏之后凋也。",
    en: "Only when the year turns cold do we see that the pine and cypress are the last to wither.",
    by: { zh: "孔子《论语·子罕》", en: "Confucius, The Analects" },
  },
  {
    orig: "zh",
    zh: "逝者如斯夫！不舍昼夜。",
    en: "Time flows on like this river, never stopping, day or night.",
    by: { zh: "孔子《论语·子罕》", en: "Confucius, The Analects" },
  },
  {
    orig: "zh",
    zh: "见贤思齐焉，见不贤而内自省也。",
    en: "When you meet someone better, try to match them; when you meet someone worse, look within and examine yourself.",
    by: { zh: "孔子《论语·里仁》", en: "Confucius, The Analects" },
  },
  {
    orig: "zh",
    zh: "合抱之木，生于毫末；九层之台，起于累土；千里之行，始于足下。",
    en: "A tree too wide to hug grows from a tiny shoot; a tower of nine storeys rises from a heap of earth; a journey of a thousand li begins beneath your feet.",
    by: { zh: "老子《道德经》第六十四章", en: "Laozi, Tao Te Ching" },
  },
  {
    orig: "zh",
    zh: "知人者智，自知者明。胜人者有力，自胜者强。",
    en: "Knowing others is wisdom; knowing yourself is clarity. Overcoming others takes force; overcoming yourself is true strength.",
    by: { zh: "老子《道德经》第三十三章", en: "Laozi, Tao Te Ching" },
  },
  {
    orig: "zh",
    zh: "天下难事，必作于易；天下大事，必作于细。",
    en: "Hard things must be tackled while they are easy; great things must be built from the small.",
    by: { zh: "老子《道德经》第六十三章", en: "Laozi, Tao Te Ching" },
  },
  {
    orig: "zh",
    zh: "不积跬步，无以至千里；不积小流，无以成江海。",
    en: "Without piling up small steps, you cannot travel a thousand li; without gathering small streams, there can be no rivers or seas.",
    by: { zh: "荀子《劝学》", en: "Xunzi, An Exhortation to Learning" },
  },
  {
    orig: "zh",
    zh: "锲而舍之，朽木不折；锲而不舍，金石可镂。",
    en: "Carve and give up, and even rotten wood won't break; carve and never give up, and even metal and stone can be engraved.",
    by: { zh: "荀子《劝学》", en: "Xunzi, An Exhortation to Learning" },
  },
  {
    orig: "zh",
    zh: "生于忧患，而死于安乐也。",
    en: "We thrive through hardship and perish in comfort.",
    by: { zh: "《孟子·告子下》", en: "Mencius" },
  },
  {
    orig: "zh",
    zh: "天行健，君子以自强不息。",
    en: "Heaven moves with vigour; so the noble person never stops striving to grow stronger.",
    by: { zh: "《周易·乾·象传》", en: "The I Ching (Book of Changes)" },
  },
  {
    orig: "zh",
    zh: "苟日新，日日新，又日新。",
    en: "If you can renew yourself for one day, renew yourself every day, and again the day after.",
    by: { zh: "《礼记·大学》", en: "The Great Learning" },
  },
  {
    orig: "zh",
    zh: "凡事豫则立，不豫则废。",
    en: "Everything succeeds with preparation and fails without it.",
    by: { zh: "《礼记·中庸》", en: "The Doctrine of the Mean" },
  },
  {
    orig: "zh",
    zh: "千丈之堤，以蝼蚁之穴溃。",
    en: "A dyke a thousand zhang long can burst through one ant's hole.",
    by: { zh: "《韩非子·喻老》", en: "Han Feizi" },
  },
  {
    orig: "zh",
    zh: "绳锯木断，水滴石穿。",
    en: "A rope can saw through wood, and dripping water can wear through stone.",
    by: { zh: "罗大经《鹤林玉露》", en: "Luo Dajing, Helin Yulu" },
  },
  {
    orig: "zh",
    zh: "冰冻三尺，非一日之寒。",
    en: "Three feet of ice does not come from one cold day.",
    by: { zh: "俗语", en: "Chinese proverb" },
  },
  {
    orig: "zh",
    zh: "一年之计在于春，一日之计在于晨。",
    en: "The year's plans are made in spring, and the day's in the morning.",
    by: { zh: "《增广贤文》", en: "Zengguang Xianwen" },
  },
  {
    orig: "zh",
    zh: "盛年不重来，一日难再晨。及时当勉励，岁月不待人。",
    en: "Your prime will not come again, and a day has only one morning. Strive while you can: the years wait for no one.",
    by: { zh: "陶渊明《杂诗》", en: "Tao Yuanming, Miscellaneous Poems" },
  },
  {
    orig: "zh",
    zh: "黑发不知勤学早，白首方悔读书迟。",
    en: "While your hair is black you don't see why to study early; once it turns white you regret starting late.",
    by: { zh: "颜真卿《劝学》", en: "Yan Zhenqing, An Exhortation to Learning" },
  },
  {
    orig: "zh",
    zh: "少壮不努力，老大徒伤悲。",
    en: "Make no effort while young and strong, and you will grieve in vain when old.",
    by: { zh: "汉乐府《长歌行》", en: "Han yuefu, A Long Song" },
  },
  {
    orig: "zh",
    zh: "欲穷千里目，更上一层楼。",
    en: "To see a thousand li further, climb one more storey.",
    by: { zh: "王之涣《登鹳雀楼》", en: "Wang Zhihuan, On the Stork Tower" },
  },
  {
    orig: "zh",
    zh: "长风破浪会有时，直挂云帆济沧海。",
    en: "A day will come to ride the long wind and break the waves; then I'll hoist my sail to the clouds and cross the vast sea.",
    by: { zh: "李白《行路难》", en: "Li Bai, The Road Is Hard" },
  },
  {
    orig: "zh",
    zh: "千磨万击还坚劲，任尔东西南北风。",
    en: "Ground and battered a thousand times, it still stands firm, whatever wind blows, east, west, south or north.",
    by: { zh: "郑板桥《竹石》", en: "Zheng Banqiao, Bamboo and Rock" },
  },
  {
    orig: "zh",
    zh: "古之立大事者，不惟有超世之才，亦必有坚忍不拔之志。",
    en: "Those who achieved great things had not only rare talent but also an unshakeable will.",
    by: { zh: "苏轼《晁错论》", en: "Su Shi, On Chao Cuo" },
  },
  {
    orig: "zh",
    zh: "知彼知己者，百战不殆。",
    en: "Know the other side and know yourself, and in a hundred battles you will never be in danger.",
    by: { zh: "《孙子兵法·谋攻》", en: "Sun Tzu, The Art of War" },
  },

  // ---- from elsewhere (English, or the standard English translation) ----
  {
    orig: "en",
    en: "While we are postponing, life speeds by.",
    zh: "我们一再拖延，生命却飞驰而过。",
    by: { en: "Seneca, Letters to Lucilius", zh: "塞涅卡《道德书简》" },
  },
  {
    orig: "en",
    en: "Hold every hour in your grasp.",
    zh: "把握好每一个小时。",
    by: { en: "Seneca, Letters to Lucilius", zh: "塞涅卡《道德书简》" },
  },
  {
    orig: "en",
    en: "It is not that we have a short space of time, but that we waste much of it.",
    zh: "不是我们的时间太短，而是我们浪费了太多。",
    by: { en: "Seneca, On the Shortness of Life", zh: "塞涅卡《论生命之短暂》" },
  },
  {
    orig: "en",
    en: "One swallow does not make a summer, nor does one day.",
    zh: "一只燕子造不成夏天，一天也不行。",
    by: { en: "Aristotle, Nicomachean Ethics", zh: "亚里士多德《尼各马可伦理学》" },
  },
  {
    orig: "en",
    en: "The unexamined life is not worth living.",
    zh: "未经审视的人生不值得过。",
    by: { en: "Socrates, in Plato's Apology", zh: "苏格拉底（柏拉图《申辩篇》）" },
  },
  {
    orig: "en",
    en: "No great thing is produced suddenly, since not even the grape or the fig is.",
    zh: "伟大的事物都不是一下子长成的，就连一串葡萄、一颗无花果也不是。",
    by: { en: "Epictetus, Discourses", zh: "爱比克泰德《论说集》" },
  },
  {
    orig: "en",
    en: "Some things are in our control and others not.",
    zh: "有些事在我们掌控之中，有些则不然。",
    by: { en: "Epictetus, Enchiridion", zh: "爱比克泰德《手册》" },
  },
  {
    orig: "en",
    en: "No longer talk at all about the kind of man that a good man ought to be, but be such.",
    zh: "别再谈论好人应该是什么样子，去做那样的人吧。",
    by: { en: "Marcus Aurelius, Meditations", zh: "马可·奥勒留《沉思录》" },
  },
  {
    orig: "en",
    en: "In the morning when thou risest unwillingly, let this thought be present — I am rising to the work of a human being.",
    zh: "早上不想起床时，就这样想：我起来，是为了做一个人该做的事。",
    by: { en: "Marcus Aurelius, Meditations", zh: "马可·奥勒留《沉思录》" },
  },
  {
    orig: "en",
    en: "I learned that courage was not the absence of fear, but the triumph over it.",
    zh: "我明白了，勇气不是没有恐惧，而是战胜恐惧。",
    by: { en: "Nelson Mandela, Long Walk to Freedom", zh: "曼德拉《漫漫自由路》" },
  },
  {
    orig: "en",
    en: "I have discovered the secret that after climbing a great hill, one only finds that there are many more hills to climb.",
    zh: "我发现了一个秘密：爬过一座大山之后，才知道还有更多的山要爬。",
    by: { en: "Nelson Mandela, Long Walk to Freedom", zh: "曼德拉《漫漫自由路》" },
  },
  {
    orig: "en",
    en: "Early to bed and early to rise, makes a man healthy, wealthy and wise.",
    zh: "早睡早起，使人健康、富有又聪明。",
    by: { en: "Benjamin Franklin, Poor Richard's Almanack", zh: "富兰克林《穷理查年鉴》" },
  },
  {
    orig: "en",
    en: "Life is like riding a bicycle. To keep your balance, you must keep moving.",
    zh: "人生就像骑自行车，要保持平衡，就得不停向前。",
    by: { en: "Albert Einstein, in a letter to his son (1930)", zh: "爱因斯坦（1930年给儿子的信）" },
  },
  {
    orig: "en",
    en: "Slow but steady wins the race.",
    zh: "稳扎稳打，才能赢得比赛。",
    by: { en: "Aesop, The Tortoise and the Hare", zh: "伊索寓言《龟兔赛跑》" },
  },
  {
    orig: "en",
    en: "If I have seen further it is by standing on the shoulders of giants.",
    zh: "如果说我看得更远，那是因为我站在巨人的肩膀上。",
    by: { en: "Isaac Newton, in a letter to Robert Hooke (1676)", zh: "牛顿（1676年给胡克的信）" },
  },
  {
    orig: "en",
    en: "Optimism is the faith that leads to achievement. Nothing can be done without hope and confidence.",
    zh: "乐观是通往成就的信念。没有希望和信心，什么也做不成。",
    by: { en: "Helen Keller, Optimism", zh: "海伦·凯勒《乐观》" },
  },
  {
    orig: "en",
    en: "If you have built castles in the air, your work need not be lost; that is where they should be. Now put the foundations under them.",
    zh: "如果你在空中建了城堡，心血不会白费，城堡本该在那里。现在，给它们打好地基吧。",
    by: { en: "Henry David Thoreau, Walden", zh: "梭罗《瓦尔登湖》" },
  },
];

/** Steps through the list in a shuffled-looking order that still shows every quote once per round. */
export const QUOTE_STRIDE = 17;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** The quote for a game day (the same all day, a different one tomorrow). */
export function quoteOf(date: string, list: Quote[] = QUOTES): Quote {
  const day = Math.round(Date.parse(date + "T00:00:00Z") / 86_400_000);
  const stride = gcd(QUOTE_STRIDE, list.length) === 1 ? QUOTE_STRIDE : 1;
  return list[(((day * stride) % list.length) + list.length) % list.length];
}
