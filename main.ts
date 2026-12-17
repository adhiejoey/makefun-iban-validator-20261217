// Twenty-Seven Shift: bulk IBAN checksum validator.
//
// One byte pass per file. Spaces are dropped and letters folded to upper
// case on the fly; nothing is split, matched, or converted to a big integer.
//
// The checksum trick: validating an IBAN moves its first four characters
// (country + check digits) behind the body, so the rearranged number is
// body followed by head. While scanning we only stream the body through
// mod 97 (a letter contributes two decimal digits, 10..35, a digit one),
// remember the head's expanded value, and finish each line with
//   (bodyMod * 10^6 + head) mod 97 == 1
// where 10^6 mod 97 = 27, because a well-formed head always expands to
// exactly six digits (letter letter digit digit). Hence the name.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// Byte -> checksum value: digit 0..9, letter (either case) 10..35.
// LF and space get their own codes so the hot loop needs one comparison
// for the common case; everything else is 255 (never part of an IBAN,
// which also covers every byte of a multi-byte UTF-8 letter).
const VAL = new Uint8Array(256).fill(255);
for (let d = 0; d < 10; d++) VAL[48 + d] = d;
for (let c = 0; c < 26; c++) {
  VAL[65 + c] = 10 + c; // A-Z
  VAL[97 + c] = 10 + c; // a-z
}
VAL[10] = 200; // LF
VAL[32] = 201; // space

// Body transition table: NEXT[(mod << 6) + value] is the new mod-97 after
// feeding one body character. Folding the multiply-and-reduce into a
// 97x36 table turns the inner loop into a single indexed load; building
// it costs a few thousand operations once, repaid on any bulk input.
const NEXT = new Uint8Array(97 * 64);
for (let m = 0; m < 97; m++) {
  for (let v = 0; v < 36; v++) {
    NEXT[(m << 6) + v] = v > 9 ? (m * 100 + v) % 97 : (m * 10 + v) % 97;
  }
}

function processBuffer(buf: Buffer): Buffer {
  // Typical answer lines are far shorter than the IBAN lines they judge;
  // start at half the input size and grow only for pathological inputs
  // (many empty lines, each still owed an "XX INVALID").
  let out = Buffer.allocUnsafe(Math.max(64, (buf.length >> 1) + 64));
  let op = 0;

  // Per-line state, reset at every LF.
  let pos = 0; // stripped length so far
  let ok = 1; // pattern so far: LLDD then alphanumerics
  let head = 0; // expanded value of the first four characters
  let body = 0; // streaming mod-97 of everything after them
  let cc0 = 0; // first stripped char if an ASCII letter (upper-cased)
  let cc1 = 0; // second stripped char likewise

  const finishLine = (): void => {
    if (op + 11 > out.length) {
      const bigger = Buffer.allocUnsafe(out.length * 2);
      out.copy(bigger);
      out = bigger;
    }
    const valid =
      ok === 1 && pos >= 15 && pos <= 34 && (body * 27 + head) % 97 === 1;
    if (cc0 !== 0 && cc1 !== 0) {
      out[op++] = cc0;
      out[op++] = cc1;
    } else {
      out[op++] = 88; // X
      out[op++] = 88; // X
    }
    out[op++] = 32; // space
    if (valid) {
      out[op++] = 86; // V
      out[op++] = 65; // A
      out[op++] = 76; // L
      out[op++] = 73; // I
      out[op++] = 68; // D
    } else {
      out[op++] = 73; // I
      out[op++] = 78; // N
      out[op++] = 86; // V
      out[op++] = 65; // A
      out[op++] = 76; // L
      out[op++] = 73; // I
      out[op++] = 68; // D
    }
    out[op++] = 10; // LF
    pos = 0;
    ok = 1;
    head = 0;
    body = 0;
    cc0 = 0;
    cc1 = 0;
  };

  for (let i = 0; i < buf.length; i++) {
    const b = buf[i];
    const v = VAL[b];
    if (v < 36) {
      // An alphanumeric character: the overwhelmingly common case.
      if (pos >= 4) {
        // Past 34 stripped characters the line is already too long to be
        // valid; keep counting its length but stop feeding the checksum.
        if (pos < 34) body = NEXT[(body << 6) + v];
      } else {
        if (pos < 2) {
          // Country code must be two letters; remember them upper-cased
          // for the answer line (b & ~32 folds a-z onto A-Z).
          if (v >= 10) {
            if (pos === 0) cc0 = b & ~32;
            else cc1 = b & ~32;
          } else {
            ok = 0;
          }
        } else if (v > 9) {
          ok = 0; // check positions must be digits
        }
        head = head * (v > 9 ? 100 : 10) + v;
      }
      pos++;
    } else if (v === 200) {
      finishLine();
    } else if (v !== 201) {
      // Neither alphanumeric, LF, nor a stripped space: pattern broken.
      // It still occupies a stripped position (and blocks the country
      // code if it lands in the first two, since cc0/cc1 stay unset).
      ok = 0;
      pos++;
    }
    // v === 201: a space, stripped wherever it sits.
  }
  // A final line with no trailing LF still gets its answer; a trailing
  // LF starts no further line, and empty input has no lines at all.
  if (buf.length > 0 && buf[buf.length - 1] !== 10) finishLine();

  return out.subarray(0, op);
}

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

let names: string[] = [];
try {
  names = readdirSync(inputDir).filter((name) => name.endsWith(".in"));
} catch {
  names = [];
}

if (names.length > 0) {
  for (const name of names) {
    const answer = processBuffer(readFileSync(inputDir + "/" + name));
    writeFileSync(outputDir + "/" + name.slice(0, -3) + ".out", answer);
  }
} else {
  // No mounted test cases: read candidates from stdin, answer on stdout.
  process.stdout.write(processBuffer(readFileSync(0)));
}
