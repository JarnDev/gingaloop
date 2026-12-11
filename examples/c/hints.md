## Hint 1
Do not count separators. Two spaces in sequence, or a space at the start, give a wrong count.
Find where each word *starts* instead.

## Hint 2
Keep one flag: "is the current character in a word?". A word starts when the character is not a
space and the flag is off.

## Hint 3
Count a word at its first character, not at its end. Then the last word needs no special
step after the loop. Cast each character to `unsigned char` before you call `isspace`.
