import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import {
  AGENTS_TEXT, GUARD_COMMAND, LOCKED_READ_RULE, TUTOR_END, TUTOR_START, guardDecision, mergeSettings, removeBlock, upsertBlock, writeAiTutor,
} from "../src/aitutor.mjs";
import { refreshViews } from "../src/dashboard.mjs";
import { runClaude } from "../src/generate.mjs";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "gingaloop-tutor-")));
after(() => rmSync(tmp, { recursive: true, force: true }));
const BIN = join(import.meta.dirname, "..", "bin", "ginga.mjs");
const run = (args, input, cwd = tmp) =>
  spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", input, cwd, timeout: 20000, env: { ...process.env, XDG_CONFIG_HOME: join(tmp, "xdg") } });

const OPEN = "2026-12-01-cpp-open-one";
const SOLVED = "2026-11-30-cpp-solved-one";
function workspace(name, config = {}) {
  const ws = join(tmp, name);
  mkdirSync(join(ws, "challenges"), { recursive: true });
  writeFileSync(join(ws, "gingaloop.json"), JSON.stringify({ version: 2, rotation: ["cpp"], ...config }));
  const events = [];
  for (const id of [OPEN, SOLVED]) {
    const dir = join(ws, "challenges", id);
    mkdirSync(join(dir, "starter"), { recursive: true });
    writeFileSync(join(dir, "challenge.json"), JSON.stringify({ id, title: id, lang: "cpp", level: 1, date: id.slice(0, 10), type: "implement" }));
    writeFileSync(join(dir, "README.md"), `# ${id}\n`);
    events.push({ ts: "2026-12-01T10:00:00Z", type: "generated", id, lang: "cpp", level: 1, title: id, source: "daily" });
  }
  events.push({ ts: "2026-12-01T12:00:00Z", type: "solved", id: SOLVED, lang: "cpp", level: 1, minutes: 20 });
  writeFileSync(join(ws, "progress.jsonl"), events.map((e) => JSON.stringify(e)).join("\n") + "\n");
  return ws;
}

test("upsertBlock/removeBlock: only the marked part changes; the user's text stays", () => {
  const mine = "# My notes\n\nUse 4 spaces.\n";
  const once = upsertBlock(mine, "rules v1");
  assert.equal(once, `# My notes\n\nUse 4 spaces.\n\n${TUTOR_START}\nrules v1\n${TUTOR_END}\n`);
  const twice = upsertBlock(`${once}\nMore of mine.\n`, "rules v2");
  assert.equal(twice, `# My notes\n\nUse 4 spaces.\n\n${TUTOR_START}\nrules v2\n${TUTOR_END}\n\nMore of mine.\n`);
  assert.equal(removeBlock(twice), "# My notes\n\nUse 4 spaces.\n\nMore of mine.\n");
  assert.equal(removeBlock(upsertBlock("", "only ours")), "", "nothing left: the file can go");
  assert.equal(removeBlock(mine), mine, "no block: unchanged");
});

test("mergeSettings: adds the hook and deny rule once, keeps the user's entries, takes ours out", () => {
  const user = {
    model: "opus",
    permissions: { allow: ["Bash(make:*)"], deny: ["Read(./.env)"] },
    hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "my-check" }] }], Stop: [{ hooks: [] }] },
  };
  const on = mergeSettings(user, true);
  assert.deepEqual(mergeSettings(on, true), on, "idempotent");
  assert.deepEqual(on.permissions.deny, ["Read(./.env)", LOCKED_READ_RULE]);
  assert.equal(on.hooks.PreToolUse.length, 2);
  assert.deepEqual(on.hooks.PreToolUse[1].hooks, [{ type: "command", command: GUARD_COMMAND }]);
  assert.deepEqual(mergeSettings(on, false), user, "off: exactly the user's settings again");
  assert.deepEqual(mergeSettings(mergeSettings({}, true), false), {});
});

test("writeAiTutor writes AGENTS.md, CLAUDE.md (importing it) and the settings; off removes only ours", () => {
  const ws = workspace("files");
  writeFileSync(join(ws, "AGENTS.md"), "# Mine\n\nMy own rule.\n");
  writeAiTutor(ws, { aiTutor: true });
  const agents = readFileSync(join(ws, "AGENTS.md"), "utf8");
  assert.ok(agents.startsWith("# Mine\n\nMy own rule.\n\n" + TUTOR_START));
  assert.ok(agents.includes(AGENTS_TEXT));
  assert.match(readFileSync(join(ws, "CLAUDE.md"), "utf8"), /^@AGENTS\.md$/m, "Claude Code reads AGENTS.md through the import");
  const settings = JSON.parse(readFileSync(join(ws, ".claude", "settings.json"), "utf8"));
  assert.equal(settings.hooks.PreToolUse[0].hooks[0].command, GUARD_COMMAND);

  writeAiTutor(ws, { aiTutor: false });
  assert.equal(readFileSync(join(ws, "AGENTS.md"), "utf8"), "# Mine\n\nMy own rule.\n");
  assert.ok(!existsSync(join(ws, "CLAUDE.md")), "only ours: removed");
  assert.ok(!existsSync(join(ws, ".claude")), "an empty .claude/ goes too");

  mkdirSync(join(ws, ".claude"));
  writeFileSync(join(ws, ".claude", "settings.json"), "{ half-typed");
  writeAiTutor(ws, { aiTutor: true });
  assert.equal(readFileSync(join(ws, ".claude", "settings.json"), "utf8"), "{ half-typed", "invalid JSON is left alone");
});

test("refreshViews keeps the files current; `config set aiTutor false` takes them out", () => {
  const ws = workspace("views");
  refreshViews(ws);
  assert.ok(existsSync(join(ws, "AGENTS.md")) && existsSync(join(ws, "CLAUDE.md")));
  const r = run(["config", "set", "aiTutor", "false", "--workspace", ws]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /AI tutor rules are off/);
  assert.ok(!existsSync(join(ws, "AGENTS.md")) && !existsSync(join(ws, "CLAUDE.md")) && !existsSync(join(ws, ".claude")));
  refreshViews(ws);
  assert.ok(!existsSync(join(ws, "AGENTS.md")), "off stays off");
});

test("guardDecision: open challenges are the user's to write; finished ones are open for help", () => {
  const ws = workspace("guard");
  const ch = (id, ...p) => join(ws, "challenges", id, ...p);
  const at = (tool, file, cwd = ws) => guardDecision({ tool_name: tool, tool_input: { file_path: file }, cwd }).block;
  assert.match(at("Edit", ch(OPEN, "starter", "solution.cpp")), /still open/);
  assert.match(at("Write", ch(OPEN, "tests", "test.cpp")), /still open/);
  assert.match(at("Edit", "starter/solution.cpp", ch(OPEN)), /still open/, "a path relative to cwd");
  assert.match(at("Read", ch(OPEN, "locked.bin")), /locked\.bin/);
  assert.equal(at("Read", ch(OPEN, "starter", "solution.cpp")), null, "reading the user's code is fine");
  assert.equal(at("Edit", ch(OPEN, "NOTES.md")), null, "notes are not the solution");
  assert.equal(at("Edit", ch(SOLVED, "starter", "solution.cpp")), null, "solved: full help");
  assert.match(at("Edit", join(ws, "AGENTS.md")), /Only the user/);
  assert.match(at("Write", join(ws, ".claude", "settings.json")), /Only the user/);
  assert.match(at("Edit", join(ws, "gingaloop.json")), /Only the user/);
  assert.equal(at("Read", join(ws, "AGENTS.md")), null);
  assert.equal(at("Edit", join(tmp, "elsewhere.txt")), null, "outside the workspace: not ours");
  const bash = (command) => guardDecision({ tool_name: "Bash", tool_input: { command }, cwd: ws }).block;
  assert.match(bash("ginga giveup"), /user's decisions/);
  assert.match(bash("cd x && ginga  hint 2026-12-01-cpp-open-one"), /user's decisions/);
  assert.match(bash("ginga config set aiTutor false"), /only the user/);
  assert.match(bash("xxd challenges/x/locked.bin"), /locked\.bin/);
  assert.equal(bash("ginga test"), null);
  assert.equal(bash("ginga list --json"), null);
});

test("`ginga guard` speaks the hook protocol: exit 2 + reason blocks, exit 0 allows, bad input allows", () => {
  const ws = workspace("cli");
  const call = (obj) => run(["guard"], typeof obj === "string" ? obj : JSON.stringify(obj));
  const blocked = call({ tool_name: "Edit", tool_input: { file_path: join(ws, "challenges", OPEN, "starter", "solution.cpp") }, cwd: ws });
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /still open/);
  const allowed = call({ tool_name: "Read", tool_input: { file_path: join(ws, "challenges", OPEN, "README.md") }, cwd: ws });
  assert.equal(allowed.status, 0, allowed.stderr);
  assert.equal(call("not json").status, 0);
  assert.equal(call("").status, 0);
});

test("ginga's own Claude runs load user settings only, never the workspace's tutor rules", async () => {
  const dir = join(tmp, "own-run");
  mkdirSync(dir, { recursive: true });
  const argsFile = join(dir, "args");
  const fake = join(dir, "fake-claude");
  writeFileSync(fake, `#!/bin/sh\nprintf '%s\\n' "$@" > "${argsFile}"\necho '{"type":"result","result":"ok"}'\n`);
  chmodSync(fake, 0o755);
  await runClaude({ config: { claude: { command: fake, timeoutMinutes: 1 } }, cwd: dir, prompt: "hi", allowedTools: ["Read"], logFile: join(dir, "log") });
  assert.match(readFileSync(argsFile, "utf8"), /^--setting-sources\nuser$/m);
});

test("the tutor rules: status check before any answer, general concepts only, the key step left out", () => {
  assert.match(AGENTS_TEXT, /also for a question that needs no other tool/);
  assert.match(AGENTS_TEXT, /Do not say which of them solves the open challenge/);
  assert.match(AGENTS_TEXT, /gives the key step of the open challenge, leave that\s+part out/);
});
