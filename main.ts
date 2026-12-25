// Funniest One-Line World Prediction for 2030
// make.fun program/v1 entry: writes exactly one line to entry.txt.
//
// A small pool of hand-written predictions is scored deterministically
// against the brief: funny yet eerily plausible, everyday life in 2030,
// at most 180 characters, English, safe for work. Concrete household
// detail and a twist in the back half earn points; grand sci-fi and
// vague "the future will be..." phrasing lose them. No clock, no
// randomness, no network: every run writes byte-identical output.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAX_CHARS = 180;

const CANDIDATES: string[] = [
  "In 2030, my fridge will order the milk, my car will book its own service, and I will still be the one apologising to both for ignoring their notifications.",
  "By 2030, your doorbell will know the delivery driver by name, your fridge will judge your leftovers, and you will still pretend you heard neither.",
  "In 2030, couples will not argue about directions; their cars will, politely, in two accents, while both humans pretend to be asleep.",
  "In 2030, the most honest relationship in my life will be with my thermostat, which knows exactly when I am lying about being cold.",
  "By 2030, grandparents will video-call the grandkids, the grandkids' assistant will answer, and everyone will agree the call went lovely.",
  "In 2030, technology will change everything and life will be completely different in ways nobody can imagine.",
];

// Ordinary objects and routines that keep the prediction grounded.
const EVERYDAY: string[] = [
  "fridge", "milk", "car", "doorbell", "leftovers", "thermostat",
  "grandparents", "notifications", "directions", "video-call",
];

// Plausible near-future behaviour, not ray guns.
const PLAUSIBLE: string[] = [
  "order", "book its own", "know the delivery driver", "judge",
  "assistant will answer", "ignoring their notifications",
];

// Twist markers that should land late in the line.
const TWISTS: string[] = [
  "apologising", "pretend", "lying about being cold", "went lovely",
  "heard neither",
];

const VAGUE: string[] = ["everything", "completely different", "nobody can imagine", "the future will"];

interface Scored {
  line: string;
  score: number;
  reasons: string[];
}

function hits(haystack: string, needles: string[]): number {
  let n = 0;
  for (const needle of needles) if (haystack.includes(needle)) n += 1;
  return n;
}

function validate(line: string): string[] {
  const problems: string[] = [];
  if (line.length === 0) problems.push("empty");
  if (line.length > MAX_CHARS) problems.push(`over ${MAX_CHARS}: ${line.length}`);
  if (line.trim() !== line) problems.push("outer whitespace");
  if (/[\r\n]/.test(line)) problems.push("newline");
  if (!line.includes("2030")) problems.push("no 2030");
  if (!/[.!?]$/.test(line)) problems.push("no closing punctuation");
  if (/[^\x20-\x7e]/.test(line)) problems.push("non-ASCII");
  return problems;
}

function score(line: string): Scored {
  const lower = line.toLowerCase();
  const reasons: string[] = [];
  let total = 0;

  const everyday = hits(lower, EVERYDAY);
  total += everyday * 10;
  reasons.push(`everyday details x${everyday}`);

  const plausible = hits(lower, PLAUSIBLE);
  total += plausible * 12;
  reasons.push(`plausible tech x${plausible}`);

  // The joke should turn in the back half, after the setup settles.
  let twistAt = -1;
  for (const marker of TWISTS) {
    const at = lower.indexOf(marker);
    if (at >= 0 && (twistAt < 0 || at < twistAt)) twistAt = at;
  }
  if (twistAt >= line.length / 2) {
    total += 20;
    reasons.push("twist in back half");
  } else if (twistAt >= 0) {
    total += 5;
    reasons.push("twist too early");
  }

  const vague = hits(lower, VAGUE);
  total -= vague * 18;
  if (vague > 0) reasons.push(`vague phrasing x${vague}`);

  // A three-beat list (X, Y, and the human punchline) reads well.
  const commas = (line.match(/,/g) ?? []).length;
  total += Math.min(commas, 3) * 3;
  reasons.push(`commas x${commas}`);

  // Revision: the funniest plausible future still leaves the human
  // doing the emotional labour for the machines.
  if (/\bI will still be\b|\byou will still\b/i.test(line)) {
    total += 8;
    reasons.push("human still coping");
  }

  total -= Math.abs(line.length - 145) / 10;
  reasons.push(`length ${line.length}`);
  return { line, score: total, reasons };
}

function choose(): Scored {
  const pool = CANDIDATES.map(score).filter((s) => validate(s.line).length === 0);
  if (pool.length === 0) throw new Error("no candidate passes validation");
  pool.sort((a, b) => b.score - a.score || a.line.length - b.line.length || a.line.localeCompare(b.line));
  return pool[0];
}

function main(): void {
  const winner = choose();
  const problems = validate(winner.line);
  if (problems.length > 0) throw new Error(`invalid winner: ${problems.join("; ")}`);

  const dir = process.env.MAKEFUN_OUTPUT_DIR?.trim() || "/output";
  mkdirSync(dir, { recursive: true });
  const target = join(dir, "entry.txt");
  const payload = `${winner.line}\n`;
  const tmp = join(dir, ".entry.txt.tmp");
  writeFileSync(tmp, payload, "utf8");
  renameSync(tmp, target);

  const back = readFileSync(target, "utf8");
  if (back !== payload) throw new Error("read-back mismatch");
  if (validate(back.trim()).length > 0) throw new Error("read-back fails validation");

  const digest = createHash("sha256").update(payload, "utf8").digest("hex");
  console.log(`entry.txt: ${winner.line.length} chars, sha256 ${digest}`);
  console.log(`score ${winner.score.toFixed(1)} (${winner.reasons.join(", ")})`);
  console.log(winner.line);
}

main();
