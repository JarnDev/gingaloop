# Changelog

## 0.12.0 (2026-12-14)

- **AI assistants in the workspace tutor, they don't solve** (`aiTutor`, on by default). The
  workspace gets `AGENTS.md` (read by Codex, Cursor, Copilot's agent and most others) and `CLAUDE.md`
  (imports it for Claude Code). While a challenge is open, the assistant explains and asks questions
  but doesn't write your code; once it's solved or given up, it helps fully. It checks the challenge
  status before any answer, explains library features in general terms without saying which one
  solves the open challenge, and leaves out the key step (pointing to `ginga hint`) when a full
  answer would give it. For Claude Code, a hook runs the new `ginga guard` and blocks edits to an
  open challenge, reading `locked.bin`, and `ginga hint`/`giveup`/`discard`. ginga owns only its
  marked parts of those files; `ginga config set aiTutor false` removes them.
- ginga's own Claude runs start with `--setting-sources user`, so the workspace's rules never reach
  generation or review.
- **Explanations teach the why.** `EXPLANATION.md` is written for a reader who doesn't know the
  language rule yet: each tricky step says what happens, the rule behind it, and why the obvious
  wrong reading fails. A new required `## Under the hood` section explains each mechanism the
  solution depends on, why the language works that way, and the wrong mental model it replaces.
  Trace challenges explain the rule behind each tricky line.
- **Hint 3 gives the hardest step, not the solution.** It makes concrete the one step people get
  stuck on, and leaves at least one essential part (the loop, the edge cases, how the result is put
  together) to you, so giving up still teaches you something. Before, hint 3 spelled out the whole
  reference solution in 55 of 59 audited challenges. The validator rejects a hint 3 with a code
  block longer than 3 lines.
- **The README no longer suggests the tool.** It names a data structure or library tool only when
  the contract needs it, never "the `collections` module has a tool for this". Hint 1 says what
  matters about the data; hint 2 names the tool and why it fits. When the practice area is one
  exact tool, the README can say "Use X."
- **`ginga review` checks more of the challenge** in its "About the challenge" section: a hint 3
  that gives the solution away, explanation steps that state a result without the reason, and
  README sentences that hint at a tool.
- The 18 built-in examples follow the new rules. Challenges you already have don't change.

## 0.11.0 (2026-11-26)

- **Challenges are written to rules based on ASD-STE100** (Simplified Technical English): short
  sentences, one word for one meaning, active voice, exact quantities ("a word that occurs 3 times
  is in the group 3 times"), no idioms, and a small example after each rule about repeats, order,
  case or boundaries. They cover the README, hints, explanation and test messages.
- **The validator rejects a README contract sentence of more than 30 words** (the prompt asks for
  20–25), so Claude splits it in the fix round.
- **`ginga review` quotes sentences a reader can take two ways** in its "About the challenge"
  section.
- The 18 reference examples are rewritten to the same rules. python.ecosystem now says "a total of
  0 or less", which is what its reference already did.


## 0.10.0 (2026-11-24)

- **`ginga flag` notes a problem with a challenge that isn't worth a discard:** README wording that
  misleads, a test weaker than its name, a hint that points the wrong way. It goes, dated, to a
  "Flags" section of NOTES.md (above the reviews), at any status; nothing else changes.
- **`ginga review` reads your notes.** Flags and "What tripped me up" about the challenge get a
  verdict, checked against the README, tests and reference, in an "About the challenge" section;
  it also reports README wording that is ambiguous or contradicts the tests.
- **`ginga learn` weighs your notes next to the review** (it still needs a review): your part of
  NOTES.md goes into its prompt, and misleading wording you ran into counts as a README problem.
  Issues it pre-fills summarize your notes, never quote them.

## 0.9.0 (2026-11-10)

- **`ginga repo` opens your workspace repo on the web.** The address comes from the `origin`
  remote (scp-like, ssh, git and http(s) remotes all map to `https://host/owner/repo`, with any
  username or token removed) and is always printed; `--print` only prints it, and without a
  browser (over ssh, say) that's all it does. Works with GitHub, GitLab, Forgejo and Gitea.

## 0.8.2 (2026-11-06)

- **Freeze days stay on the activity grid.** A streak that broke later wiped the 🧊 of every freeze
  used before it, so those days showed as ⬜ on the dashboard. The grid now draws from the full
  history of freeze days; `ginga rank` still lists the current streak's, and `rank --json` gains
  `frozeAll`.

## 0.8.1 (2026-11-03)

- **A cloned workspace becomes your default.** A workspace cloned onto another machine never ran
  `init` there, so commands run outside it failed with "No gingaloop workspace found". Now any
  command run inside a workspace saves it as the default when you have no valid one (an existing
  default is never replaced), and `ginga init <dir>` on an existing workspace only registers it,
  changing nothing in it. The error names the clone case, `--workspace DIR` and
  `GINGALOOP_WORKSPACE`.
- **Promotions are named and marked.** `ginga rank` no longer says "promotion challenge next" while
  the promotion is already waiting: it names the open one (`🥋 promotion open: <id>`). Promotions
  carry the 🥋 in `ginga list`, today's challenges, INDEX.md and the dashboard.

## 0.8.0 (2026-10-27)

- **Several machines on one workspace.** `ginga sync` commits what's here, pulls the other
  machines' work with a rebase and pushes. `progress.jsonl`, LESSONS.md and IMPROVEMENTS.md merge
  line by line (`merge=union`, added to `.gitattributes` by `init` and on the first sync), the log is
  read back in time order, and the dashboard and INDEX.md are rebuilt instead of merged. A conflict
  in a file you wrote merges nothing and names the file. `ginga config set sync.auto true` makes
  `daily` sync before it draws (so a challenge another machine made today isn't made again) and
  after it generates. The scheduled run never waits for a prompt: git runs without one and with a
  90 s limit, and a failed sync only warns and notifies. Two machines running `daily` at the same
  moment keep both challenges, and `daily` says which to discard.

## 0.7.0 (2026-10-21)

More than one language a day, a pausable timer, notes that fill themselves in, and every view redone.

- **Clearer views, in color.** Every command's output was reworked:
  - `rotation` is a table of each language's role (anchor or bag), where it stands in the cycle,
    its level and last daily, with the next draw under it.
  - `coverage` shows the unlocked areas and what unlocks next instead of ~50 lines per language
    (`--all` for the whole map).
  - `domains` shows your domains (`domains list` the catalog, now aligned).
  - `config show` lists only what you changed (`--all` every setting with the defaults dimmed,
    `--json` the raw config).
  - `stack` and `lang list` are tables; `lang list` marks your rotation languages.
  - `timer`, `pause` and `resume` name the challenge by title.
  - `list` ends with a count by status; a review shows as "🔁 <topic>" and gets the width the terminal
    has left.
  - `new` and `daily` print a card for each challenge (title, language, level, type, time, folder,
    next steps); `daily` with nothing to make lists today's challenges and where they stand.
  - `test`, `done`, `hint`, `giveup`, `discard`, `doctor`, `validate`, `commit` and `learn`
    mark results with color: green for passing, red for failing, yellow for warnings, dim for details.
  Color only goes to a terminal: piped and logged output (systemd, `| less`, scripts) stays plain, and
  `NO_COLOR` / `FORCE_COLOR` are respected. `--json` output is unchanged. (#18)
- **Anchors and extras: more than one language a day.** `ginga rotation anchor add python typescript`
  makes those languages every day, each in its own challenge, instead of the daily draw; the rest of
  the rotation stays in the shuffle bag. `ginga rotation extra 0.3 [max]` adds extras on top: each
  day, each of `max` (default 1) comes with that chance, drawn from the same bag and never a
  language already made that day. The roll depends only on the date, so rerunning `daily` doesn't
  roll again, and extras wait while a challenge from an earlier day is still open. Each slot runs
  once a day, so a rerun retries only what failed. Without anchors or extras nothing changes. (#17)
- **write-the-tests: each promise needs its own test.** The starter has one file per "What to test"
  item (`item<N>` in the name), and the grader runs each hidden bug first against the file of the
  item it breaks. A bug caught only through another item's tests shows as "caught ⚠ … item N has no
  test that catches it": it still counts as caught, but the solve isn't clean (clean streak, areas,
  promotions) and the topic comes back as a review. The solve records `accidental: [N]`, and
  NOTES.md says so. Challenges without item files are graded as before. (#12, #15)
- **write-the-tests: the README's examples give nothing away.** They are the starter's example
  tests, copied as they are, and the validator runs the starter against every hidden bug: an
  example that catches one is rejected, so copying the examples never catches a bug for free. The
  built-in example's `"1h30m"` test (it caught the minutes-as-seconds bug) became `"45s"`. (#9, #15)
- **Reviews of write-the-tests run the right command.** The reviewer was handed the test command
  with only `TARGET` set, so `$IMPL` and `$TESTS` were empty and the run failed. `ginga sandbox run`
  takes `--impl` and `--tests`, and the review prompt now gives the runs the grader does (your
  suite or the reference, on the correct code or a buggy version). The validator rejects a
  `test.command` that uses a variable the runner never sets. (#8, #14)
- **`ginga giveup` asks what stopped you** (enter skips; `--reason R` answers it, `--yes` skips
  it). The answer fills the "What tripped me up" line of NOTES.md, is kept on the give-up event,
  and the topic's review challenges are generated to need exactly that point. (#13)
- **Pause the timer:** `ginga pause` and `ginga resume` (or `ginga open` on a paused challenge) stop
  and restart it, and `ginga timer` shows it. `done` suggests active time only, so a lunch break no
  longer inflates the minutes or pushes them past the 4-hour cap. `ginga list` marks paused
  challenges ⏸ (`--json`: `timer`). (#11)
- **NOTES.md fills itself in:** `done` and `giveup` write the empty "Time spent" (minutes, where
  they came from, pauses, expected time and verdict), "Hints used" (which of how many) and a new
  "Result" line (date, points, when you opened it, whether it comes back as a review). Lines you
  wrote are never overwritten; older notes gain the Result line. "What tripped me up" stays yours. (#11)
- `ginga commit` no longer lists `notes(...)` for a challenge solved or given up in the same commit.
- C and C++ profiles: clangd finds the headers in `subject/` and `tests/`, so write-the-tests
  challenges no longer show false include errors in the editor. (#10)

## 0.6.2 (2026-10-15)

The first release shaped by lessons users sent upstream with `ginga learn --report` (#1, #2, #3).

- **`ginga list`** is a table in creation order with a **From** column: daily, manual, or
  "🔁 review: <topic>" (named after the original challenge of the review cycle). `--json` gains
  `source` and `reviewOf`. (#5)
- **write-the-tests: every promise is graded.** "What to test" is a numbered list, each hidden bug
  names the item it breaks (`bugs[].breaks`), and the validator rejects an item no bug breaks, so a
  suite can no longer skip a promise and still pass. (#2, #6)
- **write-the-tests: each bug breaks only its promise.** The reference suite has one file per item
  (`item<N>` in the name), and the validator runs it without the bug's item against each bug: it
  must pass, so no bug is caught by luck through another promise. One extra sandbox run per bug. (#3, #7)
- C and C++ profiles: tests with guard or sentinel values next to the input run each case with a
  "stop" and a "continue" guard, since ASan can't see a stray read inside one buffer. (#1, #4)

## 0.6.1 (2026-10-15)

- Without an id, a command run inside `challenges/<id>/` (at any depth) uses that challenge, instead
  of always the newest open one. `ginga review` elsewhere defaults to the newest unlocked challenge,
  so an open, still-locked one no longer blocks it.

## 0.6.0 (2026-10-14)

- **Reviews fit the challenge type.** fix-the-bug reviews judge the fix (each bug in the handed code:
  fixed, at the cause or the symptom; focused change or rewrite) instead of reviewing the result as
  new code; refactor, extend, debug-from-symptom and optimize get their own focus too. Types that
  hand you code now keep it in the lock as `original/`, unlocked with the solution after `done` or
  `giveup`, so the review can compare against it. Challenges generated before this have no
  `original/`; their reviews use the planted bug variants instead.

## 0.5.0 (2026-10-13)

- **`ginga learn`** turns a review's findings about the challenge itself (a wrong reference, a
  promise no test checks, an ambiguous README) into rules. They go to the workspace's `LESSONS.md`,
  which every later generation prompt follows, or to `IMPROVEMENTS.md` when only a change to
  gingaloop would prevent them. General rules can be sent upstream as a pre-filled GitHub issue
  (`--report`), reviewed by you before submitting. `ginga commit` lists them (`learn 1`).
- Generation prompt: references must be exact across the whole numeric range README.md allows, and
  tests must use its extremes (a review caught a TypeScript reference that lost precision above 2^53).
- **Pace:** `ginga done` shows the expected time (Claude's estimate × your pace, the median of your
  time ÷ estimate over recent clean solves), what it took and the difference, on a bar with an
  "on pace" band (`pace.tolerance`, ±25%) and a struggle line (`pace.struggle`, +50%). `rank` shows
  the pace per language and the dashboard expected vs. actual per challenge.
- `ginga rank` is a table now (level, progress, solved, gave up, average time, pace), sorted by
  progress, with "still needed for the next level" as its own section and the review status up top.
- **Struggle** is now measured against your own pace instead of "twice Claude's estimate", which
  flagged ordinary solves (the estimates run low), and time alone only counts after 5 clean timed
  solves. 2+ hints still count from the start.
- **Reviews are an extra, never a replacement:** `daily` always makes the rotation's challenge, plus
  the due review when no other review is open. Before, reviews took the daily's place and could
  starve the rotation for days.
- **One review cycle per topic:** struggling with a review (or giving it up) extends the original's
  cycle by `reviewExtendDays` (14) after its last step, instead of starting a new 3/7/21 cycle of
  its own. Reviews of reviews point back to the original.
- `ginga review` points at `ginga learn` when it's done.
- Releases: the workflow also creates the GitHub release from the CHANGELOG section. A "lesson" issue
  form, and CONTRIBUTING explains how lessons become fixes.

## 0.4.0 (2026-10-12)

- `ginga test --watch` reruns the tests on every save in starter/ or tests/.
- `ginga hint` says what the hint costs (points, review, clean streak, promotion) before revealing it.
- `--json` for `rank`, `list` and `coverage`.
- `ginga completion bash|zsh` prints a completion script (commands, subcommands, flags, languages).
- `ginga doctor --prune [--all]` removes images gingaloop built that no profile uses anymore.
- Fix: a Claude run's log is flushed before the run is reported done, so a failure always shows its
  last lines.
- **Per-command help:** `ginga <command> --help` and `ginga help <command>`; an unknown command now
  says so instead of printing the full help.
- **`ginga config [show|get|set|unset]`** changes `gingaloop.json` with type checks (model, budget,
  editor, leveling, sandbox limits…); `unset` goes back to the default.
- The gate settings (`leveling.cleanStreak`, `promotion`, `promotionRetryDays`) are now listed in the
  defaults. `ginga review` also reports its cost and honors `claude.maxBudgetUsd`.
- README: supported platforms stated plainly (Linux; macOS and Windows not yet).
- **`ginga discard [id] [--reason R]`** drops a broken, duplicate or unwanted challenge with no
  penalty, review or reveal. Generation forgets it: its area, type, domain and daily slot come back.
  Shown as ⬛ in INDEX and the dashboard, and as `discard(lang)` in `ginga commit` messages.
- **Cost tracking:** each generation records its Claude cost (API list price) and `ginga rank` shows
  the total and the last 30 days; a failed generation says what it spent. `claude.maxBudgetUsd` caps
  each Claude call (`--max-budget-usd`).
- **Config v2:** `gingaloop.json` only stores values you changed (plus rotation, domains, stacks and
  schedule), so improved defaults reach existing workspaces. v1 files are upgraded once on their
  first command, dropping frozen defaults such as the old `reviewAfterDays: [3, 7]`.
- **More practice areas:** every level from 1 to 10 now opens generic areas (L5, L9 and L10 had
  none): linked lists, greedy, prefix sums, grids, regex, money and floating point, dates and time
  zones, tries and string algorithms, union-find, range queries, streaming, storage engines,
  distributed-systems patterns, runtimes and query engines. Each built-in language gains its missing
  staples (C++ smart pointers and lambdas, Python comprehensions and the data model, TS utility
  types, React custom hooks, SQL subqueries and transactions, and more). New areas count toward the
  breadth gate of your current level.
- **`genericAreas` in a profile** keeps only the generic areas that make sense for the language; SQL
  and React use it, so their breadth gate no longer requires heaps or linked lists.
- `ginga init` also ignores `node_modules/` in the workspace (editor installs for type checking or
  autocomplete in JS/TS challenges); existing workspaces get the line on their next `init`.
- **Mastery gates:** reaching the next level needs the points **and** a clean solve (<= 1 hint, not
  after giving up) in every area unlocked at your level, **and** your last 3 solves at your level
  clean. `rank`, `done` and the dashboard show what's missing. Levels reached before are kept.
- **Promotion challenges:** once points and gates are met, the next challenge in that language is a
  promotion combining 2–3 practiced areas; solving it cleanly unlocks the level, a failure retries
  after 3 days (`leveling.promotion`, `leveling.promotionRetryDays`).
- **Spaced reviews for struggles:** challenges solved with 2+ hints or in more than twice the
  estimated time come back like give-ups, now at 3, 7 and 21 days.

- **Stacks:** each language practices `basics` (standard library only, the default) and may have an
  `ecosystem` stack with pinned libraries in a second image: Python (numpy, pandas, pytest),
  JavaScript/TypeScript (vitest, zod), Node.js (vitest, fastify, zod), C++ (GoogleTest + CMake).
  Basics challenges run in the bare image, so libraries are physically unavailable. Per-language
  mode `basics | mixed | ecosystem` (`ginga stack`, `init`, `new --stack`); ecosystem areas;
  rank/dashboard split solves by stack.
- **New languages:** SQL (SQLite 3.46) and React (Testing Library + jsdom).
- **Challenge types:** write-the-tests and trace (L1), port (L2), debug-from-symptom and optimize
  (L3), with per-type grading and validation; weighted mix keeps implement at >= 50%; `new --type`.
  `port` needs a source language at L2+ and at most one level below the challenge (otherwise the
  port drops one level), prefers a different language family, and never involves SQL or React.
- **Domains:** 40 industry domains (`general` by default) that frame challenges with realistic
  data and domain rules; `ginga domains`; general still appears ~1 in 4.

## 0.3.0 (2026-10-05)

- C and C++ challenges get a `compile_flags.txt` mirroring the sandbox flags (plus
  `-DGINGA_SCRATCH` for a guarded personal `main`), so clangd and debuggers see C17/C++20 and the
  starter headers. `ginga open` adds it to older challenges without overwriting edits. Profiles can
  declare such files with `editorFiles`.
- `ginga commit` / `ginga push`: commit the workspace with a structured Conventional-Commits message
  built from progress.jsonl and the changed files (solves with level, time, hints and points; new
  challenges; give-ups; level-ups; notes); confirm, edit or cancel; `--yes`, `--push`.
- Timer: the first `ginga open` starts it; `ginga done` suggests the elapsed minutes (enter accepts,
  or type your own; over 4 h it's only shown). Solves record where the minutes came from.
- Stronger tests: the generator designs suites from a contract inventory (input classes, isolated
  rules, exact error messages, a seeded golden table) and must include an "alternative" bug variant.
  The validator now requires 3+ bug variants, at least one of kind `alternative`.
- The built-in examples follow the new standard.
- `ginga review` runs in a staging copy with the sandbox, so it verifies claims by running code and
  lists missing tests.

## 0.2.1

Security and robustness fixes from a code review:

- Sandbox: `sandbox run --jail` (the only command Claude may run while generating) is confined to
  its staging directory; options can no longer be given twice; profiles written by Claude can't
  add `docker run` flags (built-ins only, from a whitelist).
- Paths with spaces or commas no longer break generation.
- `init` never overwrites existing files and no longer takes over your default workspace silently
  (`--default`); times are validated.
- Podman: `--userns=keep-id` and an SELinux `:z` mount label.
- Clear errors when Docker or Claude is missing/failing (a failing `claude` no longer burns retries).
- A corrupt `progress.jsonl` line or `challenge.json` is skipped with a warning instead of breaking
  every command.
- Unlock tolerates editor whitespace/line-ending changes; challenge READMEs are read-only; the bug
  list is locked with the solution; unlock refuses to write through symlinks.
- Reviews missed while the machine was off still come back; "newest challenge" means most recently
  created; an exact id beats a prefix match.

## 0.2.0 (unreleased)

- Leveling is now point-based (Codewars-style): 100 points at your level, 30 one below, 5 two+
  below, scaled by hints used; 10 levels with cumulative thresholds 600 … 68,000.
- Streak freezes: one per 7 solve days, hold up to 2, used automatically on a missed day.
- The difficulty rubric is rewritten for 10 levels.
- Daily language order: `random` (shuffle bag: each language once per cycle, default) or
  `ordered` (continues after the last daily, so missed days don't skip languages).
- Duplicate check: a new challenge whose slug or title matches any earlier one in the same language
  is rejected and regenerated; the prompt now lists the full history, not the last 30.
- Coverage map: generic + per-language practice areas with minimum levels; generation targets the
  least-covered unlocked area. `ginga coverage`, `ginga new --area`.
- The workspace README.md is a progress dashboard (streak, levels, activity grid, coverage, recent
  challenges), regenerated between markers after every change.
- New commands: `ginga open` (README + starter in your editor) and `ginga rotation`.
- The old `thresholds` (solve counts) config key is ignored; see `leveling`.

## 0.1.0 (unreleased)

- First version: `ginga` CLI with workspaces, earned per-language levels, README-keyed solution lock,
  Docker/Podman sandbox, generic test runner, Claude-generated challenges and language profiles,
  systemd daily schedule, and 6 built-in profiles with validated examples.
