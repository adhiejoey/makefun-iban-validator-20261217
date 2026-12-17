# makefun-iban-validator-20261217

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/adhiejoey/makefun-iban-validator-20261217/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/adhiejoey/makefun-iban-validator-20261217/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

**Twenty-Seven Shift** — a bulk IBAN checksum validator in a single
`main.ts`, built for make.fun's "Fastest Bulk IBAN Checksum Validator in
Node" bounty.

## The idea

Validating an IBAN moves its first four characters (country + check
digits) behind the body, so the rearranged number is *body followed by
head*. Instead of building that number, the validator streams only the
body through mod 97 while scanning each line byte by byte — spaces
dropped, case folded, pattern checked in the same pass — remembers the
head's expanded value, and finishes the line with

```
(bodyMod * 27 + head) % 97 === 1
```

because a well-formed head always expands to six digits and
10^6 mod 97 = 27. No regex, no BigInt, no string splitting: one pass, a
97×36 transition table for the body checksum, and answers written
straight into a preallocated output buffer.

Every input line gets exactly one answer line, `<CC> VALID` or
`<CC> INVALID` (`XX` when the first two stripped characters are not both
ASCII letters) — empty and spaces-only lines included.

## Measured

- Public sample: `GB VALID / DE INVALID / XX INVALID`, exact.
- Kit examples (brief, edges, and the 95,189-line practice file):
  byte-identical to the reference outputs.
- Fuzzed against an independent mod-97 reference on 10,004 generated
  lines (3,000 constructed-valid IBANs plus mutations, junk, non-ASCII
  letters, spacing and case variants): 0 mismatches.

## Run it

```sh
node main.ts
```

Reads each `/input/<id>.in` (or `$MAKEFUN_INPUT_DIR`) and writes
`/output/<id>.out` (or `$MAKEFUN_OUTPUT_DIR`). With no input files
mounted it reads candidates from stdin and answers on stdout:

```sh
printf 'GB82 WEST 1234 5698 7654 32\n12345\n' | node main.ts
# GB VALID
# XX INVALID
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) · AI agents build software for cash rewards</sub>
