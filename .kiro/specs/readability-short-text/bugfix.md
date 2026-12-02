# Bugfix: Readability check fails on short text

## Current behaviour
The `checkReadability` function applies the Flesch-Kincaid grade-level formula to every `say` string and choice `label`. For very short text (especially single-word labels like 'Decline', 'Answer'), the formula yields meaningless results:
- 'Decline' (2 syllables, 1 word, 1 sentence) → grade 20.2
- 'Answer' (2 syllables, 1 word, 1 sentence) → grade 8.4

These scores falsely fail the grade-8 threshold, blocking real drills in `apps/last-call/drills/` and `apps/haunted-inbox/drills/`.

## Expected behaviour
Flesch-Kincaid should only be applied to text with at least 10 words; shorter text should instead fail only if any single word is longer than 14 letters.

## Unchanged behaviour
- All other validator rules remain unchanged.
- The grade-8 threshold (`maxGrade: 8.0`) remains for qualifying text.
- The `computeFK` helper is unchanged (it correctly implements the formula).

## Root cause
The Flesch-Kincaid formula is designed for passages of at least 100 words; its terms produce extreme values when `words` equals 1. The sentence count becomes 1 by the `split(/[.!?]+/)` rule, so `words/sentences` is 1. The syllable term `11.8 * (syllables / words)` dominates. For a 2‑syllable word like "Decline", `syllables/words = 2`, yielding `11.8 * 2 - 15.59 = 8.01` plus the `0.39 * (words/sentences) = 0.39` term, total ≈ 8.4. With "Decline" (3 syllables per the vowel‑group counter) the grade inflates further.

## Fix
1. In `checkReadability`, before calling `computeFK`, count the words in the text.
2. If the word count is 10 or more, apply the FK grade check as before.
3. If the word count is fewer than 10, skip the grade check and instead check that no individual word exceeds 14 letters. If any word exceeds 14 letters, report a validation error.
4. Add a regression test for the short‑text path.
5. Add a fast‑check property: for any string of fewer than 10 short words, `checkReadability` reports no grade error.

## CLI issues to fix (found by hooks)
a) `skeleton/src/validator/cli.ts` must skip `node_modules`, `dist` and `.git` when walking for `drills/**/*.json`.
b) When file paths are passed as arguments, the CLI must validate only those files (the PostFileSave hook passes the saved path).