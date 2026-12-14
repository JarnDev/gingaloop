import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { builtInRules } from "../src/lessons.mjs";
import { MAX_HINT3_CODE_LINES, MAX_SENTENCE_WORDS, longSentences, longestCodeBlock, staticProblems } from "../src/runner.mjs";
import { parseHints } from "../src/vault.mjs";
import { typeInfo } from "../src/types.mjs";
import { PKG_ROOT } from "../src/workspace.mjs";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "gingaloop-writing-")));
after(() => rmSync(tmp, { recursive: true, force: true }));
const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");

test("longSentences: only the named sections; code is skipped or one word; lists and rows split", () => {
  const readme = [
    "# T", "", "## Problem", "",
    `${words(31)}.`, `Short one. ${words(20)} \`a b c d e f g h i j k l m\` end.`, "",
    "- item one", `- ${words(32)}`, "", "| a | b |", "|---|---|", `| ${words(16)} | ${words(16)} |`, "",
    "```", words(50), "```", "",
    "## Examples", "", `${words(40)}.`, "",
    "## Constraints", "", `Fine. ${words(30)}`, "",
  ].join("\n");
  const found = longSentences(readme, ["Problem", "Constraints"]);
  assert.deepEqual(found.map((f) => [f.section, f.words]), [["Problem", 31], ["Problem", 32], ["Problem", 32]]);
  assert.match(found[1].sentence, /^w0 /, "the list marker is not a word");
  assert.match(found[2].sentence, /^\| w0 /, "a table row is one unit");
  assert.equal(longSentences(readme, ["Problem"], 40).length, 0);
  assert.equal(MAX_SENTENCE_WORDS, 30);
});

test("the validator rejects a long contract sentence and names it", () => {
  const dir = join(tmp, "c");
  cpSync(join(PKG_ROOT, "examples", "python"), dir, { recursive: true });
  assert.deepEqual(staticProblems(dir).filter((p) => /a sentence of/.test(p)), []);
  const readme = join(dir, "README.md");
  writeFileSync(readme, readFileSync(readme, "utf8").replace("## Constraints\n", `## Constraints\n\n- ${words(31)}.\n`));
  const problems = staticProblems(dir).filter((p) => /a sentence of/.test(p));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /README\.md, "## Constraints": a sentence of 31 words \(at most 30; aim for 20–25\): split it \("w0 w1/);
});

test("every built-in example follows the length rule at the prompt's own 25 words", () => {
  const root = join(PKG_ROOT, "examples");
  const dirs = readdirSync(root).flatMap((d) => (d === "types" ? readdirSync(join(root, d)).map((t) => join(d, t)) : [d]));
  assert.ok(dirs.length >= 18);
  for (const ex of dirs) {
    const dir = join(root, ex);
    const m = JSON.parse(readFileSync(join(dir, "challenge.json"), "utf8"));
    const sections = ["Problem", "Constraints", ...typeInfo(m.type).readme];
    assert.deepEqual(longSentences(readFileSync(join(dir, "README.md"), "utf8"), sections, 25), [], ex);
  }
});

test("the writing rules are in the generation prompt, inside what learn treats as built-in", () => {
  const prompt = readFileSync(join(PKG_ROOT, "prompts", "generate.md"), "utf8");
  const rules = builtInRules(prompt);
  assert.match(rules, /# Writing \(rules based on ASD-STE100/);
  assert.match(rules, /One word, one meaning/);
  assert.match(rules, /kept once per occurrence/, "the counter-example that started this");
  assert.match(rules, /more than 30 words/, "the prompt states the validator's limit");
});

test("the generation prompt keeps tool suggestions out of the README and in hints 1 and 2", () => {
  const prompt = readFileSync(join(PKG_ROOT, "prompts", "generate.md"), "utf8");
  assert.match(prompt, /README\.md does not suggest how to solve the problem/);
  assert.match(prompt, /no "the `collections` module has a tool for this task"/, "the phrase that started this");
  assert.match(prompt, /If the area names several tools, README\.md does not say which one fits/);
  assert.match(prompt, /Hint 2 names the data structure or tool and says why it fits/);
});

test("longestCodeBlock counts the non-empty lines of the longest fenced block", () => {
  assert.equal(longestCodeBlock("no code, only `inline`"), 0);
  assert.equal(longestCodeBlock("```\na\n\nb\n```\ntext\n```js\n1\n2\n3\n```"), 3);
  assert.equal(MAX_HINT3_CODE_LINES, 3);
});

test("the validator rejects a hint 3 with a long code block and accepts a short one", () => {
  const dir = join(tmp, "h");
  cpSync(join(PKG_ROOT, "examples", "python"), dir, { recursive: true });
  const hintsPath = join(dir, "hints.md");
  const base = readFileSync(hintsPath, "utf8").replace(/## Hint 3[\s\S]*$/, "## Hint 3\n");
  const block = (n) => ["```", ...Array.from({ length: n }, (_, i) => `step ${i}`), "```"].join("\n");
  const hint3Problems = () => staticProblems(dir).filter((p) => /Hint 3/.test(p));
  writeFileSync(hintsPath, `${base}The hard step:\n${block(3)}\n`);
  assert.deepEqual(hint3Problems(), []);
  writeFileSync(hintsPath, `${base}The whole thing:\n${block(4)}\n`);
  const problems = hint3Problems();
  assert.equal(problems.length, 1);
  assert.match(problems[0], /hints\.md, "## Hint 3": a code block of 4 lines \(at most 3\): give only the hardest step/);
});

test("every built-in example's hint 3 stays within the code-block limit", () => {
  const root = join(PKG_ROOT, "examples");
  const dirs = readdirSync(root).flatMap((d) => (d === "types" ? readdirSync(join(root, d)).map((t) => join(d, t)) : [d]));
  for (const ex of dirs) {
    const hints = parseHints(readFileSync(join(root, ex, "hints.md"), "utf8"));
    assert.equal(hints.length, 3, ex);
    assert.ok(longestCodeBlock(hints[2]) <= MAX_HINT3_CODE_LINES, `${ex}: hint 3 code block too long`);
  }
});

test("the generation prompt says hint 3 is the hardest step, not the solution", () => {
  const prompt = readFileSync(join(PKG_ROOT, "prompts", "generate.md"), "utf8");
  assert.match(prompt, /`## Hint 3` \(the hardest step, and only that step\)/);
  assert.match(prompt, /translate hint 3 line by line into a passing solution/);
  assert.match(prompt, /code block in hint 3 has at most 3 lines/);
  assert.doesNotMatch(prompt, /near-pseudocode/);
  assert.match(builtInRules(prompt), /cut it down\s+to the hardest step/, "learn sees the self-check as a built-in rule");
});

test("the validator requires '## Under the hood' in EXPLANATION.md", () => {
  const dir = join(tmp, "uth");
  cpSync(join(PKG_ROOT, "examples", "python"), dir, { recursive: true });
  const expl = join(dir, "solution", "EXPLANATION.md");
  const uthProblems = () => staticProblems(dir).filter((p) => /Under the hood/.test(p));
  assert.deepEqual(uthProblems(), []);
  writeFileSync(expl, readFileSync(expl, "utf8").replace(/## Under the hood[\s\S]*?(?=## Complexity)/, ""));
  assert.deepEqual(uthProblems(), ['EXPLANATION.md: missing "## Under the hood" section']);
});

test("the generation prompt asks the explanation to teach the why, for a reader new to the rules", () => {
  const prompt = readFileSync(join(PKG_ROOT, "prompts", "generate.md"), "utf8");
  assert.match(prompt, /a reader who does not know\s+the rules of the language yet/);
  assert.match(prompt, /why the\s+obvious wrong reading fails/);
  assert.match(prompt, /`## Under the hood`/);
  assert.match(readFileSync(join(PKG_ROOT, "prompts", "types", "trace.md"), "utf8"), /the wrong reading/);
});
