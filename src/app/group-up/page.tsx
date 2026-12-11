import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import Link from "next/link";
/* M10: the game loads as its own chunk via the client-side lazy
   shell (next/dynamic ssr:false must live in a client component). */
import { LazyGroupUpGame as GroupUpGame } from "@/components/site/GameShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Group Up — Daily Word Grouping Game";
const DESCRIPTION = "Play Group Up free: sort 16 words into 4 hidden groups of 4 that share a connection. Four mistakes allowed — one shared puzzle a day, plus endless practice.";

const GAME = getGame("group-up")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/group-up",
  ogImage: "/og/group-up.jpg",
});

const FAQS = [
  {
    q: "How does Group Up work?",
    a: "Sixteen words sit on a grid. Tap four you think share one connection, then submit. A correct group locks in with its colour and the link explained; a wrong group costs one of your four mistakes. Solve all four groups before the mistakes run out.",
  },
  {
    q: "What do the four colours mean?",
    a: "Difficulty. Yellow is the easiest group, then green, then blue, then purple — the narrowest, most specific link of the four. The colours are fixed per puzzle, so your share grid shows which groups you found first.",
  },
  {
    q: "What happens if I use all four mistakes?",
    a: "The round ends and all four groups are revealed with their links, so you still learn the connections. Your daily result is saved either way — solved or not — and a fresh puzzle arrives at local midnight.",
  },
  {
    q: "What does “One away” mean?",
    a: "Three of the four words you submitted belong to one group — only one word is wrong. It is the game's only hint, and it appears only when you are exactly one word off, so treat it as a free clue, not a failure.",
  },
  {
    q: "Is the daily puzzle the same for everyone?",
    a: "Yes. The four groups are drawn from the date, so every player on the same calendar day gets the same sixteen words. No puzzle repeats within the year, and next year's same date deals a different puzzle.",
  },
  {
    q: "Does practice affect my daily result or streak?",
    a: "No. Practice deals random groups, as many rounds as you like, and never touches your daily record or your daily streak. Only finishing the daily puzzle counts toward the streak.",
  },
];

export default function GroupUpPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Group Up",
          slug: "group-up",
          description:
            "A daily word-grouping game: sort 16 words into 4 hidden groups of 4 that share a connection, with 4 mistakes allowed.",
          genre: "Puzzle / Word",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <GroupUpGame />

      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-block rounded-full border border-border bg-card px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Daily word game · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Group Up
          </h1>
          <P>
            Group Up is a daily word-grouping game in the Connections style:
            sixteen words on a grid, <strong>four hidden groups of four</strong>,
            four mistakes allowed. Each group shares one real link — a category,
            a set, a family of things — and at least one word is planted to fit
            two groups at once. One puzzle a day, the same sixteen words for
            every player, plus endless practice that never touches your daily result.
          </P>
        </header>
        <div className="mt-10">
          <AdSlot format="leaderboard" />
        </div>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">What a group is — and what it never is</SectionTitle>
        <P>
          Every group shares one true connection — planets, brass instruments, spices,
          chess pieces, vegetables that grow underground — and when a group locks in,
          the game names the link, so even a wrong guess teaches you something. The
          format comes from the New York Times game Connections, launched in June
          2023; this version is independent and not affiliated with the Times. Like
          the flagship{" "}
          <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
            Krillion Unblocked
          </Link>{" "}
          daily, the puzzle resets at local midnight, and the same sixteen words go
          to everyone that day.
        </P>

        <SectionTitle id="how-to-play">How to play</SectionTitle>
        <ol className="mt-4 max-w-3xl list-decimal space-y-3 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:text-steel">
          <li>
            <strong className="text-foreground">Read the whole grid first.</strong>{" "}
            Sixteen words, four groups of four hiding inside them. Do not tap anything
            until you have read all sixteen — the word that looks obvious in one group
            is often the key to another.
          </li>
          <li>
            <strong className="text-foreground">Tap four words</strong> you think share
            one connection, then press Submit group.
          </li>
          <li>
            <strong className="text-foreground">A correct group locks in</strong> with
            its colour and the link explained — and leaves the grid.
          </li>
          <li>
            <strong className="text-foreground">A wrong group costs a mistake.</strong>{" "}
            You get four. The fourth mistake ends the round and reveals every group.
          </li>
          <li>
            <strong className="text-foreground">Watch for “One away”.</strong> It means
            three of your four belong together — swap just one word and try again.
          </li>
          <li>
            <strong className="text-foreground">Share the grid.</strong> Four coloured
            rows, no words, no spoilers — 🟨🟩🟦🟪 in the order you solved them.
          </li>
          <li>
            <strong className="text-foreground">Warm up in practice.</strong> Random
            groups, endless rounds, no effect on your daily result or streak.
          </li>
        </ol>

        <SectionTitle id="scoring">The four colours, easiest to hardest</SectionTitle>
        <CopyTable
          headers={["Colour", "Difficulty", "What it means"]}
          rows={[
            ["🟨 Yellow", "Easiest", "The most obvious link — start here."],
            ["🟩 Green", "Easy", "Clear once you see it."],
            ["🟦 Blue", "Harder", "A narrower link you have to think for."],
            ["🟪 Purple", "Hardest", "The most specific connection of the four."],
          ]}
        />
        <P>
          There is no points score in Group Up — the result is the grid itself: solved
          in order, with how many of your four mistakes you spent. A clean solve with
          zero mistakes is the perfect game, and the fewest-mistakes win is the
          personal best the game keeps on your device.
        </P>

        <SectionTitle id="tips">Three habits of good groupers</SectionTitle>
        <Tips
          items={[
            {
              title: "Count the candidates",
              body: "If five words could all be fruits, one of them belongs somewhere else — that is the puzzle working as intended. Never submit a group while a fifth candidate is still sitting on the board; work out which word the other groups need first.",
            },
            {
              title: "Say the link out loud",
              body: "Before you submit, name the connection in a sentence: 'these are all brass instruments'. If you cannot finish the sentence, the four words probably do not belong together — no matter how good three of them look.",
            },
            {
              title: "Use the leftover test",
              body: "Once three groups are solved, the last four words are forced — they must be the fourth group. Before spending your last mistake on a guess, check the leftovers: if the eight words remaining cannot split into two clean groups, your earlier guess was wrong somewhere.",
            },
          ]}
        />

        <SectionTitle id="faq">Group Up FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <P>
          Prefer hunting words in a letter grid instead?{" "}
          <Link className="font-semibold text-steel hover:underline" href="/word-hunt">
            Word Hunt
          </Link>{" "}
          deals a fresh 4×4 board every game.
        </P>

        <MoreGames exclude={["group-up"]} />
      </div>
    </>
  );
}
