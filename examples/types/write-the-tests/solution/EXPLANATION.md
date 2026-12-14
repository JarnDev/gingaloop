# Write the tests for a duration parser: explanation

## Approach

Turn the contract into a checklist, and give each rule its own test, so that a failing test tells
you exactly which rule broke:

| Rule | Test | Bug it catches |
|---|---|---|
| each unit's weight | `test_each_unit_has_its_own_weight` (`1h`, `1m`, `1s` alone) | `minutes-as-seconds` |
| order h → m → s | `test_units_out_of_order_are_rejected` | `accepts-any-order` |
| each unit at most once | `test_repeated_unit_is_rejected` | `split-allows-repeats` |
| empty text is invalid | `test_empty_text_is_rejected` | `regex-allows-empty` |
| exact error message | `test_exact_error_message` checks `str(exc)` | `wrong-message` |

The reference keeps each rule in its own file (`test_item<N>_….py`, numbered like "What to test"),
and only the message file checks the message. One test that checks everything at once would still
catch every bug, but it can't tell you which rule a failure is about.

The starter's two example tests (`"45s"`, and an unknown unit checked only for `ValueError`) pass
on every buggy version on purpose: they show the harness and leave every catch to you.

## Under the hood

**`unittest` runs only what its discovery rules find.** The command `unittest discover -p
"test_*.py"` imports only the files whose name matches `test_*.py`. In each file it collects the
classes that extend `unittest.TestCase`. In each class it runs only the methods whose name starts
with `test`. Everything else is ignored, and no message says so. A test with another name or in a
file with another name does not run, and the run still ends with `OK`:

```
t/test_a.py   has: test_ok, test_message, ..., check_order   (no "test" prefix)
t/a_test.py   has the same tests                              (name does not match test_*.py)

Ran 5 tests in 0.000s     ← check_order and a_test.py are not counted
OK
```

Python works this way so that helper methods and helper files can live next to the tests. The wrong
mental model is "all code in the test folder runs". A suite where one test never runs is a suite
that does not check that rule. This is why the files are named `test_item<N>_….py` and the methods
`test_…`.

**The same test file imports a different `subject` each time.** `from subject import
parse_duration` looks for a module named `subject` in the folders of `sys.path`. The harness sets
`PYTHONPATH` to one implementation folder, so the folder you choose decides which file is
imported. The test file does not name a path, so it runs unchanged on the correct subject and on
each buggy copy:

```
PYTHONPATH=subject             python3 -m unittest …  → imports subject/subject.py
PYTHONPATH=bugs/wrong-message  python3 -m unittest …  → imports bugs/wrong-message/subject.py
```

The grader needs this to compare results: the suite must pass on the first and fail on each of the
others. So never import by path, and never copy the subject into the tests.

**`assertRaises(ValueError)` checks the type, not the message.** The context manager passes if the
code raises an exception of that type (or a subclass of it). It does not look at the text. The
buggy `wrong-message` still raises `ValueError`, only without the quotes around the input. To check
the message, keep the exception object and compare `str(...)`:

```python
with self.assertRaises(ValueError) as ctx:
    parse_duration("5d")
self.assertEqual(str(ctx.exception), "invalid duration: '5d'")
```

```
type only:    passes on the correct subject and on wrong-message
exact text:   passes on the correct subject
              fails on wrong-message: 'invalid duration: 5d' != "invalid duration: '5d'"
```

The wrong mental model is "a test that expects an error checks the error". It checks that some
error of the right type happens. Everything else in the contract needs its own assertion.

**A buggy version survives when no test input gives it a different result.** A test fails only
when the buggy code and the correct code give different results for the input of that test. Each
bug here differs from the correct code only on some inputs:

```
input    correct     minutes-as-seconds   accepts-any-order   regex-allows-empty   split-allows-repeats
"45s"    45          45                   45                  45                   45
"1m"     60          1                    60                  60                   60
"1h30m"  5400        3630                 5400                5400                 5400
"30m1h"  ValueError  ValueError           5400                ValueError           ValueError
""       ValueError  ValueError           ValueError          0                    ValueError
"1h2h"   ValueError  ValueError           ValueError          ValueError           10800
```

Read each column from the top. `"45s"` gives the same result on every version, so it catches no
bug. This is why the starter's example passes everywhere. `"1m"` and `"1h30m"` tell the wrong
weight apart. Only `"30m1h"` tells the wrong order check apart, only `""` the empty text, and
only `"1h2h"` the repeat. For a bug that returns a value where the correct code raises, the
failure message is `ValueError not raised`. So pick inputs from each input class of the contract:
one that is valid, and one for each rule that makes a text invalid.

## Complexity

Each test is O(1). The whole suite runs in milliseconds, so it's cheap to be thorough.

## Alternatives

- `subTest` loops over a table of `(text, expected)` pairs. They're compact, but name the table
  entries well, or a failure is hard to read.
- Property-based testing (Hypothesis) generates inputs automatically: e.g. "formatting a random
  number of seconds and parsing it back gives the same number". It's not in the standard library,
  but it's great at finding the cases you didn't think of.

## Common bugs

The hidden versions are mistakes people make when *writing* such a parser. A good suite catches all
of them:

- **Checking order with `==` instead of `<=`** (`bugs/accepts-any-order`).
- **A wrong weight** (`bugs/minutes-as-seconds`), invisible to any test without minutes in it,
  such as the starter's `"45s"`.
- **A regex with all-optional groups** (`bugs/regex-allows-empty`): `""` matches and returns 0.
- **Order checked between neighbors with `>`** (`bugs/split-allows-repeats`): `1h2h` passes.
- **A message that drifts** (`bugs/wrong-message`): still a `ValueError`, but without the quotes
  around the text. Only an exact `assertEqual` on `str(exception)` notices; `assertRaises` alone
  does not.

## Idioms

- One behavior per test; name tests after the rule (`test_repeated_unit_is_rejected`).
- A small helper (`assert_invalid`) for the repeated error-contract assertions.
- Assert the message, not just the type: `assertRaises(...) as ctx` then `str(ctx.exception)`.

## Level up

1. Add a round-trip property test: `parse_duration(format_duration(n)) == n` for many `n`.
2. Write the tests first for a new feature (`"1.5h"`), then extend the subject until they pass.
