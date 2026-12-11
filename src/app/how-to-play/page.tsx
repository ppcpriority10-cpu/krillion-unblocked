import type { Metadata } from "next";
import Link from "next/link";
import { AdSlot } from "@/components/site/AdSlot";
import { CopyTable, Faq, P, SectionTitle } from "@/components/site/Copy";
import { JsonLd } from "@/components/site/JsonLd";
import { faqJsonLd } from "@/lib/schema";
import { SITE } from "@/lib/site";

const TITLE = "How to Play Krillion Unblocked — Rules for All 20 Games";
const DESCRIPTION = "The combined rulebook for all twenty Krillion Unblocked games: daily dives, unlimited practice, scoring tiers and shared rules.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/how-to-play" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/how-to-play`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

const FAQS = [
  {
    q: "Do I need an account to play any of the games?",
    a: "No. Every game on Krillion Unblocked runs in your browser with no sign-up. Scores, streaks and bests are stored in your device's local storage, so your history follows the browser you play in.",
  },
  {
    q: "Do all games reset at midnight?",
    a: "The nine dailies (Krillion, Noillirk, Krillion City, Word Hunt, What's Your Guess?, Colour Memory, Group Up, True or False, Otto) reset at midnight in your own time zone. The other eleven games are unlimited and never reset.",
  },
  {
    q: "Can I play the dailies more than once a day?",
    a: "One attempt per daily game per day. Unlimited mode of the flagship answer game exists precisely for when you want more — it has no daily lock, no streak effect, and the same six tiers as the daily dive.",
  },
  {
    q: "Are the daily puzzles the same for everyone?",
    a: "Yes. Prompts, grids, questions and colours are drawn with a date seed, so every player on the same calendar day gets identical content. Comparing results is the whole fun.",
  },
  {
    q: "Which game should I start with?",
    a: "Krillion Unblocked — it is the flagship and the shortest to learn. Then try Noillirk the same day for a fresh set of seven with flipped rules.",
  },
  {
    q: "Do the games work on phones and school computers?",
    a: "Yes — every game is built mobile-first and runs in any modern browser. No downloads, no plugins. Always follow your school or workplace network policies.",
  },
];

export default function HowToPlayPage() {
  return (
    <>
      <JsonLd data={faqJsonLd(FAQS)} />
      <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
        <header className="max-w-3xl">
          <p className="ku-eyebrow">
            Rules &amp; guides
          </p>
          <h1 className="mt-3 ku-h1">
            How to Play Krillion Unblocked — Rules for All 20 Games
          </h1>
          <P>
            This is the combined rulebook for Krillion Unblocked: twenty free browser games,
            nine daily and eleven unlimited, all playable with no login and no download. The
            flagship{" "}
            <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
              daily dive
            </Link>{" "}
            deals seven prompts, 25 seconds each, from a 7,704-prompt bank across nine
            categories, and the rarest answer scores most. Unsure whether an answer is
            rare or merely feels clever? Test it in the{" "}
            <Link className="font-semibold text-steel hover:underline" href="/rarity-checker">
              Rarity Checker
            </Link>{" "}
            before the daily counts. Below, each game gets its own section — the rule in
            one paragraph, the scoring in one table, and a link to the full guide on its
            own page.
          </P>
        </header>

        {/* Daily vs Unlimited */}
        <SectionTitle id="daily-vs-unlimited">Daily games vs unlimited games</SectionTitle>
        <CopyTable
          headers={["", "Daily games", "Unlimited games"]}
          rows={[
            ["How often", "One attempt a day, reset at local midnight", "Play as often as you like, no lock"],
            ["What changes", "Same puzzle for everyone that day", "Fresh content every run"],
            ["Scoring", "Counts toward streaks and daily records", "Practice only — builds skill, not streaks"],
            ["Examples", "Krillion, Noillirk, Krillion City, Word Hunt, Otto", "Unlimited, Noillirk Unlimited, Sequence, Tile Fit"],
          ]}
        />

        {/* Krillion */}
        <SectionTitle id="krillion">1. Krillion Unblocked — the daily dive</SectionTitle>
        <P>
          Seven prompts, 25 seconds each, one typed answer per prompt, one attempt per day.
          Answers are scored against a fixed survey-style bank by popularity:{" "}
          <strong>the rarer your answer, the more it scores.</strong> Each point is ten
          metres of depth; 700 points reaches the 7,000 m trench floor. The descent itself
          is the scoreboard: under 200 points you are still in the sunlit shallows, past
          300 you are in the twilight, past 500 in the midnight dark, and only a near-perfect
          dive reaches the hadal trench at 7,000 m.
        </P>
        <CopyTable
          headers={["Tier", "Answer popularity", "Points"]}
          rows={[
            ["One in a Krillion", "1–5 (almost unique)", "100"],
            ["Deep Cut", "6–15", "85"],
            ["Rare", "16–30", "60"],
            ["Schooler", "31–50", "30"],
            ["Too Clever", "51–70", "15"],
            ["Plankton", "71–100 (everyone says it)", "10"],
            ["No Catch", "Not on the board", "0"],
          ]}
        />
        <P>
          The method that works: list three valid answers in your head before you commit,
          then throw the first two away — the first is the crowd&apos;s answer and the
          second is the clever dodge a whole school of players had too. Go specific, then
          go sideways: a small island capital beats a famous one, and an answer from
          another country beats one from your own. Full guide, tips and FAQ live on the{" "}
          <Link className="font-semibold text-steel hover:underline" href="/krillion-unblocked">
            Krillion Unblocked page
          </Link>
          . Unlimited practice runs at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/unlimited">
            /unlimited
          </Link>{" "}
          with no daily lock.
        </P>

        {/* Noillirk */}
        <SectionTitle id="noillirk">2. Noillirk — the reversed climb</SectionTitle>
        <P>
          Seven fresh daily prompts of its own, with the scoring flipped:{" "}
          <strong>the most popular answer wins.</strong> Crowd Favourite (popularity 90–100)
          scores 100, then Headline Act 85, Open Skies 60, Gentle Breeze 30, Drifting Cloud
          15, Faint Whisper 10, No Catch 0. Points become altitude — 7,000 m at a perfect
          game. The thinking flips too: ask what your least trivia-obsessed friend would
          say first, not what you know best. Play it at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/noillirk">
            /noillirk
          </Link>
          .
        </P>

        {/* Word Hunt */}
        <SectionTitle id="word-hunt">3. Word Hunt — the 4×4 grid</SectionTitle>
        <P>
          You get a 4×4 letter grid and 90 seconds. Chain horizontally, vertically or
          diagonally adjacent letters into words of three or more letters; each tile can be
          used once per word. Tap tiles or simply type on a keyboard — the game finds the
          path for you. Score by length:
        </P>
        <CopyTable
          headers={["Length", "3", "4", "5", "6", "7", "8+"]}
          rows={[["Points", "1", "2", "4", "7", "11", "15"]]}
        />
        <P>
          The dictionary holds over 12,000 common English words (Qu counts as its two
          letters). Chain by morpheme: STAR becomes STARS, STARE and STARED, and
          endings like -ED, -ER and -ING turn one find into three. The daily grid is identical for everyone, and the post-game report tells
          you how many words were hiding. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/word-hunt">
            /word-hunt
          </Link>
          .
        </P>

        {/* Guess */}
        <SectionTitle id="whats-your-guess">4. What&apos;s Your Guess? — estimation</SectionTitle>
        <P>
          Five estimation questions a day. Type one number per question; your accuracy —
          min(guess, truth) ÷ max(guess, truth) — becomes your points out of 100 each, 500
          total. For example, if the real answer is 200 and you guess 160, you are 160 ÷ 200
          = 80% accurate, so that question scores 80 — an exact guess scores the full 100.
          The real answer, your accuracy bar and a one-line explanation appear after
          every question. Anchor on powers of ten first — 8 billion people, 40,000 km
          around the Earth, 31.5 million seconds in a year — then narrow from there. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/whats-your-guess">
            /whats-your-guess
          </Link>
          .
        </P>

        {/* Colour Memory */}
        <SectionTitle id="colour-memory">5. Colour Memory — match the shade</SectionTitle>
        <P>
          A colour is shown for three seconds, then hidden. Recreate it with red, green and
          blue sliders (0–255 each) and lock in. Name the colour in words before you touch
          a slider — a blue that leans green — then set hue first, lightness second,
          saturation last. Your round score is the match percentage
          across the RGB cube — 100% is a perfect recreation. Five rounds a day, 500 points
          maximum. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/colour-memory">
            /colour-memory
          </Link>
          .
        </P>

        {/* Sequence */}
        <SectionTitle id="sequence">6. Sequence — the memory ladder</SectionTitle>
        <P>
          Four pads flash a pattern; echo it back in order and it grows by one step, with
          playback speeding up as you climb. One wrong press ends the run, and your score is
          the longest sequence you fully repeated. Unlimited play, personal best stored
          locally, numbered pads so you can memorise patterns as digit strings. Chunk
          the pattern into groups of three or four, and hum the tones back as a melody
          instead of reciting colours. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/sequence">
            /sequence
          </Link>
          .
        </P>

        {/* Krillion City */}
        <SectionTitle id="krillion-city">7. Krillion City — the climb up</SectionTitle>
        <P>
          Seven fresh daily prompts of its own, with the same
          rule: <strong>the rarer your answer, the more it scores.</strong> The six scoring
          tiers are identical — only the direction changes. Each point is ten metres of
          height instead of depth, so 700 points lifts you to the 7,000 m top of the
          skyline — past the rooftops, through the clouds, and out to the edge of space. Play it at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/krillion-city">
            /krillion-city
          </Link>
          .
        </P>

        {/* Color Logo */}
        <SectionTitle id="color-logo">8. Color Logo — rebuild the brand colour</SectionTitle>
        <P>
          A famous logo is shown with one part recoloured wrong. Rebuild the brand&apos;s
          true colour with three sliders — hue, saturation, brightness — and lock in. Set
          the hue first: everyone knows the brand is red, almost nobody knows which red. Each
          logo is scored out of 10 by how close your colour is to the real one (CIEDE2000,
          the standard measure of how different two colours look); a round is 3 logos for
          30 points. The library holds 164 famous logos, and rounds are unlimited. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/color-logo">
            /color-logo
          </Link>
          .
        </P>

        {/* Tipping Point */}
        <SectionTitle id="tipping-point">9. Tipping Point — find the balance point</SectionTitle>
        <P>
          Every object has one spot where it balances on a point — almost never the middle.
          Slide the object over the fulcrum and test it: the heavy end pulls the balance
          point toward it, so a hammer balances near its head, never its middle. While the true balance point sits
          over the flat top the object stands, and the top narrows with every test until it
          tips. Each round is scored out of 100 by how far your pivot was from the true
          balance point, and rounds are weighted ×1, ×1, ×2, ×3, ×3 — a perfect run is
          1,000 points. After each round the ghost reveal shows the true balance point, so
          you learn fast. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/tipping-point">
            /tipping-point
          </Link>
          .
        </P>

        {/* Group Up */}
        <SectionTitle id="group-up">10. Group Up — sort sixteen words into four groups</SectionTitle>
        <P>
          Sixteen words sit on a grid. Tap four you think share one connection, then
          submit: a correct group locks in with its colour and the link explained, a wrong
          group costs one of your four mistakes. Groups are coloured by difficulty — yellow
          easiest, then green, then blue, then purple hardest. Count candidates first: if
          five words could fit one group, one of them belongs elsewhere. Submit three words of one
          group and the game tells you &ldquo;One away&rdquo;. One shared puzzle a day,
          plus endless practice that never touches your daily result. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/group-up">
            /group-up
          </Link>
          .
        </P>

        {/* True or False */}
        <SectionTitle id="true-or-false">11. True or False — five statements, two buttons</SectionTitle>
        <P>
          Five original statements a day — capitals, science, animals, history and more.
          Tap TRUE or FALSE: every correct answer scores exactly 100 points, every wrong
          answer scores 0, and a perfect round is 500. A 50/50 is not a coin flip —
          knowledge beats guessing, and the myths are the questions: goldfish memory,
          the Great Wall, Cleopatra&apos;s timeline. Each reveal gives a one-line
          explanation of the true fact, so you learn five new things either way. Practice
          mode deals endless random rounds and never touches your daily result. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/true-or-false">
            /true-or-false
          </Link>
          .
        </P>

        {/* Coin Maze */}
        <SectionTitle id="coin-maze">12. Coin Maze — slide, collect, outrun the chaser</SectionTitle>
        <P>
          One press sends you sliding along a whole corridor until a hedge stops you — you
          cannot stop halfway or move one cell at a time. Collect every sun coin across
          three garden mazes while the chaser replays your exact route eight seconds behind
          you: keep moving and it can never catch you, hesitate and it will. Plan the
          whole route before your first slide — the coins on the way back are the trap. Your best
          time is stored on your device. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/coin-maze">
            /coin-maze
          </Link>
          .
        </P>

        {/* Air Hockey */}
        <SectionTitle id="air-hockey">13. Air Hockey — the sliding-puck puzzle</SectionTitle>
        <P>
          A puck that only knows one speed: full. One press of an arrow key, WASD key or
          on-screen pad button slides the puck in a straight line until it hits a wall, an
          obstacle or the edge of the 12×12 board — it cannot stop mid-slide, so every move
          is a commitment and the walls are your brakes. Collect the 3 keys in order and
          unlock the exit to clear the stage; the stages never end, and one clock runs
          across them all. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/air-hockey">
            /air-hockey
          </Link>
          .
        </P>

        {/* Traffic Jam */}
        <SectionTitle id="traffic-jam">14. Traffic Jam — free the red car</SectionTitle>
        <P>
          The red car is boxed in on a crowded 6×6 grid, and the only way out is through
          the right edge of the middle row. Every other car and truck slides only along its
          own long axis — drag with mouse or finger, or tap a car and nudge it with the
          arrow keys. Three hand-designed stages, then endless generated jams, with a
          single clock running across every stage. Work backward from the red car: clear
          its exit lane first, then worry about the rest. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/traffic-jam">
            /traffic-jam
          </Link>
          .
        </P>

        {/* Tile Fit */}
        <SectionTitle id="tile-fit">15. Tile Fit — fit the pieces, clear the board</SectionTitle>
        <P>
          Three pieces in the tray, a 9×9 board, and one rule: fit them in. Fill a row, a
          column or a 3×3 box and it clears for +100 points. Pieces are placed in the
          orientation they are dealt — no rotation — and every ten placements a big grey
          block arrives to test how much room you kept. Guard one open 3×3 box, and aim
          placements at the seams between boxes so one piece can clear two units at once. No timer, no countdown, no fail
          state except a board so full that nothing fits. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/tile-fit">
            /tile-fit
          </Link>
          .
        </P>

        {/* Songless */}
        <SectionTitle id="songless">16. Songless — name it from a blip</SectionTitle>
        <P>
          Five songs per run, in rising difficulty from Easy to Brutal. Each song starts
          with just the first 0.1 seconds of audio unlocked — name it from that blip and
          it is worth 10,000 points. Dragging the scrubber is free, but every second you
          actually <em>play</em> costs points, on a curve that falls steeply at the
          start: 0.5 seconds is worth 7,388, one second 6,417, three seconds 5,093, ten
          seconds 4,006, and the full 30 seconds 3,500. A wrong guess costs 500 points
          and crosses that title out, but guesses are unlimited; Skip ends the song, shows
          the answer and scores 0 — so a skip beats a wild guess. Listen for era and
          style in the first blip before you spend points on more audio.
          the answer and scores 0. A run of five songs is out of 50,000, with titles from
          Shower Singer to Music Genius. The clips are 30-second previews from Apple /
          iTunes, fetched by your browser as you play — if a clip will not load, the game
          deals another song from the same tier, and if the clips keep failing it switches
          to a clue round (year, style and first letters, pick from four options) worth up
          to 2,500 points. No timer, unlimited runs. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/songless">
            /songless
          </Link>
          .
        </P>

        {/* Size It Up */}
        <SectionTitle id="size-it-up">17. Size It Up — how big is it, really?</SectionTitle>
        <P>
          Two silhouettes, one real size. The white reference silhouette is labelled with
          its true size; resize the pink target — drag its corner, slide along the ruler,
          or press the arrow keys — until it looks right next to the reference, then lock
          it in. Anchor on the reference, not on feel: a human is about 1.7 m, and maps
          and eyes both lie about scale. Each round is scored out of 100 by the <em>factor</em> you are off by,
          not the absolute gap: within 5% of the true size scores 100, twice as big or
          half the size scores 37, and four times off either way scores 0. Rounds are
          weighted ×1, ×1, ×2, ×3, ×3, so a perfect run is 1,000 points and the last two
          rounds are 60% of your total. Every item carries a real, published size —
          animals and vehicles by length, buildings by height, planets by diameter,
          countries by area. Five rounds per run, no timer, unlimited runs. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/size-it-up">
            /size-it-up
          </Link>
          .
        </P>

        {/* Otto */}
        <SectionTitle id="otto">18. Otto — find Otto in the crowd</SectionTitle>
        <P>
          One crowded scene a day, 500 dressed-up animals, and one of them is Otto. Read
          the clue first — it names the species, the scarf (colour and pattern), the hat
          (colour and type), the top colour and the item Otto is carrying — then scan in
          bands, species first and accessories second, panning and zooming to check the
          full combination. Dozens of lookalikes share
          part of Otto&apos;s look; only the full combination is Otto. Tap the right
          animal and the clock stops. Your score is your final time: a wrong tap adds 10
          seconds, and each of your three daily hints adds 60 seconds and greys out the
          scene except a shrinking patch that contains Otto (never centred on him, so you
          still have to search inside it). There is no time limit — the pressure comes
          from your own best time and from everyone else searching the same scene today.
          Give up and Otto is revealed, but the day counts as played, not found, and a
          give-up can never set a best time. Most searches land between one and four
          minutes. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/otto">
            /otto
          </Link>
          .
        </P>

        {/* Riddle */}
        <SectionTitle id="riddle">19. Riddle — one right answer out of four</SectionTitle>
        <P>
          150 original riddles in a shuffled deck, four answers each and only one of
          them right. Read the riddle twice: the answer usually hides in a word used a
          different way — a clock&apos;s hands, a shoe&apos;s tongue, a river&apos;s bed.
          Pick an answer — tap it, or press keys 1–4. A
          correct answer is worth 100 points; a wrong answer shows you the right one
          and the next riddle arrives on its own. There is no timer and no daily lock:
          no riddle repeats until you have seen all 150, then the deck reshuffles. End
          the run whenever you like and your results screen shows your score, your
          correct count and your personal best. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/riddle">
            /riddle
          </Link>
          .
        </P>

        {/* What's Next? */}
        <SectionTitle id="whats-next">20. What&rsquo;s Next? — spot the pattern</SectionTitle>
        <P>
          Four numbers hide one real mathematical pattern — arithmetic, geometric,
          squares, cubes, Fibonacci, primes and more. Write the gaps between the numbers
          first: constant gaps mean adding, fast-growing gaps mean multiplying, and gaps
          that look like the sequence mean adding the last two. Pick the number that comes
          next from four options, tap it or press keys 1–4. A correct answer is
          worth 100 points; a wrong answer shows you the right number and explains
          the rule, and the next sequence arrives on its own. There is no timer and
          no daily lock: every round is generated fresh, so the game never runs out.
          The sequences get harder the longer you keep going. End the run whenever you
          like and your results screen shows your score, your correct count and
          your personal best. Play at{" "}
          <Link className="font-semibold text-steel hover:underline" href="/whats-next">
            /whats-next
          </Link>
          .
        </P>

        {/* Shared rules */}
        <SectionTitle id="shared">Rules every game shares</SectionTitle>
        <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground marker:text-steel">
          <li>Daily puzzles are generated from your local date — same content, same day, for everyone.</li>
          <li>One attempt per daily; your result is saved in your browser&apos;s local storage.</li>
          <li>Streaks count consecutive calendar days of the Krillion daily on your device.</li>
          <li>Share texts are always spoiler-free: tier squares and totals, never answers.</li>
          <li>No accounts, no tracking, no third-party calls — the site works entirely from its own files.</li>
          <li>Test an answer in the Rarity Checker before spending a daily attempt on it — a guess that feels rare and a guess that is rare are different things.</li>
        </ul>

        <SectionTitle id="faq">Quick FAQ</SectionTitle>
        <div className="mt-5 max-w-3xl space-y-6">
          {FAQS.map((f) => (
            <Faq key={f.q} q={f.q}>
              <p>{f.a}</p>
            </Faq>
          ))}
        </div>

        <div className="mt-12">
          <AdSlot format="leaderboard" />
        </div>

        <p className="mt-10 max-w-3xl text-center">
          <Link href="/krillion-unblocked" className="ku-btn ku-btn-primary ku-btn-md">
            Play today&apos;s dive →
          </Link>
        </p>
      </div>
    </>
  );
}
