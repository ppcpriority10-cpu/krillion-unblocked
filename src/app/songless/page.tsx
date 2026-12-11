import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
/* Round-2 audit F2: the ready screen renders as a static SSR
   shell (title = LCP element) and the game mounts invisibly behind
   it until its chunk loads. */
import { SonglessGameShell as SonglessGame } from "@/components/site/ReadyShell";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, MoreGames, P, SectionTitle, Tips } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd, videoGameJsonLd } from "@/lib/schema";
import { getGame } from "@/data/games";

const TITLE = "Songless — Guess the Song from 0.1 Seconds";
const DESCRIPTION = "Play Songless free: name 5 songs from the shortest clip you dare. 0.1 seconds is worth 10,000 points — the more you hear, the less it's worth.";

const GAME = getGame("songless")!;

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/songless",
  ogImage: "/og/songless.jpg",
});

const FAQS = [
  {
    q: "Is Songless free to play?",
    a: "Yes. There is no account, no download and no paywall — open the page and play. Your best run is stored on your own device, and runs are unlimited.",
  },
  {
    q: "Where do the song clips come from?",
    a: "Every clip is a 30-second preview provided by Apple through the iTunes Search API — the same short previews you hear when browsing songs in the iTunes Store. No audio files are stored on this site; your browser fetches each preview directly from Apple when you play.",
  },
  {
    q: "How does Songless scoring work?",
    a: "Each song is worth up to 10,000 points, so a run of 5 songs is out of 50,000. The value falls the more audio you play: 0.1 seconds is worth 10,000, half a second 7,388, one second 6,417, three seconds 5,093, ten seconds 4,006, and the full 30 seconds 3,500. Dragging the scrubber is free — only playing a longer length costs points.",
  },
  {
    q: "What happens if I guess wrong?",
    a: "A wrong guess costs 500 points and that title is crossed out so you cannot pick it again — but you get unlimited guesses and the song keeps playing. If you give up entirely, Skip ends the song, shows the answer and scores 0 for that song.",
  },
  {
    q: "How many songs are in a run, and do they get harder?",
    a: "Five songs per run, in rising difficulty: Easy, Medium, Hard, Expert, then Brutal. The first song is one of the most familiar hits in the library; the last is a famous song whose opening seconds are much harder to place. Recently played songs are held back so back-to-back runs feel fresh.",
  },
  {
    q: "What if a song's clip won't load?",
    a: "The game needs an internet connection to fetch previews from Apple. If one clip cannot be fetched, Songless quietly deals another song from the same difficulty tier instead — the run never breaks. If the clips keep failing, the run switches to a clue round instead: you get the song's year, style and first letters, and pick it from four options. A clue round is worth up to 2,500 points — always less than naming it from the clip — and you can try the sound again from any clue round.",
  },
];

export default function SonglessPage() {
  return (
    <>
      <JsonLd
        data={videoGameJsonLd({
          name: "Songless",
          slug: "songless",
          description:
            "A music guessing game: name 5 songs from the shortest clip you dare. 0.1 seconds is worth 10,000 points; the more audio you play, the less each song is worth. No timer, unlimited runs.",
          genre: "Music / Trivia",
        })}
      />
      <JsonLd data={faqJsonLd(FAQS)} />

      {/* game first — full-bleed, playdaily style */}
      <SonglessGame />

      <div className="site-theme min-h-full">
      {/* ad placeholder directly below the game — static empty box,
          no scripts, no tracking */}
      <div className="mx-auto max-w-5xl px-4 pt-5">
        <AdSlot format="leaderboard" />
      </div>
      <div className="ku-page-enter mx-auto max-w-5xl px-4 pb-10">
        <header className="mx-auto max-w-3xl pt-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-steel" style={{ background: `color-mix(in srgb, ${GAME.accent} 12%, transparent)` }}>
            {GAME.mark} · Music guessing game · Free
          </p>
          <h1 className="mt-3 ku-h1">
            Songless
          </h1>
          <P>
            Songless is a music guessing game that asks how little of a song you
            need to name it. Every song starts with just 0.1 seconds of audio — a
            single blip worth <strong>10,000 points</strong>. Drag the scrubber for
            free, but every second you actually play costs points, a wrong guess
            costs 500, and skipping scores nothing. Five songs, Easy to Brutal,
            no timer, unlimited runs.
          </P>
        </header>

        {/* about the game — moved under the board */}
        <SectionTitle id="about">Name it from a blip</SectionTitle>
        <P>
          Songless is a music guessing game built around one delicious tension:{" "}
          <strong>the less you hear, the more the song is worth.</strong> Each run deals
          five songs from a library of 595 well-known tracks, starting easy and ending
          brutal. You press play on a tenth of a second and decide — do you trust your
          ear, or do you buy another second and watch the points melt away?
        </P>
        <P>
          The clips are 30-second previews from Apple / iTunes, fetched by your browser
          as you play. Nothing is downloaded or stored, and every run is different:
          songs you just heard are held back so the next run feels fresh. Your best run
          is saved on your own device, and the share button copies a spoiler-free result
          — your score and title, never the answers. The classic Heardle, from 2022,
          gives you six guesses and a fixed ladder of 1, 2, 4, 7, 11 and 16 seconds;
          Songless flips it — unlimited guesses, no ladder, and a points curve that
          charges you for every second you play.
        </P>

        {/* how to play */}
        <SectionTitle id="how-to-play">How to play Songless</SectionTitle>
        <P>A full run takes about five minutes. Here is how a round works, step by step:</P>
        <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          <li>
            <strong className="text-ink">1. Start a run.</strong> Press the button on
            the game card. You get five songs, in rising difficulty from Easy to
            Brutal. Turn your sound on — headphones help.
          </li>
          <li>
            <strong className="text-ink">2. Play the blip.</strong> Each song starts
            with only the first 0.1 seconds unlocked. Press Play to hear it. If you
            know it already, that is 10,000 points.
          </li>
          <li>
            <strong className="text-ink">3. Buy more audio — carefully.</strong> Drag
            the scrubber along the waveform, tap a quick-jump button (0.1s, 0.5s, 1s,
            3s) or press +1s. Dragging is free; only <em>playing</em> a longer length
            costs points. Once a length is played it is paid for and replays free, and
            dragging back never refunds points.
          </li>
          <li>
            <strong className="text-ink">4. Name the song.</strong> Type the title or
            artist in the search box and pick the song from the narrowing list. From a
            few letters of an artist&apos;s name, you will see that artist&apos;s songs
            in the library. A wrong guess costs 500 points and crosses that title out —
            but guesses are unlimited, so a hunch is cheap.
          </li>
          <li>
            <strong className="text-ink">5. Stuck? Skip.</strong> Skip ends the song,
            shows the answer and scores 0 for that song. After a correct guess or a
            skip you can play the full 30-second clip before moving on.
          </li>
          <li>
            <strong className="text-ink">6. Collect your title.</strong> After the
            fifth song the results screen shows your total out of 50,000, a title from
            Shower Singer to Music Genius, and a per-song breakdown. Press Play Again
            for a fresh run — there is no daily limit.
          </li>
        </ol>

        {/* scoring */}
        <SectionTitle id="scoring">Scoring: less audio, more points</SectionTitle>
        <P>
          A song&apos;s value falls on a logarithmic curve as you play more of the
          clip — steepest at the very start, where the difference between 0.1 seconds
          and half a second is worth over 2,600 points. The screen always shows what
          the song is worth now, and what it would be worth if you played the length
          you are dragging to.
        </P>
        <CopyTable
          headers={["Clip length played", "Points if you name it"]}
          rows={[
            ["0.1 seconds", "10,000"],
            ["0.5 seconds", "7,388"],
            ["1 second", "6,417"],
            ["3 seconds", "5,093"],
            ["10 seconds", "4,006"],
            ["Full 30 seconds", "3,500"],
            ["Each wrong guess", "−500"],
            ["Skip a song", "0"],
          ]}
        />
        <P>
          Wrong guesses can take a song down to 0, but never below it. Run-end titles
          are awarded on your total: 45,000+ Music Genius, 35,000+ Music Expert,
          25,000+ Music Buff, 15,000+ Radio Regular, above 0 Shower Singer, and exactly
          0 Silence Enjoyer.
        </P>

        {/* tips */}
        <SectionTitle id="tips">Six tips to score higher in Songless</SectionTitle>
        <Tips
          items={[
            {
              title: "Train your ear on the first sound",
              body: "The game only ever plays from the start of the clip, so the opening drum hit, guitar chord or synth stab is the whole puzzle. Replay 0.1s a few times — it is free once paid for — and listen for the instrument before the melody. After five runs your ear for opening seconds will be noticeably sharper.",
            },
            {
              title: "Guess early — a wrong guess only costs 500",
              body: "Sitting on a hunch while you buy another second costs far more than a wrong guess does. If a song is 80% in your head, name it: the penalty is small and the song continues either way.",
            },
            {
              title: "Drag free, play deliberately",
              body: "The scrubber costs nothing to move, so plan your length before you press play. The jump from 0.1s to 0.5s is the most expensive one in the game — make sure you need it.",
            },
            {
              title: "Use the artist search as a memory jog",
              body: "If you know the voice but not the title, type the artist's name — the list shows that artist's songs in the library, and seeing the right title often unlocks the memory.",
            },
            {
              title: "Save your seconds for the Brutal song",
              body: "The first two songs are the most familiar hits in the library, so be brave there and bank the points. The fifth song is where buying 3 or even 10 seconds is usually the right call.",
            },
            {
              title: "Skip is cheaper than a blind guess spree",
              body: "Guesses are unlimited, but every wrong one is still −500, and five wild guesses cost more than the song is worth at 30 seconds. If nothing comes to mind after 3 seconds, take the 0 and save your run for the next song.",
            },
          ]}
        />

        {/* faq */}
        <SectionTitle id="faq">Songless FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <MoreGames exclude={["songless"]} />
      </div>
      </div>
    </>
  );
}
