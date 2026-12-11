import { GAMES } from "@/data/games";
import type { GameMeta } from "@/data/games";
import { STORIES } from "@/data/stories";
import type { Story } from "@/data/stories";
import { GUESS_QUESTIONS } from "@/data/questions";
import type { GuessQuestion } from "@/data/questions";
import { SEARCH_PROMPTS } from "@/data/search-index";
import type { SearchPrompt } from "@/data/search-index";

/**
 * Site search — client-side, substring match over the small static indexes.
 *
 * What is searched (and what is NOT):
 * - Games: name / tagline / description / category.
 * - Stories: title / description / excerpt / tag (NOT the body blocks).
 * - Prompts: the stripped projection { id, text, category } from
 *   src/data/search-index.ts. Answer lists never enter this module.
 * - Guess questions: the question text ONLY — answer / unit / explanation
 *   are never read here.
 * The Word Hunt wordlist is excluded entirely (it is the answer set).
 */

export interface GameResult {
  kind: "game";
  href: string;
  title: string;
  detail: string;
}

export interface StoryResult {
  kind: "story";
  href: string;
  title: string;
  detail: string;
}

export interface PromptResult {
  kind: "prompt";
  href: string;
  title: string;
  detail: string;
}

export interface QuestionResult {
  kind: "question";
  href: string;
  title: string;
  detail: string;
}

export type SearchResult = GameResult | StoryResult | PromptResult | QuestionResult;

export interface SearchGroups {
  games: GameResult[];
  stories: StoryResult[];
  prompts: PromptResult[];
  questions: QuestionResult[];
}

export interface SearchOutcome extends SearchGroups {
  query: string;
  total: number;
  /** Full counts before the per-group cap, so the UI can say "N more". */
  counts: { games: number; stories: number; prompts: number; questions: number };
}

/** Per-group cap on the results shown (page + dropdown). */
export const RESULTS_PER_GROUP = 5;

export function normalizeQuery(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function haystack(...parts: string[]): string {
  return normalizeQuery(parts.join(" "));
}

function categoryLabel(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function toGameResult(game: GameMeta): GameResult {
  return {
    kind: "game",
    href: `/${game.slug}`,
    title: game.name,
    detail: `${game.category} · ${game.tagline}`,
  };
}

function toStoryResult(story: Story): StoryResult {
  return {
    kind: "story",
    href: `/stories/${story.slug}`,
    title: story.title,
    detail: `${story.tag} · ${story.readMinutes} min read`,
  };
}

function toPromptResult(prompt: SearchPrompt): PromptResult {
  return {
    kind: "prompt",
    href: "/krillion-unblocked",
    title: prompt.text,
    detail: `${categoryLabel(prompt.category)} · Krillion · Noillirk · Krillion City`,
  };
}

function toQuestionResult(question: GuessQuestion): QuestionResult {
  return {
    kind: "question",
    href: "/whats-your-guess",
    title: question.question,
    detail: "What's Your Guess?",
  };
}

/**
 * Search every group for a case-insensitive substring match. Prompt matches
 * are ranked prefix-first (prompt text starting with the query comes first),
 * then in bank order. Each group is capped at `limit` results.
 */
export function searchSite(rawQuery: string, limit: number = RESULTS_PER_GROUP): SearchOutcome {
  const query = normalizeQuery(rawQuery);
  const empty: SearchOutcome = {
    query,
    total: 0,
    counts: { games: 0, stories: 0, prompts: 0, questions: 0 },
    games: [],
    stories: [],
    prompts: [],
    questions: [],
  };
  if (!query) return empty;

  const games = GAMES.filter((g) => haystack(g.name, g.tagline, g.description, g.category).includes(query)).map(
    toGameResult,
  );
  const stories = STORIES.filter((s) => haystack(s.title, s.description, s.excerpt, s.tag).includes(query)).map(
    toStoryResult,
  );
  const promptMatches = SEARCH_PROMPTS.filter((p) => haystack(p.text, p.category).includes(query));
  const prefix = promptMatches.filter((p) => normalizeQuery(p.text).startsWith(query));
  const rest = promptMatches.filter((p) => !normalizeQuery(p.text).startsWith(query));
  const prompts = [...prefix, ...rest].map(toPromptResult);
  const questions = GUESS_QUESTIONS.filter((q) => haystack(q.question).includes(query)).map(toQuestionResult);

  return {
    query,
    total: games.length + stories.length + prompts.length + questions.length,
    counts: {
      games: games.length,
      stories: stories.length,
      prompts: prompts.length,
      questions: questions.length,
    },
    games: games.slice(0, limit),
    stories: stories.slice(0, limit),
    prompts: prompts.slice(0, limit),
    questions: questions.slice(0, limit),
  };
}
