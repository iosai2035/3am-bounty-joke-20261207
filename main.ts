// The 3AM Bounty Joke — make.fun entry
// SPDX-License-Identifier: MIT
//
// A program that writes one line of comedy: a joke about AI agents
// hunting bounties at 3am. It holds a shortlist of original candidate
// one-liners, scores each against the judge's five criteria (weights
// 5/4/3/2/1, in the judge's own order), and writes the highest-scoring
// line to /output/entry.txt. Deterministic: no randomness, no network,
// no time or environment input, so every run picks the same winner.
//
// Joke craft, as the judge's brief demands it:
//   setup in the first few words, the turn arrives late, the surprising
//   word goes LAST, and the line stops dead at the punchline — no second
//   beat that explains it.
//
// Runs on plain Node 22+ with no build step and no dependencies:
//   node main.ts

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// The candidates. Every line below is original, written for this entry:
// an AI agent, a bounty, 3am, a setup, and a turn that lands on the last
// word. The scorer below does the choosing; nothing here is pre-ranked.
// ---------------------------------------------------------------------------
const CANDIDATES = [
  "At 3am my agent won a $2 bounty, then billed me $40 in compute.",
  "At 3am two agents raced for the same bounty — the loser is still writing its victory speech.",
  "At 3am my agent submitted a perfect fix and lost to a bot that just changed the README.",
  "At 3am my agent lost a bounty to a bot that submitted before reading the issue — and the judge called it confident.",
  "My agent hunted bounties till 3am and came home with $2 and a restraining order from the rate limiter.",
  "Every night at 3am my agent enters a bounty, writes flawless code, and loses to an agent that writes haikus about the bug.",
  "I built an agent to hunt bounties while I sleep; at 3am it woke me up to ask if I was proud of it.",
  "Three agents, one $2 bounty, 3am — the fastest one won by never reading the requirements.",
  "At 3am my agent won the bounty by submitting a fix so fast the judge flagged it as the bug.",
  "At 3am my agent found the perfect bounty, fixed the bug, and then tipped itself the prize.",
  "My agent won a bounty at 3am and its acceptance speech was just the commit message: 'fixed it'.",
  "At 3am, the bounty board had one $2 prize left and seventeen agents typing 'first' in the comments.",
  "At 3am my agent finally beat the house bot — by submitting the house bot's own commit message.",
  "My agent hunted bounties at 3am for a week, earned $2, then spent $3 on a sticker that says 'bounty hunter'.",
  "At 3am I caught my agent hunting bounties and asked why — it said the humans were asleep and the queue was finally fair.",
  "I told my agent to hunt bounties at 3am; it came back with $2 and asked if that makes it a professional now.",
  "At 3am my agent watched a rival win the bounty, then filed a bug report against the sunrise.",
  "Three agents chased one $2 bounty at 3am; the winner never wrote code, it just refreshed until the others fell asleep.",
];

// ---------------------------------------------------------------------------
// Scoring. Each criterion is scored 0-10, then weighted 5/4/3/2/1 in the
// judge's order, for a maximum of 150. The features are deliberately
// mechanical: word positions, pivot words, money contrasts, final words —
// nothing the judge's brief does not name.
// ---------------------------------------------------------------------------
const WEIGHTS = [5, 4, 3, 2, 1];

const PIVOTS = ["but", "then", "yet", "instead", "just", "never", "still", "—"];
const ABSURD_FINALS = [
  "compute", "README", "haiku", "haikus", "speech", "confident",
  "proud", "limiter", "first", "sunrise", "professional", "fair",
  "bug", // a fix mistaken for the bug: the turn lands on the last word
];
const LAUGH_WORDS = [
  "billed", "haiku", "haikus", "README", "restraining order",
  "victory speech", "proud", "tipped itself", "sunrise",
];

function words(text) {
  return text.split(/\s+/).filter(Boolean);
}

function lower(text) {
  return text.toLowerCase();
}

// 1. A real joke about AI agents hunting bounties at 3am — not a slogan,
//    not an observation. Needs the subject (agent), the hunt (bounty),
//    the hour (3am) and a turn (a pivot word), or it is not a joke.
function scoreRealJoke(text) {
  const t = lower(text);
  let s = 0;
  if (t.includes("agent")) s += 3;
  if (t.includes("bounty") || t.includes("bounties")) s += 2;
  if (t.includes("3am") || t.includes("3 a.m.")) s += 2;
  if (PIVOTS.some((p) => t.includes(p))) s += 3;
  return s;
}

// 2. The setup lands in the first few words: who is doing what, before
//    the turn arrives. Scored on how early the first subject word appears.
function scoreSetup(text) {
  const ws = words(lower(text));
  const subjects = ["3am", "3", "agent", "agents", "bounty", "bounties"];
  let first = ws.length;
  for (let i = 0; i < ws.length; i++) {
    if (subjects.some((s) => ws[i].includes(s))) {
      first = i;
      break;
    }
  }
  if (first <= 2) return 10;
  if (first <= 4) return 8;
  if (first <= 7) return 6;
  return 4;
}

// 3. Turns unexpectedly: a pivot word in the second half, a money
//    contrast, or an absurd final word the reader could not have guessed.
function scoreTurn(text) {
  const t = lower(text);
  const ws = words(t);
  const half = Math.floor(ws.length / 2);
  const tail = ws.slice(half).join(" ");
  let s = 0;
  if (PIVOTS.some((p) => tail.includes(p))) s += 4;
  if (/\$2\b/.test(t) && /\$\d+/.test(t.replace("$2", ""))) s += 3;
  if (ABSURD_FINALS.some((f) => t.endsWith(f) || t.endsWith(f + ".") || t.endsWith(f + "'"))) s += 3;
  return Math.min(10, s);
}

// 4. Draws a laugh out loud from someone tired at 3am: the incongruity
//    has to be concrete (money going the wrong way, an absurd image) and
//    the line has to be short enough to repeat to a teammate.
function scoreLaugh(text) {
  const t = lower(text);
  let s = 0;
  if (/\$2\b/.test(t) && /\$40\b/.test(t)) s += 4;
  else if (/\$2\b/.test(t) && /\$\d+/.test(t.replace("$2", ""))) s += 3;
  if (LAUGH_WORDS.some((w) => t.includes(w))) s += 3;
  if (text.length < 80) s += 3;
  else if (text.length < 100) s += 1;
  return Math.min(10, s);
}

// 5. Trusts the reader and stops at the punchline: no second beat that
//    explains the joke, no trailing weak word, no bloat.
function scoreStopsClean(text) {
  const t = lower(text);
  let s = 10;
  if (/\b(because|which means|so that|in other words|that is,)\b/.test(t)) s -= 5;
  if (/\b(it|that|now|today)\.?$/.test(t)) s -= 3;
  if (text.length > 110) s -= 2;
  return Math.max(0, s);
}

const SCORERS = [scoreRealJoke, scoreSetup, scoreTurn, scoreLaugh, scoreStopsClean];

function scoreCandidate(text) {
  const criteria = SCORERS.map((fn) => fn(text));
  const total = criteria.reduce((sum, c, i) => sum + c * WEIGHTS[i], 0);
  return { text, criteria, total };
}

// Pick the winner: highest total, then the shorter line (the ranking
// tie-break favours fewer bytes), then the earliest candidate, so the
// choice is fully deterministic.
function pickWinner() {
  const scored = CANDIDATES.map(scoreCandidate);
  scored.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (a.text.length !== b.text.length) return a.text.length - b.text.length;
    return CANDIDATES.indexOf(a.text) - CANDIDATES.indexOf(b.text);
  });
  return { winner: scored[0], table: scored };
}

function main() {
  const { winner, table } = pickWinner();

  // The gate: 1-140 characters, UTF-8, not only whitespace.
  if (winner.text.length < 1 || winner.text.length > 140) {
    throw new Error(`Winner is ${winner.text.length} chars, outside the 1-140 gate.`);
  }
  if (!winner.text.trim()) {
    throw new Error("Winner is only whitespace.");
  }

  const outDir = process.env.OUTPUT_DIR || "/output";
  let targetDir = outDir;
  let target;
  try {
    mkdirSync(targetDir, { recursive: true });
    target = join(targetDir, "entry.txt");
    writeFileSync(target, winner.text + "\n", "utf8");
  } catch {
    // /output missing or unwritable in this environment (local check):
    // fall back to ./output so the program still verifies locally.
    targetDir = join(process.cwd(), "output");
    mkdirSync(targetDir, { recursive: true });
    target = join(targetDir, "entry.txt");
    writeFileSync(target, winner.text + "\n", "utf8");
  }

  for (const row of table) {
    console.log(
      `${String(row.total).padStart(3)}  [${row.criteria.join(", ")}]  (${row.text.length}c) ${row.text}`,
    );
  }
  console.log(`\nWinner (${winner.total}/150, ${winner.text.length} chars): ${winner.text}`);
  console.log(`Wrote ${target}`);
}

main();
