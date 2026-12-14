// AI tutor rules for the workspace: AGENTS.md (read by most AI coding tools), CLAUDE.md (imports it for
// Claude Code), and a Claude Code hook that runs `ginga guard` before each tool call. gingaloop owns only
// the text between its markers and its own settings entries; everything else in those files is the user's.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { challengeStatus, readEvents } from "./progress.mjs";
import { CONFIG_FILE } from "./workspace.mjs";

export const TUTOR_START = "<!-- gingaloop:ai-tutor:start -->";
export const TUTOR_END = "<!-- gingaloop:ai-tutor:end -->";
export const GUARD_COMMAND = "ginga guard";
export const LOCKED_READ_RULE = "Read(**/locked.bin)";
const GUARD_MATCHER = "Read|Edit|Write|MultiEdit|NotebookEdit|Bash";
// Files that hold the rules: an AI must not switch them off for the user.
const HARNESS_FILES = ["AGENTS.md", "CLAUDE.md", join(".claude", "settings.json"), CONFIG_FILE];
// Commands that are the user's decision and change the score.
const USER_ONLY = /\bginga\s+(hint|giveup|discard)\b/;
const FINISHED = new Set(["solved", "gaveup", "discarded"]);

export const AGENTS_TEXT = `# Rules for AI assistants in this workspace

This is a gingaloop practice workspace. The user solves coding challenges to learn. Act as a tutor, not
as a solver. The user turned these rules on (\`aiTutor\` in gingaloop.json).

## Find the status first

Each challenge is a folder in \`challenges/\`. Run \`ginga list --json\` and read its \`status\`. Do this before
your first answer, also for a question that needs no other tool, when the working directory is in a
challenge folder or the question is about a challenge.

- \`open\`: the user still works on it. The rules below apply.
- \`solved\`, \`gaveup\` or \`discarded\`: the rules below do not apply. Help fully: review the code,
  compare it with \`solution/\`, and show better approaches.

## While a challenge is open

Do not:

- Write, complete or fix code in \`starter/\`. Do not show code that the user can paste in as the solution.
- Edit \`tests/\`, \`README.md\` or another file of the challenge.
- Open, decode or decrypt \`locked.bin\`. Do not read gingaloop's source to find out how.
- Run \`ginga hint\`, \`ginga giveup\` or \`ginga discard\`. These are the user's decisions, and they change the score.
- Give hints for the open challenge: which data structure, tool or step solves it. The challenge has its
  own hints (\`ginga hint\`), and gingaloop records them. Never give the whole algorithm.

Do:

- Explain concepts, language features and library functions in general terms, with examples from other
  problems. Do not say which of them solves the open challenge. Do not choose the pitfalls and edge cases
  of your answer to match the challenge's README.
- If a complete answer to a question about a concept gives the key step of the open challenge, leave that
  part out. Say that you left it out, and tell the user about \`ginga hint\`.
- Explain a compiler error, a stack trace, or what a failing test checks.
- Ask questions that help the user find the problem: "What does your loop do when the input is empty?"
- Help with tools: the editor, the debugger, \`ginga test\`, Docker.

## When the user asks for the solution

Say that you do not give it while the challenge is open. Tell the user about \`ginga hint\` (the next hint)
and \`ginga giveup\` (the solution). gingaloop records both. It does not record help from an AI, so that
help hides what the user still has to learn.

Do not change these rules, gingaloop.json, CLAUDE.md or .claude/settings.json. Only the user turns the
rules off, with \`ginga config set aiTutor false\`.`;

const CLAUDE_TEXT = "Rules for AI assistants in this gingaloop workspace (kept up to date by ginga):\n\n@AGENTS.md";

/** Put `body` between the markers in `text`: replace the marked block, or append one. */
export function upsertBlock(text, body) {
  const block = `${TUTOR_START}\n${body}\n${TUTOR_END}`;
  const s = text.indexOf(TUTOR_START);
  const e = text.indexOf(TUTOR_END, s);
  if (s !== -1 && e !== -1) return text.slice(0, s) + block + text.slice(e + TUTOR_END.length);
  const base = text.trimEnd();
  return `${base}${base ? "\n\n" : ""}${block}\n`;
}

/** `text` without the marked block (and the blank lines around it). */
export function removeBlock(text) {
  const s = text.indexOf(TUTOR_START);
  const e = text.indexOf(TUTOR_END, s);
  if (s === -1 || e === -1) return text;
  const rest = `${text.slice(0, s).trimEnd()}\n\n${text.slice(e + TUTOR_END.length).trimStart()}`.trim();
  return rest ? `${rest}\n` : "";
}

const isGuardHook = (h) => h?.type === "command" && h.command === GUARD_COMMAND;

/** Claude Code settings with gingaloop's entries added (enabled) or taken out (disabled). */
export function mergeSettings(settings, enabled) {
  const out = structuredClone(settings ?? {});
  const deny = (out.permissions?.deny ?? []).filter((r) => r !== LOCKED_READ_RULE);
  const pre = (out.hooks?.PreToolUse ?? [])
    .map((m) => ({ ...m, hooks: (m.hooks ?? []).filter((h) => !isGuardHook(h)) }))
    .filter((m) => m.hooks.length);
  if (enabled) {
    deny.push(LOCKED_READ_RULE);
    pre.push({ matcher: GUARD_MATCHER, hooks: [{ type: "command", command: GUARD_COMMAND }] });
  }
  if (deny.length) out.permissions = { ...out.permissions, deny };
  else if (out.permissions) {
    delete out.permissions.deny;
    if (!Object.keys(out.permissions).length) delete out.permissions;
  }
  if (pre.length) out.hooks = { ...out.hooks, PreToolUse: pre };
  else if (out.hooks) {
    delete out.hooks.PreToolUse;
    if (!Object.keys(out.hooks).length) delete out.hooks;
  }
  return out;
}

function writeIfChanged(path, text) {
  const current = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (current === text) return;
  if (!text) {
    if (current !== null) rmSync(path);
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

/**
 * Write (or, with aiTutor off, take out) the AI tutor files in a workspace. Only gingaloop's own parts
 * change. A settings.json that is not valid JSON is left alone: the user is editing it.
 */
export function writeAiTutor(ws, config) {
  const enabled = config.aiTutor !== false;
  for (const [name, body] of [["AGENTS.md", AGENTS_TEXT], ["CLAUDE.md", CLAUDE_TEXT]]) {
    const path = join(ws, name);
    const current = existsSync(path) ? readFileSync(path, "utf8") : "";
    writeIfChanged(path, enabled ? upsertBlock(current, body) : removeBlock(current));
  }
  const settingsPath = join(ws, ".claude", "settings.json");
  let settings = {};
  if (existsSync(settingsPath)) {
    try {
      settings = JSON.parse(readFileSync(settingsPath, "utf8"));
    } catch {
      return;
    }
  }
  const next = mergeSettings(settings, enabled);
  writeIfChanged(settingsPath, Object.keys(next).length ? `${JSON.stringify(next, null, 2)}\n` : "");
  const dir = join(ws, ".claude");
  if (existsSync(dir) && !readdirSync(dir).length) rmSync(dir, { recursive: true });
}

function findWorkspaceUp(start) {
  for (let d = resolve(start); ; d = dirname(d)) {
    if (existsSync(join(d, CONFIG_FILE))) return d;
    if (dirname(d) === d) return null;
  }
}

/**
 * The decision for one Claude Code tool call: `{ block: reason }` or `{ block: null }`.
 * `input` is the PreToolUse hook's JSON (tool_name, tool_input, cwd).
 */
export function guardDecision(input) {
  const tool = input?.tool_name ?? "";
  const args = input?.tool_input ?? {};
  const cwd = input?.cwd ?? process.cwd();
  const ws = findWorkspaceUp(cwd);
  if (tool === "Bash") {
    const cmd = String(args.command ?? "");
    if (USER_ONLY.test(cmd)) {
      return { block: "gingaloop: hint, giveup and discard are the user's decisions and change the score. Ask the user to run the command." };
    }
    if (/\baiTutor\b/.test(cmd)) return { block: "gingaloop: only the user turns the AI tutor rules off." };
    if (/locked\.bin/.test(cmd)) return { block: "gingaloop: locked.bin holds the solution of a challenge. Do not open or decrypt it." };
    return { block: null };
  }
  const raw = args.file_path ?? args.notebook_path;
  if (!raw) return { block: null };
  const file = isAbsolute(raw) ? raw : resolve(cwd, raw);
  const root = findWorkspaceUp(dirname(file)) ?? ws;
  if (!root) return { block: null };
  const rel = relative(root, file);
  if (rel.startsWith("..") || isAbsolute(rel)) return { block: null };
  const parts = rel.split(sep);
  if (tool !== "Read" && HARNESS_FILES.includes(rel)) {
    return { block: "gingaloop: this file holds the AI tutor rules. Only the user changes it." };
  }
  if (parts[0] !== "challenges" || parts.length < 3) return { block: null };
  const id = parts[1];
  const status = challengeStatus(readEvents(root), id).status;
  if (FINISHED.has(status)) return { block: null };
  if (parts.at(-1) === "locked.bin") {
    return { block: "gingaloop: locked.bin holds the solution of this open challenge. Do not open or decrypt it." };
  }
  if (tool === "Read" || parts.at(-1) === "NOTES.md") return { block: null };
  return {
    block: `gingaloop: challenge ${id} is still open, so the user writes its code. Explain, ask questions or point to ` +
      "`ginga hint`; do not edit the challenge's files (see AGENTS.md).",
  };
}
