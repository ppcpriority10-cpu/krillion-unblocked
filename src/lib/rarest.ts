/**
 * Rarest Answer of the Day + Rarity Checker helpers.
 *
 * Everything here reads the MERGED bank (7,704 prompts, 1,374,401
 * answers) through the same lazy loader the games use
 * (`loadPromptTiers` — one /answers/<id>.json fetch per prompt).
 * Nothing here ever dumps a full answer list: the checker reports
 * ONE typed answer's tier, and the rarest-answer finder returns
 * ONE answer for the day.
 */

import {
  dailyPrompts,
  loadPromptTiers,
  type GameKey,
  type PromptEntry,
  type TierKey,
} from "@/data/prompts";
import {
  RARE_ORDER,
  buildAnswerIndex,
  lookupAnswer,
  tierForTierKey,
} from "@/lib/scoring";

export interface RarestAnswer {
  dateKey: string;
  gameKey: GameKey;
  prompt: PromptEntry;
  answer: string;
  tierKey: TierKey;
  /** Krillion-mode display name, e.g. "One in a Krillion". */
  tierName: string;
  /** Krillion (rare-wins) points for this tier. */
  points: number;
  /** How many answers share this tier in this prompt — fewer is rarer. */
  tierSize: number;
}

/**
 * The rarest answer among today's 7 prompts for a game.
 *
 * Rule (deterministic, same for everyone that day):
 *   1. rarest tier present wins (krillion > deepCut > rare > …);
 *   2. among prompts holding that tier, the smallest tier wins
 *      (its rare answers are the hardest to hit);
 *   3. ties break by earliest prompt, then first answer in the tier.
 * Returns null only if no prompt's tiers could be loaded.
 */
export async function findRarestAnswer(
  dateKey: string,
  gameKey: GameKey = "krillion"
): Promise<RarestAnswer | null> {
  const prompts = dailyPrompts(dateKey, gameKey);
  let best: RarestAnswer | null = null;

  for (const prompt of prompts) {
    const tiers = await loadPromptTiers(prompt.id);
    if (!tiers) continue;
    for (const tierKey of RARE_ORDER) {
      const list = tiers[tierKey];
      if (!list || list.length === 0) continue;
      const tier = tierForTierKey(tierKey, "rare");
      const candidate: RarestAnswer = {
        dateKey,
        gameKey,
        prompt,
        answer: list[0],
        tierKey,
        tierName: tier.name,
        points: tier.points,
        tierSize: list.length,
      };
      if (
        !best ||
        RARE_ORDER.indexOf(tierKey) < RARE_ORDER.indexOf(best.tierKey) ||
        (tierKey === best.tierKey && list.length < best.tierSize)
      ) {
        best = candidate;
      }
      // Only the rarest tier of THIS prompt can win — stop here.
      break;
    }
  }
  return best;
}

export interface CheckedAnswer {
  /** null = not on the board for this prompt ("No Catch"). */
  tierKey: TierKey | null;
  tierName: string | null;
  /** Krillion (rare-wins) points, null when not on the board. */
  points: number | null;
  /** The bank spelling that matched, if any. */
  matched: string | null;
}

/**
 * Check ONE typed answer against ONE prompt: returns its tier (or
 * null). Loads only that prompt's tiers — never the whole bank,
 * never a full answer list.
 */
export async function checkAnswerTier(
  promptId: string,
  answer: string
): Promise<CheckedAnswer> {
  const tiers = await loadPromptTiers(promptId);
  if (!tiers) return { tierKey: null, tierName: null, points: null, matched: null };
  const index = buildAnswerIndex(tiers);
  const { tier, matched } = lookupAnswer(answer, index);
  if (!tier) return { tierKey: null, tierName: null, points: null, matched: null };
  const display = tierForTierKey(tier, "rare");
  return { tierKey: tier, tierName: display.name, points: display.points, matched };
}
