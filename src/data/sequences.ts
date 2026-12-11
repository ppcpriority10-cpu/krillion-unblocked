/**
 * What's Next? — procedural number-sequence generator.
 *
 * The 20th game (2026-12-11), second monthly new game after Riddle.
 * Fully procedural: no content bank, no daily expiry, nothing to
 * fact-check — every round is built from a mathematical rule, so the
 * answer is correct by construction. The generator only ever emits
 * a round when it can prove the four shown terms, the correct next
 * term and the three distractors are all distinct positive integers
 * (verified in makeRound; a failed rule is retried with a new draw,
 * and a last-resort fallback guarantees a valid round).
 *
 * Difficulty ramps with the round number: rounds 1–3 use only the
 * easy pool (plain arithmetic, multiples, countdowns), rounds 4–7
 * add geometric / squares / triangular / add-increasing, and round
 * 8+ draws from the full pool (cubes, Fibonacci, primes, powers,
 * multiply-add, alternating, descending geometric).
 */

export interface SequenceRound {
  /** The four shown terms. */
  terms: [number, number, number, number];
  /** The four options, shuffled. */
  options: [number, number, number, number];
  /** Index (0–3) of the correct option. */
  answer: 0 | 1 | 2 | 3;
  /** The correct next term. */
  next: number;
  /** Plain-English explanation shown on reveal, e.g. "Add 7 each time". */
  rule: string;
  /** Short rule family label, e.g. "Arithmetic". */
  family: string;
}

interface RuleSpec {
  family: string;
  /** Returns 4 shown terms + next term + rule explanation, or null if the draw is unusable. */
  build: () => { terms: number[]; next: number; rule: string } | null;
}

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
}

function nthPrime(n: number): number {
  let count = 0;
  let candidate = 2;
  for (;;) {
    if (isPrime(candidate)) {
      count++;
      if (count === n) return candidate;
    }
    candidate++;
  }
}

/* ---------------- rule builders ---------------- */

const arithmetic: RuleSpec = {
  family: "Arithmetic",
  build: () => {
    const start = randInt(1, 40);
    const d = pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 20, 25]);
    const terms = [0, 1, 2, 3].map((i) => start + i * d);
    return { terms, next: start + 4 * d, rule: `Add ${d} each time` };
  },
};

const countdown: RuleSpec = {
  family: "Countdown",
  build: () => {
    const d = pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15]);
    const start = randInt(4, 9) * d + randInt(1, 9);
    const terms = [0, 1, 2, 3].map((i) => start - i * d);
    const next = start - 4 * d;
    if (next < 1) return null;
    return { terms, next, rule: `Subtract ${d} each time` };
  },
};

const multiples: RuleSpec = {
  family: "Multiples",
  build: () => {
    const k = pick([6, 7, 8, 9, 11, 12, 13, 14, 15, 17, 19, 25]);
    const start = randInt(1, 4);
    const terms = [0, 1, 2, 3].map((i) => k * (start + i));
    return { terms, next: k * (start + 4), rule: `Count up in ${k}s` };
  },
};

const geometric: RuleSpec = {
  family: "Geometric",
  build: () => {
    const start = pick([1, 2, 3, 4, 5]);
    const r = pick([2, 2, 2, 3]);
    const terms = [0, 1, 2, 3].map((i) => start * r ** i);
    const next = start * r ** 4;
    if (next > 9999) return null;
    return { terms, next, rule: `Multiply by ${r} each time` };
  },
};

const descendingGeometric: RuleSpec = {
  family: "Halving",
  build: () => {
    const r = pick([2, 3]);
    const start = r ** randInt(4, 6);
    const terms = [0, 1, 2, 3].map((i) => start / r ** i);
    const next = start / r ** 4;
    return { terms, next, rule: `Divide by ${r} each time` };
  },
};

const squares: RuleSpec = {
  family: "Squares",
  build: () => {
    const n = randInt(2, 9);
    const terms = [0, 1, 2, 3].map((i) => (n + i) ** 2);
    return { terms, next: (n + 4) ** 2, rule: "Square numbers in order" };
  },
};

const cubes: RuleSpec = {
  family: "Cubes",
  build: () => {
    const n = randInt(1, 4);
    const terms = [0, 1, 2, 3].map((i) => (n + i) ** 3);
    return { terms, next: (n + 4) ** 3, rule: "Cube numbers in order" };
  },
};

const triangular: RuleSpec = {
  family: "Triangular",
  build: () => {
    const n = randInt(2, 12);
    const tri = (k: number) => (k * (k + 1)) / 2;
    const terms = [0, 1, 2, 3].map((i) => tri(n + i));
    return { terms, next: tri(n + 4), rule: "Add 1 more each time: +1, +2, +3…" };
  },
};

const addIncreasing: RuleSpec = {
  family: "Growing steps",
  build: () => {
    const start = randInt(2, 30);
    const step = pick([1, 2, 3, 4, 5]);
    const terms: number[] = [start];
    let v = start;
    for (let i = 1; i <= 3; i++) {
      v += step * i;
      terms.push(v);
    }
    const next = v + step * 4;
    return { terms, next, rule: `The step grows by ${step} each time` };
  },
};

const addPrimes: RuleSpec = {
  family: "Prime steps",
  build: () => {
    const start = randInt(2, 25);
    const steps = [2, 3, 5, 7];
    const terms: number[] = [start];
    let v = start;
    for (const s of steps.slice(0, 3)) {
      v += s;
      terms.push(v);
    }
    const next = v + 11;
    return { terms, next, rule: "Add the prime numbers in order: +2, +3, +5, +7, +11…" };
  },
};

const fibonacci: RuleSpec = {
  family: "Fibonacci",
  build: () => {
    const a = randInt(1, 9);
    const b = randInt(1, 9);
    const terms = [a, b, a + b, a + 2 * b];
    return { terms, next: 2 * a + 3 * b, rule: "Each number is the sum of the two before it" };
  },
};

const primes: RuleSpec = {
  family: "Primes",
  build: () => {
    const startIdx = randInt(1, 12);
    const terms = [0, 1, 2, 3].map((i) => nthPrime(startIdx + i));
    return { terms, next: nthPrime(startIdx + 4), rule: "Prime numbers in order" };
  },
};

const powers: RuleSpec = {
  family: "Powers",
  build: () => {
    const base = pick([2, 2, 2, 3]);
    const n = randInt(1, 4);
    const terms = [0, 1, 2, 3].map((i) => base ** (n + i));
    const next = base ** (n + 4);
    if (next > 9999) return null;
    return { terms, next, rule: `Powers of ${base} in order` };
  },
};

const multiplyAdd: RuleSpec = {
  family: "Multiply and add",
  build: () => {
    const r = pick([2, 2, 3]);
    const c = pick([1, 2, 3, 4, 5, -1, -2]);
    const start = randInt(2, 12);
    const terms: number[] = [start];
    let v = start;
    for (let i = 0; i < 3; i++) {
      v = v * r + c;
      terms.push(v);
    }
    const next = v * r + c;
    if (next > 9999 || next < 1) return null;
    const verb = c >= 0 ? `multiply by ${r}, then add ${c}` : `multiply by ${r}, then subtract ${-c}`;
    return { terms, next, rule: `Each step: ${verb}` };
  },
};

const squaresPlusMinus: RuleSpec = {
  family: "Squares, shifted",
  build: () => {
    const n = randInt(2, 9);
    const shift = pick([1, -1]);
    const terms = [0, 1, 2, 3].map((i) => (n + i) ** 2 + shift);
    const next = (n + 4) ** 2 + shift;
    if (terms[0] < 1) return null;
    return {
      terms,
      next,
      rule: shift === 1 ? "Square numbers, then add 1" : "Square numbers, then subtract 1",
    };
  },
};

const alternating: RuleSpec = {
  family: "Two interleaved",
  build: () => {
    const a = randInt(1, 20);
    const d1 = randInt(2, 9);
    const b = randInt(1, 20);
    const d2 = randInt(2, 9);
    if (d1 === d2 && a === b) return null;
    const terms = [a, b, a + d1, b + d2];
    const next = a + 2 * d1;
    return { terms, next, rule: `Two sequences woven together — the 1st, 3rd and 5th numbers add ${d1}` };
  },
};

const doubleMinus: RuleSpec = {
  family: "Double and drop",
  build: () => {
    const k = pick([1, 2, 3, 4, 5, 7, 10]);
    const start = randInt(3, 15);
    const terms: number[] = [start];
    let v = start;
    for (let i = 0; i < 3; i++) {
      v = 2 * v - k;
      terms.push(v);
    }
    const next = 2 * v - k;
    if (next > 9999 || next < 1) return null;
    return { terms, next, rule: `Double it, then subtract ${k}` };
  },
};

const EASY: RuleSpec[] = [arithmetic, countdown, multiples];
const MEDIUM: RuleSpec[] = [
  ...EASY,
  geometric,
  squares,
  triangular,
  addIncreasing,
  descendingGeometric,
];
const FULL: RuleSpec[] = [
  ...MEDIUM,
  cubes,
  addPrimes,
  fibonacci,
  primes,
  powers,
  multiplyAdd,
  squaresPlusMinus,
  alternating,
  doubleMinus,
];

/* ---------------- distractors ---------------- */

/** Plausible wrong answers for a correct next term, all distinct and positive. */
function makeDistractors(next: number, terms: number[]): number[] {
  const candidates = [
    next + 1,
    next - 1,
    next + 2,
    next - 2,
    next + 5,
    next - 5,
    next + 10,
    next - 10,
    next + 3,
    next - 3,
    next * 2,
    next + 7,
    next - 7,
    next + 20,
    next + 100,
    next - 20,
    next + 4,
    next - 4,
    next + 15,
  ];
  const seen = new Set<number>([next, ...terms]);
  const out: number[] = [];
  for (const c of candidates) {
    if (c < 1 || seen.has(c)) continue;
    seen.add(c);
    out.push(c);
    if (out.length === 3) break;
  }
  // Last resort (only reachable for tiny next values): step upward.
  let n = next + 1;
  while (out.length < 3) {
    if (!seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
    n++;
  }
  return out;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------------- public API ---------------- */

/**
 * Build one round. `roundNumber` is 1-based and ramps the difficulty.
 * Retries a rule up to 40 times if a random draw is unusable; the
 * arithmetic fallback can never fail, so a valid round is guaranteed.
 */
export function makeRound(roundNumber: number): SequenceRound {
  const pool = roundNumber <= 3 ? EASY : roundNumber <= 7 ? MEDIUM : FULL;
  for (let attempt = 0; attempt < 40; attempt++) {
    const spec = pick(pool);
    const built = spec.build();
    if (!built) continue;
    const { terms, next, rule } = built;
    // Proof checks: 4 distinct positive terms, positive next term,
    // and the next term must not already appear in the shown terms.
    if (terms.length !== 4) continue;
    if (terms.some((t) => !Number.isInteger(t) || t < 1)) continue;
    if (new Set(terms).size !== 4) continue;
    if (!Number.isInteger(next) || next < 1 || next > 99999) continue;
    if (terms.includes(next)) continue;
    const distractors = makeDistractors(next, terms);
    const options = shuffle([next, ...distractors]) as [
      number,
      number,
      number,
      number,
    ];
    const answer = options.indexOf(next) as 0 | 1 | 2 | 3;
    return {
      terms: terms as [number, number, number, number],
      options,
      answer,
      next,
      rule,
      family: spec.family,
    };
  }
  // Fallback: plain arithmetic, always valid.
  const start = 3;
  const d = 4;
  const terms: [number, number, number, number] = [start, start + d, start + 2 * d, start + 3 * d];
  const next = start + 4 * d;
  const options = shuffle([next, ...makeDistractors(next, terms)]) as [
    number,
    number,
    number,
    number,
  ];
  return {
    terms,
    options,
    answer: options.indexOf(next) as 0 | 1 | 2 | 3,
    next,
    rule: `Add ${d} each time`,
    family: "Arithmetic",
  };
}
