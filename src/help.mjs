// Per-command help: `ginga <command> --help` and `ginga help <command>`.

export const COMMAND_HELP = {
  init: `ginga init [dir] [--rotation L,L] [--mode random|ordered] [--stack S] [--domains D,D] [--time HH:MM] [--engine docker|podman] [--default] [--yes]

Create a workspace (default: ~/gingaloop) and make it your default. Asks for the languages, their
order, stacks, domains and the daily time; the flags answer those questions, --default takes every
default. Existing files (README, .gitignore) are kept: missing lines are appended.
On a directory that already is a workspace (a clone on another machine, say), init only makes it
your default (asks first if you have another; --default switches without asking).`,

  new: `ginga new <lang> [--level N] [--area ID] [--type T] [--stack basics|ecosystem] [--domain D]

Generate a challenge now (uses Claude). Every option is optional:
  --level N    at most your earned level in that language (default: your level)
  --area ID    a practice area, see \`ginga coverage <lang>\` (default: the least covered)
  --type T     implement, fix-the-bug, refactor, extend, write-the-tests, trace, port,
               debug-from-symptom, optimize (default: the type most behind its share)
  --stack S    basics (standard library) or ecosystem (pinned libraries), when the language has one
  --domain D   an industry from \`ginga domains list\` (default: from your configured domains)`,

  daily: `ginga daily [--force]

Today's challenges (uses Claude): one per anchor language, or without anchors the next language from
the rotation; plus the extras rolled for today (see \`ginga rotation\`). A language whose gates are
met gets its promotion. When a review is due and no other review is open, it also makes the review,
as an optional extra. Each runs once per day (a rerun retries only what failed); --force makes one
more from the rotation. This is what the systemd timer runs.`,

  open: `ginga open [id]

Open the README and starter files in your editor (\`editor\` in gingaloop.json, else $VISUAL, $EDITOR,
then vi), from inside the challenge folder. The first open starts the timer that \`done\` suggests;
opening a paused challenge resumes it.`,

  pause: `ginga pause [id]

Pause the challenge's timer for a break. \`done\` suggests active time only, so breaks you pause for
don't count. Paused before any \`open\`, the timer starts paused.`,

  resume: `ginga resume [id]

Start the paused timer again. \`ginga open\` on a paused challenge resumes it too.`,

  timer: `ginga timer [id]

Show the challenge's timer: running or paused (and for how long), active minutes, and the pauses so far.`,

  test: `ginga test [id] [--watch]

Run the challenge's tests against your starter/ inside the sandbox. Nothing is recorded. --watch
reruns them whenever a file in starter/ or tests/ is saved, until Ctrl+C.`,

  hint: `ginga hint [id] [--yes]

Reveal the next hint, after saying what it costs (--yes skips the question). Recorded: each hint lowers the points this solve is worth (85%, 70%, 50%), and
2+ hints bring the challenge back as a review.`,

  done: `ginga done [id] [--minutes N]

Run the tests; when they pass, record the solve (points, streak, gates) and unlock the reference
solution and explanation. Asks for the minutes spent, suggesting the timer's active time (from your
first \`open\`, minus \`pause\`d breaks),
then compares them with the expected time (Claude's estimate × your pace): on pace within
±pace.tolerance, a struggle (the topic comes back as a review) above +pace.struggle. Fills the
empty "Time spent", "Hints used" and "Result" lines of NOTES.md; what you wrote there stays.`,

  giveup: `ginga giveup [id] [--reason R] [--yes]

Record a give-up and unlock the solution. The topic comes back as a review after 3, 7 and 21 days.
Asks what stopped you (enter skips; --reason answers it, --yes skips it): the answer goes to the
"What tripped me up" line of NOTES.md, and the review challenges of the topic aim at that point.
Also fills the empty "Hints used" and "Result" lines (and the time on the timer).`,

  discard: `ginga discard [id] [--reason R] [--yes]

Drop an open challenge that shouldn't count: broken, a near-duplicate, or not wanted. No penalty, no
review, no reveal. Generation forgets it, so its area, type and daily slot come back
(\`ginga daily\` makes a replacement). The folder stays, marked ⬛ discarded.`,

  flag: `ginga flag [id] [--reason R]

Note a problem with the challenge itself that isn't worth a discard: README wording that misleads,
a test that checks less than it says, a hint that points the wrong way. Asks what's wrong (--reason
answers it). It goes to a "## Flags" section of NOTES.md, dated; nothing else changes (no penalty,
any status). \`ginga review\` checks each flag against the README, tests and reference, and
\`ginga learn\` weighs them with the review when it writes rules for future challenges.`,

  guard: `ginga guard

The Claude Code hook behind the AI tutor rules (aiTutor in gingaloop.json, on by default). Claude Code
runs it before each Read, Edit, Write or Bash call in the workspace and passes the call as JSON on
stdin. While a challenge is open, it blocks edits to the challenge's files (NOTES.md excepted) and
reading locked.bin. It always blocks \`ginga hint\`, \`giveup\` and \`discard\` (the user's decisions),
and changes to the rules files. Exit 2 blocks the call; anything else lets it run.
Turn the rules off with \`ginga config set aiTutor false\`.`,

  review: `ginga review [id]

Ask Claude (uses tokens) to review your solution against the reference, after it's unlocked. It runs
the tests and its own edge-case probes in the sandbox and appends the review to NOTES.md. It reads
your notes too: what you flagged (\`ginga flag\`) or wrote in "What tripped me up" about the challenge
gets a verdict in an "About the challenge" section.`,

  learn: `ginga learn [id] [--report] [--yes]

Turn the latest review of a challenge (\`ginga review\`) into rules for the generator, so future
challenges don't repeat its mistakes: a wrong reference, a promise no test checks, an ambiguous
README. Besides the review it reads your part of NOTES.md (the fields, your flags, your own notes):
misleading wording you ran into counts. Advice about your own code is left out. Claude (uses
tokens) proposes the rules, you pick which to save:
  LESSONS.md       rules added to every future generation prompt (all languages, or one)
  IMPROVEMENTS.md  problems only a change to gingaloop itself would prevent
Both live in your workspace, so \`ginga commit\` versions them. Rules that could help every user can
go upstream as a pre-filled GitHub issue that you review before submitting: --report opens one per
rule without asking. Default id: the newest reviewed challenge nothing was learned from yet.`,

  rank: `ginga rank [--json]

Per language: level, points to the next one and what the gates still need, solves, give-ups,
average time and pace (your time ÷ Claude's estimate). Also your streak and freezes, the review
that's open, due or next, weak topics and what Claude has cost so far.
--json prints the same facts as JSON, for scripts.`,

  coverage: `ginga coverage [lang…] [--all] [--json]

Practice areas per language (generic and language-specific ★), how many challenges you've had in each,
and what unlocks next. --all lists every area with the level it unlocks at. Default: your rotation.`,

  list: `ginga list [--json]

Every challenge in the order it was created: date, language, level, type, where it came from
(daily, manual, "🔁 <topic>" for a review, named after the original challenge, or
"🥋 promotion to L<n>"),
status (open, solved, gaveup or discarded) and the id to pass to other commands.`,

  rotation: `ginga rotation [list]
ginga rotation set|add|remove <lang…>
ginga rotation mode random|ordered
ginga rotation anchor add|remove|set <lang…> | ginga rotation anchor none
ginga rotation extra <chance> [max]

The languages \`daily\` draws from. random: each language once per cycle, in shuffled order; ordered:
the list in order. Removing a language keeps its progress.

Anchors come every day, each in its own challenge, and replace the daily draw; the rest of the
rotation is the bag. Extras come on top: each day, each of [max] (default 1) comes with probability
<chance>, drawn from the bag, never a language already made that day. The roll depends only on the
date, so rerunning \`daily\` doesn't roll again. Extras wait while a challenge from an earlier day is
still open. \`extra 0\` turns them off; \`extra 1 2\` is two more every day.`,

  stack: `ginga stack [<lang> basics|mixed|ecosystem]

Without arguments, show each language's stack. basics: standard library only; ecosystem: also the
language's pinned libraries (pandas, vitest, GoogleTest…); mixed: some of each, by domain.`,

  domains: `ginga domains [list]
ginga domains set|add|remove <id…>

Industries your challenges are framed in (general = no framing). \`ginga domains\` shows yours; list
shows all of them. With others configured, general still comes up about 1 in 4 times.`,

  lang: `ginga lang list
ginga lang add <name>

List language profiles, or bootstrap one for a new language with Claude (a profile plus a validated
example).`,

  schedule: `ginga schedule install [--time HH:MM]
ginga schedule remove|status

A systemd user timer that runs \`ginga daily\` every day (Linux). Without systemd, it prints a cron
line to use instead.`,

  doctor: `ginga doctor [--pull]
ginga doctor --prune [--all] [--yes]

Check node, claude, the container engine and each rotation language's image. --pull downloads or
builds the missing images now. --prune removes images gingaloop built that no profile uses anymore
(older versions left by upgrades); --all removes every gingaloop image (rebuilt when next needed).
Official images such as python:3.12-slim are never removed.`,

  config: `ginga config [show] [--all] [--json]
ginga config get <key>
ginga config set <key> <value>
ginga config unset <key>

Read or change gingaloop.json. show lists the settings you changed; --all every setting (defaults
dimmed); --json the effective config for scripts. E.g. \`ginga config set claude.model opus\`,
\`ginga config set claude.maxBudgetUsd 2\`, \`ginga config unset sandbox.memory\` (back to the default).
Values are parsed as JSON when they can be (numbers, arrays, null). Rotation, stacks, domains and the
schedule have their own commands.`,

  commit: `ginga commit [--yes] [--push]

Stage the workspace and commit it with a message built from your progress log (solves, new
challenges, give-ups, level-ups, notes). Plain git, no Claude. --push pushes afterwards.`,

  push: `ginga push

Push the workspace repo, setting the upstream on the first push. Plain git.`,

  sync: `ginga sync

Keep several machines on one workspace: commit what's here (like \`ginga commit --yes\`), pull the
other machines' work with a rebase, then push. progress.jsonl merges line by line and the dashboard
and INDEX.md are rebuilt, so the usual case needs nothing from you; when both machines changed the
same file (a NOTES.md, say), nothing is merged and ginga says which file to settle by hand.
\`ginga config set sync.auto true\` makes \`daily\` sync before and after it generates.`,

  repo: `ginga repo [--print]

Open the workspace repo's web page (GitHub, GitLab, Forgejo…) in your browser. The address comes
from the \`origin\` remote, with any username or token removed, and is always printed; --print only
prints it. Without a browser (over ssh, say) it prints the address for you to open.`,

  validate: `ginga validate [dir] [--examples]

Check a challenge (or every built-in example with --examples): the solution passes, the starter fails,
every bug variant is caught, and the manifest and docs are complete.`,

  completion: `ginga completion bash|zsh

Print a shell completion script (commands, subcommands, flags, languages). Add to ~/.bashrc or
~/.zshrc:  source <(ginga completion bash)   (or zsh)`,

  sandbox: `ginga sandbox run --lang L [--stack S] [--dir D] [--cwd C] [--target T] [--impl I --tests S] -- <command>

Run a command in the language's sandbox (no network, read-only image, resource limits) on a throwaway
copy of D. --target, --impl and --tests set TARGET, IMPL and TESTS (write-the-tests runs the suite in
TESTS against the implementation in IMPL). Used by Claude while it writes or reviews a challenge.`,
};

const SUBCOMMANDS = {
  rotation: ["list", "set", "add", "remove", "mode", "anchor", "extra"],
  domains: ["list", "set", "add", "remove"],
  lang: ["list", "add"],
  schedule: ["install", "remove", "status"],
  config: ["show", "get", "set", "unset"],
  sandbox: ["run"],
  help: Object.keys(COMMAND_HELP),
};

/**
 * Bash completion script (zsh loads it through bashcompinit): commands, subcommands, each command's
 * flags (read from its help) and language ids where a language is expected.
 */
export function completionScript(shell, langs) {
  const cases = Object.entries(COMMAND_HELP).map(([name, help]) => {
    const flags = [...new Set([...help.matchAll(/--[a-z][a-z-]*/g)].map((m) => m[0]))];
    const words = [...(SUBCOMMANDS[name] ?? []), ...(["new", "stack", "coverage"].includes(name) ? langs : []), ...flags, "--help"];
    return `    ${name}) words="${words.join(" ")}" ;;`;
  });
  cases.push(`    help) words="${SUBCOMMANDS.help.join(" ")}" ;;`);
  const body = `# ginga completion (${shell}). Load it with:  source <(ginga completion ${shell})
_ginga() {
  local cur=\${COMP_WORDS[COMP_CWORD]} words
  if [ "$COMP_CWORD" -eq 1 ]; then
    COMPREPLY=($(compgen -W "${[...Object.keys(COMMAND_HELP), "help"].join(" ")} --help --version" -- "$cur"))
    return
  fi
  case "\${COMP_WORDS[1]}" in
${cases.join("\n")}
    *) words="" ;;
  esac
  COMPREPLY=($(compgen -W "$words" -- "$cur"))
}
complete -F _ginga ginga
`;
  return shell === "zsh" ? `(( $+functions[compdef] )) || { autoload -U compinit && compinit; }\nautoload -U +X bashcompinit && bashcompinit\n${body}` : body;
}
