/**
 * Stories — original articles for the blog.
 * Each story is a list of typed blocks rendered by /stories/[slug].
 * To add a story: copy an object, change the slug/title/blocks.
 */

export type StoryBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "quote"; text: string }
  | { type: "table"; headers: string[]; rows: string[][] };

export interface Story {
  slug: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  readMinutes: number;
  tag: string;
  relatedGame: string;
  excerpt: string;
  blocks: StoryBlock[];
}

export const STORIES: Story[] = [
  {
    slug: "how-to-play-krillion-unblocked",
    title: "How to Play Krillion Unblocked: Rules, Scoring and Tiers",
    description:
      "The complete rulebook for Krillion Unblocked: seven prompts, 25 seconds each, six scoring tiers and the 7,000-metre depth meter explained.",
    date: "2026-10-02",
    readMinutes: 5,
    tag: "Guides",
    relatedGame: "krillion-unblocked",
    excerpt:
      "Seven prompts, 25 seconds each, and one rule that changes everything: the obvious answer is the worst answer. Here is exactly how a dive works.",
    blocks: [
      {
        type: "p",
        text: "Krillion Unblocked is a daily trivia game with the scoring turned upside down: seven open prompts, 25 seconds for each one, and points for the answer almost nobody else gives. Type the first thing that comes to mind and you score 10; type the answer only a handful of players reach and you score 100. This guide is the full rulebook — the timer, the six tiers, the depth meter, Daily versus Unlimited, and what the result screen does and does not reveal.",
      },
      { type: "h2", text: "The rules in five steps" },
      {
        type: "ol",
        items: [
          "A daily dive deals seven prompts, the same seven for everyone playing that day, one at a time. There is no eighth prompt and no choosing your categories — the day decides.",
          "For each prompt you type one single answer: a word or a short phrase, not a list and not a sentence. A prompt that asks you to name a fruit wants one fruit.",
          "You have 25 seconds per prompt. The timer stops the moment you submit, so a fast, confident answer is never punished for being fast. If the clock runs out, the prompt scores zero and the game moves on.",
          "Your answer is scored against the site's answer bank, where every accepted answer carries a popularity score from 1 (almost nobody says it) to 100 (the word that jumps to everyone's mind). Plurals and small spelling slips are forgiven — tomato and tomatoes count as the same answer.",
          "One attempt per day. Finished or not, today's seven answers are locked in, the result screen takes over, and the next dive waits until your local midnight. That single-attempt rule is what makes every submit feel enormous.",
        ],
      },
      { type: "h2", text: "How the scoring tiers work" },
      {
        type: "p",
        text: "Every accepted answer lands in one of six tiers, decided purely by how common it is in the bank. The game never shows you the answer list, so the tiers are your only feedback — and your only map for tomorrow. Here is the full table, exactly as the game scores it:",
      },
      {
        type: "table",
        headers: ["Tier", "How common your answer is", "Points"],
        rows: [
          ["One in a Krillion", "Popularity 1–5 — almost nobody says it", "100"],
          ["Deep Cut", "Popularity 6–15 — a genuinely rare pick", "85"],
          ["Rare", "Popularity 16–30 — nicely uncommon", "60"],
          ["Schooler", "Popularity 31–50 — solid mid-crowd", "30"],
          ["Too Clever", "Popularity 51–70 — more common than you thought", "15"],
          ["Plankton", "Popularity 71–100 — everyone says it", "10"],
          ["No Catch", "Not on the answer board at all", "0"],
        ],
      },
      {
        type: "p",
        text: "Two details are worth burning into memory. First, Too Clever is the tier that stings: it means your answer was on the board but far more popular than you judged it to be. Second, a No Catch scores zero but carries no extra penalty — a brave wrong guess and a blank screen cost exactly the same, so there is never a reason to leave a prompt empty if you have any plausible answer.",
      },
      {
        type: "p",
        text: "Points convert straight into depth at ten metres per point. Seven perfect answers score 700 points and reach the floor at 7,000 metres — the depth the game's name points at. Most good daily dives land somewhere between 1,500 and 4,500 metres, and the animated depth meter fills as your total climbs, so you always know whether you are drifting in the sunlight or brushing the trench.",
      },
      { type: "h2", text: "Daily mode versus Unlimited" },
      {
        type: "p",
        text: "The main page is the Daily: shared prompts, one attempt, a streak that grows when you show up on consecutive days. Unlimited mode uses the same answer bank but feeds you prompt after prompt with no daily lock and no shared puzzle. It is the practice ground — no stakes, no streak on the line, just reps for your rarity instinct. Most players warm up in Unlimited in the morning and take their real dive later in the day.",
      },
      { type: "h2", text: "A simple plan for the 25-second clock" },
      {
        type: "p",
        text: "The clock is generous if you split it on purpose. Spend the first few seconds parking a safe answer in your head — the obvious one, your insurance. Spend the middle of the clock hunting one step sideways from it: a smaller member of the same family, a regional version, an older name. If nothing better arrives by the last five seconds, type the safe answer and bank the points. The players who score zero are almost never the ones who knew too little; they are the ones who spent twenty seconds chasing a perfect answer and left themselves no time to submit a good one.",
      },
      { type: "h2", text: "The result screen and the spoiler rule" },
      {
        type: "p",
        text: "After the seventh answer you get your total, your depth, a tier badge for each prompt and your running streak, plus a share box. The share text is deliberately spoiler-free: it shows coloured squares for your tiers and never reveals a single answer, so posting it cannot ruin the puzzle for a friend who has not played yet. They will know you hit a Deep Cut on prompt four and a No Catch on prompt six, and that is all they will know.",
      },
      { type: "h2", text: "Quick answers to common rule questions" },
      {
        type: "ul",
        items: [
          "Ran out the clock on one prompt? The other six still count. The dive continues.",
          "Typed something with a typo? Light plural and spelling tolerance is applied, but a genuinely different word is a No Catch. Type deliberately.",
          "Changed your mind mid-typing? Nothing is scored until you submit or the timer dies. Clear and retype freely.",
          "Can you play yesterday's dive? Yes — yesterday's seven prompts are playable as a practice round. It never counts toward today's game, your streak or your daily record.",
          "Do Unlimited scores affect the daily? They do not. Daily results and Unlimited bests live in separate slots in your browser.",
        ],
      },
      {
        type: "p",
        text: "That is the complete rulebook. Once you can explain the tier table from memory, the real skill begins: guessing rarity before the badge tells you. The full rules hub collects this page alongside every other game on the site, and if you want the same seven prompts played backwards, Noillirk awaits — there, the most obvious answer on the board is suddenly the best one.",
      },
    ],
  },
  {
    slug: "when-does-krillion-unblocked-reset",
    title: "When Does Krillion Unblocked Reset?",
    description:
      "Krillion Unblocked resets at midnight in your own time zone. Here is why the daily uses your local clock, what happens to streaks, and how the countdown works.",
    date: "2026-10-09",
    readMinutes: 4,
    tag: "Guides",
    relatedGame: "krillion-unblocked",
    excerpt:
      "No server clock, no UTC hand-off: the daily puzzle turns over at midnight on your device. Here is exactly what that means for you and your streak.",
    blocks: [
      {
        type: "p",
        text: "Every daily game on Krillion Unblocked resets at midnight in your own time zone — the midnight on the device in your hand, not a server's midnight and not a fixed hour announced from somewhere else. That one choice shapes when you can take your dive, how your streak survives a holiday, and why a friend overseas is sometimes playing a completely different puzzle. This page spells it out completely.",
      },
      { type: "h2", text: "Your local midnight is the finish line" },
      {
        type: "p",
        text: "Open the daily at 11:58 in the evening and you get today's puzzle; open it at 00:01 and you get tomorrow's. There is no grace period and no overlap — the date on the result screen is the date your device believes it is. The countdown you see after finishing ticks down to the next local midnight, and when it hits zero the new prompts are already waiting. If a friend in another country is excited about a completely different puzzle, this is why: for a few hours each day, you are literally playing different questions.",
      },
      { type: "h2", text: "Reset times around the world" },
      {
        type: "p",
        text: "Because the reset follows your own clock, the local time is the same everywhere — midnight — even though the moment is different. The table below shows what that means in practice:",
      },
      {
        type: "table",
        headers: ["Where you are", "Your daily resets at", "What changes"],
        rows: [
          ["New York", "12:00 a.m. Eastern", "Nothing — your midnight is the reset"],
          ["London", "12:00 a.m. local time", "Nothing — your midnight is the reset"],
          ["Paris", "12:00 a.m. local time", "Nothing — your midnight is the reset"],
          ["Karachi", "12:00 a.m. PKT", "Nothing — your midnight is the reset"],
          ["Tokyo", "12:00 a.m. JST", "Nothing — your midnight is the reset"],
          ["Sydney", "12:00 a.m. local time", "Nothing — your midnight is the reset"],
        ],
      },
      {
        type: "p",
        text: "Compare that with the official Krillion game at krillion.io, which resets once for everyone at midnight Eastern Time — 5:00 a.m. in London, 10:30 a.m. in Karachi, 2:00 p.m. in Tokyo. Our site is independent of krillion.io and runs its own clock: yours. The trade-off is honest — players in different time zones are not always on the same puzzle — and the benefit is that the daily ritual always lands at the end of your day, never in the middle of it.",
      },
      { type: "h2", text: "Why the game uses your own clock" },
      {
        type: "p",
        text: "A daily puzzle is a shared experience, and the cleanest way to share it fairly across the whole planet is to let everyone's own day contain exactly one copy of it. A single global reset time would hand some time zones a fresh puzzle in the middle of their afternoon and a stale one at breakfast. Local resets keep the ritual where it belongs: one dive per day, ending when your day does. The site stores nothing about you on a server — your streak, your scores and the day you last played live in your browser's own storage, which is also why the game keeps working with no account and no sign-in.",
      },
      { type: "h2", text: "Streaks and the midnight race" },
      {
        type: "p",
        text: "A streak counts consecutive calendar days with a completed daily. Finish today and tomorrow's dive extends it; skip a full local day and it resets to zero the next time you play. Because the calendar is local, a late-night dive followed by an early-morning dive can both count on consecutive days even if only six hours of sleep separate them — the streak cares about dates, not hours. Travelling across time zones works the same way: follow the local calendar and the streak follows you.",
      },
      { type: "h2", text: "What resets — and what stays yours" },
      {
        type: "table",
        headers: ["Resets at your midnight", "Stays with you in this browser"],
        rows: [
          ["The seven daily prompts and their attempt", "Your streak count and its history"],
          ["The one-attempt-per-day lock", "Personal bests for every game"],
          ["Today's Word Hunt grid and estimation questions", "Sound and settings preferences"],
          ["The result screen for the finished puzzle", "Unlimited mode progress — it never resets"],
        ],
      },
      { type: "h2", text: "Playing the last minutes right" },
      {
        type: "p",
        text: "Two practical habits fall out of all this. If you have not taken today's dive and midnight is close, take it now: an unfinished puzzle cannot be saved for the morning, and a rushed Plankton still protects a streak. If you have already played, the countdown on the result screen is the honest clock — when it reaches zero, reload and tomorrow is live. Daily games are at their best when the reset feels like a tide coming in: quiet, punctual, and slightly different every single day.",
      },
    ],
  },
  {
    slug: "ten-tips-rarer-answers",
    title: "10 Tips to Find Rarer Answers and Score Higher",
    description:
      "Ten practical habits for hunting One in a Krillion answers: go specific, distrust your first thought, and know when to settle for Plankton.",
    date: "2026-10-16",
    readMinutes: 6,
    tag: "Strategy",
    relatedGame: "krillion-unblocked",
    excerpt:
      "Rarity is a skill, not luck. These ten habits — from going hyper-specific to borrowing from other cuisines — push your daily dive deeper.",
    blocks: [
      {
        type: "p",
        text: "Scoring deep in Krillion Unblocked is not about knowing obscure trivia; it is about knowing how ordinary brains behave — including your own. The answer bank mirrors what a huge crowd says first, so every step below the obvious is a step away from the crowd's instincts. These ten tips are the habits that separate a 1,400-metre diver from a 5,000-metre one, and every one of them can be practised for free in Unlimited mode before you risk a streak.",
      },
      { type: "h2", text: "Ten tips worth drilling" },
      {
        type: "ol",
        items: [
          "Bank a safe answer first, then hunt. The moment a prompt lands, name the obvious answer to yourself and keep it as insurance. It is your fallback: if nothing better comes, typing it in the last few seconds still beats a zero. Good play is not gambling everything on a rare guess — it is hunting from safety.",
          "Distrust your first thought — it is everyone's first thought. The whole game is built on the fact that the first answer arrives in under a second. When a prompt lands, let the obvious answer appear, name it silently, and then deliberately go one level stranger. You are not looking for the answer to the question; you are looking for the answer to what would almost nobody say here?",
          "Go one step sideways, not ten steps away. Rare answers usually sit near the obvious one, not far from it. Think of the second-largest, the older one, the regional one, the one from a different decade. If the prompt is a list you could recite, skip the first three items you would say out loud and start from the fourth.",
          "Trade categories for members. The crowd names categories; deep divers name members. Apple is Plankton territory, while a named variety of apple is a different game entirely. This one mental move — from the general word to a specific example of it — is the single most reliable depth-gainer in the game.",
          "Shop in other cuisines. The biggest free source of rare answers is a food culture that is not yours. Fruit prompts yield rambutan, loquat and feijoa; bread prompts yield lavash and injera. If your pantry has one aisle you never visit, that aisle is a Deep Cut farm.",
          "Borrow a field guide's vocabulary. The crowd says big cat; the diver says ocelot. The crowd says spider; the diver says harvestman. Technical nouns are rarely anyone's first answer, and prompts about animals, plants and weather are where a few precise words pay for themselves across dozens of puzzles.",
          "Respect the Too Clever trap. The tier between Rare and Plankton exists because half of all mistakes are answers that feel obscure but are secretly beloved — a fruit that feels exotic can still sit mid-table. When you are proud of an answer, run the crowd check: picture a hundred people, count who says it. If more than half raise a hand, go stranger.",
          "Know when Plankton is a win. Ten points beat zero, always. If the timer is draining and all you have is a safe on-board answer, submit it instead of an invented one. Champions are not built on glory answers; they are built on never donating a prompt to the void.",
          "Use your own life as an edge. A place you have lived, a subject you studied, a hobby or a job gives you answers that are ordinary to you and uncommon to most players. When a prompt touches one of those areas, trust it and reach for the specific example instead of the textbook one.",
          "Practise in Unlimited, then go dive. Unlimited exists so the daily can stay precious. Twenty prompts in Unlimited, keeping a mental tally of your tier colours, will do more for tomorrow's dive than any list of tips — including this one. The goal is not to memorise answers; it is to calibrate your rarity sense until the badge on the reveal screen stops surprising you.",
        ],
      },
      {
        type: "p",
        text: "None of these require genius — they require letting go of the answer that wants to be typed. That answer has already been typed by a million people, which is exactly why it is worth ten points. Let it go, reach one branch lower, and the depth meter will tell you what the crowd didn't. When you are ready, the daily dive is waiting, and its reversed twin is too: Noillirk flips the whole game so the crowd's first thought becomes the winning one — playing both back to back is the best rarity training there is.",
      },
    ],
  },
  {
    slug: "how-to-play-noillirk",
    title: "How to Play Noillirk: When the Obvious Answer Wins",
    description:
      "Noillirk flips Krillion upside down: the most popular answer scores 100 and the rarest scores 10. Here is the full rulebook for the mirror game.",
    date: "2026-12-10",
    readMinutes: 4,
    tag: "Guides",
    relatedGame: "noillirk",
    excerpt:
      "Everything you learned in Krillion is wrong here — on purpose. In Noillirk the crowd's first thought is the winning answer.",
    blocks: [
      {
        type: "p",
        text: "Noillirk is Krillion spelled backwards, and it plays backwards too. The same seven-prompts-a-day shape, the same 25 seconds per prompt, the same one-attempt-per-day rule — but the scoring is turned inside out. Where Krillion pays 100 points for an answer almost nobody says, Noillirk pays 100 for the answer everybody says. It is a completely different skill wearing a familiar coat, and it is the fastest way to learn how crowds think.",
      },
      { type: "h2", text: "The rules in five steps" },
      {
        type: "ol",
        items: [
          "Each day brings seven prompts, dealt fresh for Noillirk — a different set from Krillion's dive that day, so playing both games never repeats a question.",
          "For each prompt you type one single answer, exactly like Krillion. One word or short phrase, not a list and not a sentence.",
          "You have 25 seconds per prompt. The timer stops the moment you submit; if it runs out, the prompt scores zero and the game moves on.",
          "Your answer is scored against the same answer bank as Krillion, but the tiers are reversed: the most popular answers are worth the most.",
          "One attempt per day, with its own streak in your browser. Finish or fail, today's Noillirk is locked until midnight.",
        ],
      },
      { type: "h2", text: "The reversed scoring tiers" },
      {
        type: "p",
        text: "Every accepted answer maps to one of six tiers, decided purely by how common the answer is in the bank. In Noillirk the crowd favourite is king:",
      },
      {
        type: "table",
        headers: ["Tier", "How common your answer is", "Points"],
        rows: [
          ["Crowd Favourite", "Popularity 71–100 — everyone says it", "100"],
          ["Clever", "Popularity 51–70 — a very popular pick", "85"],
          ["Schooler", "Popularity 31–50 — solid mid-crowd", "60"],
          ["Rare", "Popularity 16–30 — nicely uncommon", "30"],
          ["Deep Cut", "Popularity 6–15 — a genuinely rare pick", "15"],
          ["One in a Krillion", "Popularity 1–5 — almost nobody says it", "10"],
          ["No Catch", "Not on the answer board at all", "0"],
        ],
      },
      {
        type: "p",
        text: "Notice the trap: the tiers that feel like failures in Krillion are the trophies here. A One in a Krillion answer — the rarest thing in the bank — is worth only 10 points in Noillirk, because you outsmarted the crowd when the game wanted you to join it. And a No Catch still scores zero in both games: an answer nobody in the bank said is worthless either way, so wild guesses are punished in the mirror just as they are in the dive.",
      },
      { type: "h2", text: "How to think like the crowd" },
      {
        type: "p",
        text: "Playing Noillirk well means turning off the rarity instinct Krillion trains into you. When a prompt lands, do not reach for the strange answer — reach for the first answer. Picture a hundred people in a room, all asked the same question at the same moment, and type the word you can hear the whole room saying at once. The best Noillirk players are not the most knowledgeable; they are the most honest about what ordinary brains do first. If an answer feels too obvious to be worth typing, it is probably worth 100 points.",
      },
      { type: "h2", text: "Three habits for the mirror game" },
      {
        type: "ul",
        items: [
          "Say your first thought and stop there. The answer that pops into your head instantly is usually everyone's. Overthinking pushes you towards rare picks that score 10 or 15.",
          "Pick the most famous member of the category, not the interesting one. For a capital city, the famous answer wins; the charming small capital loses.",
          "Do not burn the clock hunting for depth. A quick, correct, common answer beats a clever one you never finished typing — and in Noillirk there is no depth to hunt for anyway.",
        ],
      },
      { type: "h2", text: "Noillirk versus Krillion, side by side" },
      {
        type: "table",
        headers: ["", "Krillion", "Noillirk"],
        rows: [
          ["Best answer", "The rarest on the board", "The most popular on the board"],
          ["Worst accepted answer", "The most popular on the board", "The rarest on the board"],
          ["Daily set", "Its own seven prompts", "Its own seven prompts"],
          ["Timer", "25 seconds per prompt", "25 seconds per prompt"],
          ["Streak", "Separate, per game", "Separate, per game"],
        ],
      },
      {
        type: "p",
        text: "Playing both games back to back is the best training either one offers. Krillion teaches you to dodge the crowd; Noillirk teaches you to predict it. Together they build a complete map of how answers are distributed — and the next time a Krillion prompt lands, you will know exactly which answer to avoid, because you just watched it win in Noillirk.",
      },
    ],
  },
  {
    slug: "how-krillion-city-works",
    title: "Krillion City: How the Climb Works",
    description:
      "Krillion City turns your answers into altitude: every point is ten metres, and a perfect day reaches the 7,000-metre summit. Here is the full rulebook.",
    date: "2026-12-10",
    readMinutes: 4,
    tag: "Guides",
    relatedGame: "krillion-city",
    excerpt:
      "Same prompts, same timer, different skyline: in Krillion City every point lifts you ten metres toward a 7,000-metre summit.",
    blocks: [
      {
        type: "p",
        text: "Krillion City takes the dive and points it at the sky. Instead of sinking toward the ocean floor, your answers lift you up a city skyline — and instead of metres of depth, you collect metres of height. The scoring heart is the same as Krillion's: rare answers win, obvious answers barely move you. But the meter on the screen, the goal at the top, and the feeling of the game are entirely its own.",
      },
      { type: "h2", text: "The rules in five steps" },
      {
        type: "ol",
        items: [
          "Each day brings seven prompts, dealt fresh for Krillion City — a different set from Krillion's and Noillirk's sets that day.",
          "For each prompt you type one single answer. One word or short phrase, not a list and not a sentence.",
          "You have 25 seconds per prompt. The timer stops the moment you submit; if it runs out, the prompt scores zero and the climb stalls.",
          "Your answer is scored against the answer bank on the same six tiers as Krillion: the rarer the answer, the more points — and the higher you climb.",
          "One attempt per day, with its own streak in your browser. Finish or fail, today's climb is locked until midnight.",
        ],
      },
      { type: "h2", text: "Points become metres" },
      {
        type: "p",
        text: "Every point you score is worth ten metres of height. The tiers pay exactly what they pay in Krillion — a One in a Krillion answer is 100 points, a Deep Cut is 85, Rare is 60, Schooler is 30, Too Clever is 15 and Plankton is 10 — so the height table writes itself:",
      },
      {
        type: "table",
        headers: ["Tier", "Points", "Height gained"],
        rows: [
          ["One in a Krillion", "100", "1,000 m"],
          ["Deep Cut", "85", "850 m"],
          ["Rare", "60", "600 m"],
          ["Schooler", "30", "300 m"],
          ["Too Clever", "15", "150 m"],
          ["Plankton", "10", "100 m"],
          ["No Catch", "0", "0 m"],
        ],
      },
      {
        type: "p",
        text: "Seven perfect answers score 700 points and reach the summit at exactly 7,000 metres — the same number as the ocean floor in Krillion, pointed the other way. A good daily climb usually lands somewhere between 1,500 and 4,500 metres. The height meter on the screen fills as your total climbs, so you always know whether you are still among the rooftops or brushing the clouds.",
      },
      { type: "h2", text: "What changes between the three answer games" },
      {
        type: "p",
        text: "Krillion, Noillirk and Krillion City share a shape — seven prompts, 25 seconds, one attempt a day — but each one trains a different instinct. Krillion rewards dodging the crowd, Noillirk rewards joining it, and Krillion City rewards the same dodging as Krillion with a different reward on the screen: height instead of depth. The strategy is identical to Krillion's — go specific, distrust your first thought, settle for Plankton rather than a No Catch — but the city skyline makes progress feel like rising, which is why many players find the climb the most satisfying of the three to finish.",
      },
      { type: "h2", text: "The result screen" },
      {
        type: "p",
        text: "After the seventh answer you get your total points, your final height in metres, a tier badge for each prompt and your running streak, plus a share box. The share text shows your height and your tier squares, never a single answer, so posting it cannot spoil the puzzle for a friend who has not played yet. They will know you reached 4,200 metres and hit a Deep Cut on prompt three — and that is all they will know.",
      },
    ],
  },
  {
    slug: "word-hunt-strategy",
    title: "Word Hunt: How to Find More Words in 90 Seconds",
    description:
      "Word Hunt gives you a 4×4 letter grid and 90 seconds. Here is how the grid works, how scoring rewards longer words, and the habits that find more of them.",
    date: "2026-12-10",
    readMinutes: 5,
    tag: "Strategy",
    relatedGame: "word-hunt",
    excerpt:
      "Ninety seconds, sixteen letters, one grid everyone shares. The trick is not speed — it is knowing where words hide.",
    blocks: [
      {
        type: "p",
        text: "Word Hunt is the fastest game on the site and the most honest about what it tests: pattern-spotting under pressure. A fresh 4×4 grid of letters appears, the 90-second timer starts, and every word you can trace through connected letters scores points. There is no trivia, no guessing, no luck — just you, sixteen letters, and a clock. This guide explains the rules precisely, then the habits that turn a frantic ninety seconds into a high-scoring one.",
      },
      { type: "h2", text: "The rules" },
      {
        type: "ul",
        items: [
          "The grid is the same for everyone on the same day, so your score is directly comparable with any friend who plays today.",
          "Words must be at least 3 letters long. Shorter attempts are rejected with a clear message.",
          "Letters must connect — each new letter has to touch the previous one, including diagonally. You cannot jump across the grid, and no tile can be used twice in one word.",
          "A word counts once. Submitting a word you already found is rejected, so there is no farming the same easy word twice.",
          "Only real words count, checked against a built-in dictionary of over 12,000 common English words. An invented string is rejected, even if the letters connect perfectly.",
          "The Qu tile counts as its two letters, so a five-tile path can spell a six-letter word.",
        ],
      },
      { type: "h2", text: "How scoring rewards length" },
      {
        type: "p",
        text: "Points grow faster than word length — one long find is worth a fistful of short ones. That single fact decides how you should play:",
      },
      {
        type: "table",
        headers: ["Word length", "Points", "Worth as many as"],
        rows: [
          ["3 letters", "1", "One 3-letter word"],
          ["4 letters", "2", "Two 3-letter words"],
          ["5 letters", "4", "Four 3-letter words"],
          ["6 letters", "7", "Seven 3-letter words"],
          ["7 letters", "11", "Eleven 3-letter words"],
          ["8+ letters", "15", "Fifteen 3-letter words"],
        ],
      },
      {
        type: "p",
        text: "A seven-letter find pays eleven times what a three-letter find pays, so extending a word you already have is almost always better than starting a new short one. The game descends from Boggle, the 1970s letter-dice game by Allan Turoff — same 4×4 tray, same connected-letter rule — with the dictionary check done instantly instead of by hand.",
      },
      { type: "h2", text: "Five habits that find more words" },
      {
        type: "ol",
        items: [
          "Grow a word instead of restarting it. Find a stem, then check for a longer version of the same word before moving on: STAR can become STARS, STARE, STARED or STARING, and each version scores on its own. English builds words from stems and endings, and one productive cluster can yield a whole family.",
          "Scan for common endings first. Letter groups like -ING, -ED, -ER, -TION and -LY hide inside grids constantly, and spotting the ending first lets you work backwards to the stem. A grid with an I, N and G touching is a word factory.",
          "Hunt the vowels, then the consonants around them. Every word needs a vowel, so start from each vowel on the grid and read the letters touching it in every direction. Words radiate out from vowels.",
          "Bank the short words early, then chase length. Three- and four-letter words are quick wins that build your score and, more importantly, teach you which letter clusters are productive. When the easy words dry up, return to the clusters that already paid off and look for longer versions of the same stems.",
          "Watch the clock in thirds. The first 30 seconds are for scanning and banking; the middle 30 are for the longest words you can build; the last 30 are for one more sweep of the clusters you already know work. Panicking in the final seconds finds nothing — a calm last sweep usually finds one more word.",
        ],
      },
      { type: "h2", text: "After the timer ends" },
      {
        type: "p",
        text: "When the 90 seconds run out, the result screen shows your score, the words you found, your longest word — and how many valid words the grid held in total. That last number is the honest judge of your game: it tells you how much of the grid you actually saw. A score of 12 words on a grid holding 40 is a very different game from 12 words on a grid holding 15. Use it to set tomorrow's target, then come back and beat it.",
      },
      {
        type: "quote",
        text: "The grid rewards the player who reads it like a map, not the one who stares at it like a puzzle.",
      },
    ],
  },
  {
    slug: "whats-your-guess-estimation-tips",
    title: "What's Your Guess: How to Estimate Better",
    description:
      "What's Your Guess scores you on closeness, not correctness: five estimation questions a day. Here is how accuracy is scored and how to guess better.",
    date: "2026-12-10",
    readMinutes: 5,
    tag: "Strategy",
    relatedGame: "whats-your-guess",
    excerpt:
      "Nobody expects the exact number — the game rewards how close you land. Estimation is a learnable skill, and it starts with anchoring.",
    blocks: [
      {
        type: "p",
        text: "What's Your Guess asks five questions a day, and none of them has an answer you are supposed to know. How many of something exist, how tall something is, how long something lasted — the game scores you on closeness, not on knowledge. A guess 10% away from the real answer scores about 90 points; a guess ten times too high scores almost nothing. That makes it the fairest game on the site: everyone is guessing, and the best guessers are the ones with a method.",
      },
      { type: "h2", text: "How scoring works" },
      {
        type: "ul",
        items: [
          "Five estimation questions per day, the same five for everyone that day.",
          "Each question is worth up to 100 points, for a total of 500.",
          "Your points come from accuracy: the closer your guess to the real answer, the more you score.",
          "After each question you see a verdict — for example, how many times too high or too low you were — plus your guess, the real answer and your accuracy percentage.",
          "The result screen shows the per-question breakdown and your total out of 500.",
        ],
      },
      { type: "h2", text: "The Fermi method, in four moves" },
      {
        type: "p",
        text: "This kind of guessing has a name: Fermi estimation, after the physicist Enrico Fermi, who famously estimated the power of the first atomic test from scraps of paper dropped in the blast. The method is four moves, and it works on almost any question the game asks:",
      },
      {
        type: "ol",
        items: [
          "Break the unknown into factors you can estimate. How many piano tuners are in a city? That is (pianos in the city) divided by (pianos one tuner services in a year) — two smaller problems instead of one impossible one.",
          "Anchor every factor to something you know. A city of three million people, about three people per household, one piano in twenty homes — each factor is a rough number you can defend, not a guess from thin air.",
          "Round hard and multiply through. If your inputs could each be 50% off, computing to three decimal places is false precision. One significant figure per factor is enough — the errors partly cancel, and the product usually lands far closer than any single input.",
          "Sanity-check the size of the number, not the digits. Before submitting, ask whether the answer belongs in the tens, the hundreds, the thousands or the millions. Getting the power of ten right is half the points; the exact digits are the other half.",
        ],
      },
      { type: "h2", text: "Four estimation habits" },
      {
        type: "ol",
        items: [
          "Anchor, then adjust. Never guess from nothing. Start from a number you do know — the height of a house, the population of your own city, the length of a football field — and adjust from there. An anchored guess is almost always closer than a number pulled from thin air.",
          "Think in orders of magnitude first. Before choosing a number, decide whether the answer is in the tens, hundreds, thousands or millions. Getting the size of the number right is half the points; the exact digits are the other half.",
          "Use the geometric middle for big unknowns. If you genuinely have no idea whether something is 100 or 10,000, guess around 1,000 rather than the arithmetic middle of 5,050. Estimation errors multiply, so the middle of a range on a multiplying scale is the safest landing spot.",
          "Sanity-check the direction, not just the number. Before submitting, ask: could the real answer be bigger than this, or smaller? Most estimation mistakes are not small misses — they are guesses in the wrong direction entirely, like guessing a river is shorter than a road. A five-second direction check saves more points than any amount of precision.",
        ],
      },
      { type: "h2", text: "What the verdicts teach you" },
      {
        type: "p",
        text: "The per-question verdict is the real lesson of the game. If your guesses keep landing too high, your anchors are too generous; if they keep landing too low, you are underestimating scale. After a week of dailies you will see your own bias in the verdicts — and correcting a bias is worth more than any single lucky guess. The players with the highest averages are not the ones who know the most facts; they are the ones who learned which way they usually miss, and adjusted.",
      },
    ],
  },
  {
    slug: "colour-memory-tips",
    title: "Colour Memory: How to Remember a Colour in 3 Seconds",
    description:
      "Colour Memory shows you a colour for exactly three seconds, then asks you to rebuild it with RGB sliders. Here is how the game works and how to score closer.",
    date: "2026-12-10",
    readMinutes: 4,
    tag: "Strategy",
    relatedGame: "colour-memory",
    excerpt:
      "Three seconds of looking, then the colour is gone. The players who score highest are not the ones with the best eyes — they are the ones with a system.",
    blocks: [
      {
        type: "p",
        text: "Colour Memory is the quietest game on the site and the strangest to practise. Each day brings five rounds: a colour appears for exactly three seconds, vanishes, and you rebuild it with red, green and blue sliders. Your score comes from closeness — the nearer your rebuilt colour to the target, the more points, out of 500 for the day. Nobody can memorise a colour perfectly. But everybody can get systematically closer, and this guide is the system.",
      },
      { type: "h2", text: "The rules" },
      {
        type: "ul",
        items: [
          "Five rounds per day, the same five colours for everyone that day.",
          "Each target colour shows for exactly three seconds, with a visible countdown — no more, no less.",
          "You rebuild it with RGB sliders and submit when you are ready; there is no timer on the rebuilding step.",
          "Each round scores by closeness, up to 100 points, for a total of 500.",
          "After a round is scored you can see the target's hex value alongside your guess, so you can compare numbers as well as eyes.",
        ],
      },
      { type: "h2", text: "Why colour memory is hard" },
      {
        type: "p",
        text: "Humans are excellent at recognising colours and surprisingly poor at remembering them. Put two colours side by side and you can tell apart the tiniest difference — but ask someone to recall the same colour from memory and what comes back is a category, not a value: a green that leans blue, a red that was fairly dark. Memory also drifts toward the typical version of a colour, so greens come back greener and everything comes back a little brighter than it was. The whole game is fought against that drift.",
      },
      { type: "h2", text: "Five ways to hold a colour in your head" },
      {
        type: "ol",
        items: [
          "Name it in words the moment it appears. Deep teal, dusty rose, mustard yellow — a word is far stickier in memory than a raw sensation. The three seconds are for naming, not staring.",
          "Anchor it to a familiar object. That green is a lime, that blue is a summer sky at noon, that red is a post box. Objects carry colour memories your brain already owns; borrowing one is faster than building a new memory from scratch.",
          "Split it into three channels. Ask yourself: how much red is in this? How much green? How much blue? A colour that is mostly red, a little green, almost no blue is three small judgements instead of one impossible one — and each slider gets its own answer.",
          "Judge warmth first, brightness second. Warm or cool is the easiest split to make in three seconds, and it halves the colour space instantly. Then decide light or dark. Only after those two splits should you fine-tune the exact hue.",
          "Use the sliders in the same order every round. Red, then green, then blue — always. A fixed routine means your hands stop thinking about the controls and start thinking about the colour, and the preview updates live as you drag, so you can watch your rebuild approach the memory.",
        ],
      },
      { type: "h2", text: "What the hex value is for" },
      {
        type: "p",
        text: "After each round is scored, the target's hex value appears next to your guess. It is not there to shame you — it is there to teach you. Compare the two sets of numbers and you will see exactly which channel you missed: too much red, not enough blue, brightness right but hue wrong. Over a week of rounds, the pattern in your misses becomes visible, and that pattern is the thing you can actually fix. Colour perception varies between players, which is why the game scores closeness rather than perfection — and why the numbers are the fairest feedback it can give.",
      },
    ],
  },
  {
    slug: "sequence-pattern-tips",
    title: "Sequence: How to Remember Longer Patterns",
    description:
      "Sequence plays a pattern on four coloured pads and asks you to repeat it, one flash longer each round. Here is how chunking and rhythm stretch your memory.",
    date: "2026-12-10",
    readMinutes: 4,
    tag: "Strategy",
    relatedGame: "sequence",
    excerpt:
      "The pattern grows by one flash every round, and your memory does not have to grow with it — you just need a better way to hold it.",
    blocks: [
      {
        type: "p",
        text: "Sequence is the oldest game on the site and the purest memory test in it. Four coloured pads, four tones, one pattern that grows by a single flash every time you repeat it correctly. There is no timer, no daily lock, no luck — just you and a pattern that gets longer until it beats you. Your personal best is the only score that matters, and this guide is about pushing it further than raw memory alone ever could.",
      },
      { type: "h2", text: "The rules" },
      {
        type: "ul",
        items: [
          "Watch the pads flash in order, then tap them back in the same order.",
          "Each correct round adds one more flash to the pattern.",
          "A wrong tap ends the run — the game shows your length and your personal best.",
          "You can also press keys 1–4 on a keyboard to tap the pads.",
          "Sequence is unlimited play: no daily puzzle, no streak, just your best length in this browser.",
        ],
      },
      { type: "h2", text: "Why round seven is the wall" },
      {
        type: "p",
        text: "In a famous 1956 paper, the psychologist George Miller proposed that most people can hold about seven items, plus or minus two, in short-term memory. That is why most players stall around seven or eight flashes: the pattern has grown past what raw memory holds. The way past the wall is not to remember more items — it is to make each item bigger, so that twelve flashes fit into the same space as six.",
      },
      { type: "h2", text: "Four memory techniques that actually work" },
      {
        type: "ol",
        items: [
          "Chunk the pattern into groups. Nobody remembers twelve separate flashes; everybody remembers three groups of four. As the pattern plays, silently group it — blue-green, pink-gold, blue-pink — and recall the groups one at a time instead of the whole string. This is exactly how people remember long phone numbers: not as ten digits, but as a few groups.",
          "Say the colours out loud as they flash. Speaking turns a visual memory into a spoken one, and two memories are harder to lose than one. Even whispering the colour names under your breath adds a full round or two to most players' best.",
          "Feel the rhythm, not just the order. Patterns have a beat — a long-short-long shape that your body remembers even when your eyes forget. Tap along with the playback in your head and the rhythm carries the order with it. Each pad also has its own tone, so the pattern can be heard as a short melody instead of a list.",
          "Anchor the start. The first three flashes are the ones you will forget first, because everything after them pushes them out. Lock the opening group in before the pattern gets long — repeat it to yourself once while the later flashes are still playing.",
        ],
      },
      { type: "h2", text: "How to practise" },
      {
        type: "p",
        text: "The best practice is short and frequent, not long and rare. Three runs a day, a few minutes apart, will move your personal best faster than one marathon session — memory consolidates between attempts, not during them. And when a run ends, notice where it ended: if you always fail around length eight, your chunking is breaking at the second group, and that is the exact skill to drill. The number on the screen is honest; the pattern is beatable; the only question is which technique gets you one flash further tomorrow.",
      },
    ],
  },
  {
    slug: "how-streaks-work",
    title: "How Streaks Work (and How to Keep Yours Alive)",
    description:
      "A streak counts consecutive days you finished a daily game — and it lives entirely in your browser. Here is how it is counted and what breaks it.",
    date: "2026-12-10",
    readMinutes: 4,
    tag: "Guides",
    relatedGame: "krillion-unblocked",
    excerpt:
      "A streak is just a number in your browser — but it is the number that gets you to play tomorrow. Here is how it is counted and what can break it.",
    blocks: [
      {
        type: "p",
        text: "Streaks are the quiet engine of every daily game on this site. Nobody pays you for a streak, and no leaderboard will ever see it — it lives in your own browser, on your own device, and it exists for exactly one reason: to make tomorrow's game feel like something you owe yourself. This page explains precisely how streaks are counted, what breaks one, and the small habits that keep one alive for months.",
      },
      { type: "h2", text: "How a streak is counted" },
      {
        type: "ul",
        items: [
          "A streak counts consecutive calendar days on which you finished a daily game — one game, one streak.",
          "Each of the daily games keeps its own streak: Krillion, Noillirk, Krillion City, Word Hunt, What's Your Guess and Colour Memory all count separately.",
          "The calendar is your local calendar. Finish today and tomorrow's game extends it; skip a full local day and the streak resets to zero the next time you play.",
          "A late-night game followed by an early-morning game can both count on consecutive days even if only a few hours separate them — the streak cares about dates, not hours.",
          "Unlimited modes never touch a streak. Practise as much as you like in Unlimited; only the daily counts.",
        ],
      },
      { type: "h2", text: "Why streaks work on your brain" },
      {
        type: "p",
        text: "Streaks run on loss aversion: behavioural economists found that people feel the pain of losing something roughly twice as intensely as the pleasure of gaining something of equal value. A 47-day streak stops being a number and starts feeling like an asset you already own, so breaking it registers as a loss. Duolingo built its whole retention strategy on that wiring, and daily puzzle games rely on the same mechanism. The streak is not the reward; it is the guardrail that makes the daily habit enforce itself.",
      },
      { type: "h2", text: "What breaks a streak" },
      {
        type: "p",
        text: "Exactly two things break a streak: skipping a full local day, and clearing your browser's storage. The first is the honest one — the game is a daily ritual, and a missed day is a missed day. The second is the one that catches people by surprise: your streak, your scores and your personal bests all live in your browser's own storage, not on any server, because the site has no accounts. Clear the site's data, switch to a browser you never played in, or move to a new device, and the streak starts from zero — not because the game punished you, but because the number was never anywhere else.",
      },
      { type: "h2", text: "Three habits that protect a streak" },
      {
        type: "ol",
        items: [
          "Play at the same time every day. A fixed slot — breakfast, the commute, the last ten minutes before bed — turns the daily into a habit instead of a decision, and habits do not get forgotten. This is habit stacking: attach the game to something you already do every day, and you stop relying on memory or motivation entirely.",
          "Play in the morning, not at night. Streak breaks cluster around late-evening forgetfulness, exhaustion, or falling asleep before finishing. Morning play removes a whole category of failure: you cannot forget at 11 p.m. what you already did at 8 a.m.",
          "Keep one browser for your games. Your streak lives in the browser you played in. If you sometimes play on your phone and sometimes on your laptop, pick one as your home for the dailies and keep the other for Unlimited practice.",
        ],
      },
      { type: "h2", text: "Streaks, honestly" },
      {
        type: "p",
        text: "A long streak is not proof of skill — it is proof of showing up. The players with the longest streaks are not the ones with the deepest dives; they are the ones who never let a day pass without opening the game. That is the whole point. The streak is not a score to chase; it is a record of the days you kept a small promise to yourself. Guard it like one, and when it eventually breaks — and every streak breaks eventually — start the next one the same day, without a ceremony.",
      },
    ],
  },
  {
    slug: "playing-with-friends-and-family",
    title: "Playing Krillion Unblocked With Friends and Family",
    description:
      "Krillion Unblocked is better shared: pass-and-play on one device, spoiler-free sharing and a daily puzzle the whole family can argue about.",
    date: "2026-12-10",
    readMinutes: 5,
    tag: "Guides",
    relatedGame: "krillion-unblocked",
    excerpt:
      "One device, two players, seven prompts — and a share box that never spoils the puzzle. Here is how to make the daily games a shared ritual.",
    blocks: [
      {
        type: "p",
        text: "Daily puzzle games look like solo games, but they are at their best when they are shared. The same seven prompts, the same 25 seconds, the same argument about whether the obvious answer is a trap or a gift — and then the reveal, where one of you was right and the other was Plankton. This guide covers every way to play Krillion Unblocked with other people, from two players on one phone to a whole family spread across three time zones.",
      },
      { type: "h2", text: "Pass-and-play on one device" },
      {
        type: "p",
        text: "The three answer games — Krillion, Noillirk and Krillion City — have a pass-and-play mode: two players take turns on the same device, each with their own score, and the game keeps the turns honest. It is the simplest way to settle an argument about who really understands the crowd. One practical note: the daily attempt still belongs to the device, so pass-and-play is a friendly match on top of the day's puzzle, not a second attempt at it. The relaxed mode is the other half of the same idea — it switches the timer off entirely, so a new player can learn the game without the clock, and a younger player can play at their own speed.",
      },
      { type: "h2", text: "Sharing without spoiling" },
      {
        type: "p",
        text: "Every game on the site has a share box, and every share is deliberately spoiler-free: coloured squares for your tiers and your score, never a single answer. That design is what makes the daily a group activity. Post your result in the family chat and nobody's puzzle is ruined — they will know you hit a Deep Cut on prompt four and a No Catch on prompt six, and that is all they will know. The same share can go to WhatsApp in one tap, or be saved as an image. If you play with friends, agree on one rule before anyone shares: scores first, answers never — the puzzle is only fair while nobody has seen it.",
      },
      { type: "h2", text: "Run a weekly league, on paper" },
      {
        type: "p",
        text: "One day's dive is mostly luck; a week's worth of scores shows who really reads the crowd. The simplest league needs nothing but a group chat and a notebook: each day, first place takes 3 points, second takes 2, third takes 1, and everyone who played takes part. Add the week up on Sunday. The same 3-2-1 shape works for every game on the site, and because everyone pastes the same spoiler-free share text, nobody's puzzle is ruined by seeing the board early.",
      },
      { type: "h2", text: "The daily as a family ritual" },
      {
        type: "ul",
        items: [
          "Pick one game as the family game. Krillion is the natural choice — seven prompts, one shared puzzle, and a result everyone can compare.",
          "Play at the same time if you can, or compare results at dinner. The conversation is the point: defending an answer you were sure about is half the fun.",
          "Let younger players use relaxed mode. The timer is the hardest part of the game for a new player; with it off, the game becomes a thinking game instead of a racing game.",
          "Keep a weekly tally, not a daily one. One day's dive is mostly luck; a week's worth of scores shows who really reads the crowd.",
          "Use the games as a classroom warm-up. A daily puzzle takes five minutes, needs no account and nothing to set up, and starts a real discussion about how people think — which is why teachers run it as a warm-up with a class.",
        ],
      },
      { type: "h2", text: "Playing across time zones" },
      {
        type: "p",
        text: "Because each daily resets at the player's own local midnight, friends in different countries are sometimes playing different puzzles on the same day. That is not a bug — it is a feature for groups spread across the world. Agree on a shared window: the hours when everyone's local day overlaps are the hours when everyone is playing the same seven prompts. And when the overlap is gone, the next day's puzzle is already waiting for the early time zones first — Sydney always gets tomorrow before London does.",
      },
      {
        type: "quote",
        text: "The best daily puzzle is the one you argue about afterwards — and the argument is only fair if nobody saw the answers first.",
      },
    ],
  },
];
