import { drawInt } from "../random";

/** The Cipher's secret rules: pure, exact (BigInt) and never hangs. */

export const SECRET_LENGTH = 9;
export const DIGITS = "0123456789";
export const OPERATORS = "+−×÷^=";
/** Every tile a guest can place. */
export const TILES: readonly string[] = [...DIGITS, ...OPERATORS];
/** A power may not grow past this many bits, so `9^9^9…` can't hang the game. */
const MAX_POWER_BITS = 4096;

export type SecretCheck = { ok: true } | { ok: false; reason: string };

class Invalid extends Error {}

const isDigit = (t: string) => t.length === 1 && DIGITS.includes(t);
const isOperator = (t: string) => t.length === 1 && OPERATORS.includes(t);

/** The value of one side, exactly. Throws `Invalid` with the reason a rule is broken. */
function evaluate(side: readonly string[]): bigint {
  // Numbers and operators, with no leading zero.
  const nums: bigint[] = [];
  const ops: string[] = [];
  for (let i = 0; i < side.length; ) {
    let j = i;
    while (j < side.length && isDigit(side[j]!)) j++;
    const digits = side.slice(i, j).join("");
    if (digits.length > 1 && digits.startsWith("0")) throw new Invalid("no number can have a leading zero");
    nums.push(BigInt(digits));
    if (j < side.length) ops.push(side[j]!);
    i = j + 1;
  }
  // ^ first, right to left.
  const powed: bigint[] = [];
  const rest: string[] = [];
  for (let i = 0; i < nums.length; ) {
    let j = i;
    while (ops[j] === "^") j++;
    let value = nums[j]!;
    for (let k = j - 1; k >= i; k--) value = power(nums[k]!, value);
    powed.push(value);
    if (j < ops.length) rest.push(ops[j]!);
    i = j + 1;
  }
  // × and ÷, then + and −, left to right.
  const terms: bigint[] = [powed[0]!];
  const signs: string[] = [];
  for (let i = 0; i < rest.length; i++) {
    const op = rest[i]!;
    const n = powed[i + 1]!;
    if (op === "×") terms[terms.length - 1] = terms[terms.length - 1]! * n;
    else if (op === "÷") terms[terms.length - 1] = divide(terms[terms.length - 1]!, n);
    else {
      signs.push(op);
      terms.push(n);
    }
  }
  return terms.reduce((sum, t, i) => (signs[i - 1] === "−" ? sum - t : sum + t));
}

function power(base: bigint, exp: bigint): bigint {
  if (base === 0n && exp === 0n) throw new Invalid("0^0 isn't allowed");
  if (base <= 1n) return exp === 0n ? 1n : base;
  if (exp > BigInt(MAX_POWER_BITS) || BigInt(base.toString(2).length) * exp > BigInt(MAX_POWER_BITS)) throw new Invalid("that power is too large to work out");
  return base ** exp;
}

function divide(a: bigint, b: bigint): bigint {
  if (b === 0n) throw new Invalid("can't divide by zero");
  if (a % b !== 0n) throw new Invalid("every ÷ must divide exactly");
  return a / b;
}

/** Whether these tiles are a valid secret, and if not, the first rule they break. */
export function checkSecret(tiles: readonly string[]): SecretCheck {
  try {
    if (tiles.length !== SECRET_LENGTH) throw new Invalid(`a secret takes exactly ${SECRET_LENGTH} tiles (${tiles.length} so far)`);
    if (tiles.some((t) => !TILES.includes(t))) throw new Invalid("that isn't a tile");
    if (tiles.filter((t) => t === "=").length !== 1) throw new Invalid("a secret needs exactly one =");
    for (let i = 1; i < tiles.length; i++) if (isOperator(tiles[i]!) && isOperator(tiles[i - 1]!)) throw new Invalid("no two operators can sit side by side");
    if (isOperator(tiles[0]!) || isOperator(tiles[tiles.length - 1]!)) throw new Invalid("no operator at either end");
    const at = tiles.indexOf("=");
    const left = evaluate(tiles.slice(0, at));
    const right = evaluate(tiles.slice(at + 1));
    if (left !== right) throw new Invalid("the two sides are not equal");
    return { ok: true };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, reason: e.message };
    throw e;
  }
}

/** Valid secrets to fall back on, so a draw always ends. */
const FALLBACKS = ["123+4=127", "9−9×1+0=0", "2×3^2=9×2", "84÷12=3+4", "1+2×3=5+2", "1×0+5=5+0", "2^3^2=512"]
  .map((s) => [...s])
  .filter((t) => checkSecret(t).ok);

/** Random tiles for one side of length `n`: numbers and operators in turn, never two operators together. */
function drawSide(seed: number, n: number): [string[], number] {
  const side: string[] = [];
  for (let i = 0; i < n; i++) {
    let r: number;
    const wantOperator = i > 0 && i < n - 1 && !isOperator(side[i - 1]!);
    [r, seed] = drawInt(seed, 0, 9);
    if (wantOperator && r < 4) {
      [r, seed] = drawInt(seed, 0, 4);
      side.push("+−×÷^"[r]!);
    } else {
      [r, seed] = drawInt(seed, 0, 9);
      side.push(String(r));
    }
  }
  return [side, seed];
}

/**
 * A random valid secret from the seed: a random left side whose value is a whole number that fits the right
 * side's digits. Returns the secret, the advanced seed and how many attempts it took; after `MAX_ATTEMPTS`
 * it falls back to a fixed valid secret.
 */
export const MAX_ATTEMPTS = 2_000;
export function drawSecret(seed: number): [string[], number, number] {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let k: number;
    [k, seed] = drawInt(seed, 1, 4);
    let left: string[];
    [left, seed] = drawSide(seed, SECRET_LENGTH - 1 - k);
    let value: bigint;
    try {
      value = evaluate(left);
    } catch {
      continue;
    }
    const digits = value.toString();
    if (value < 0n || digits.length !== k) continue;
    const secret = [...left, "=", ...digits];
    if (checkSecret(secret).ok) return [secret, seed, attempt];
  }
  let i: number;
  [i, seed] = drawInt(seed, 0, FALLBACKS.length - 1);
  return [[...FALLBACKS[i]!], seed, MAX_ATTEMPTS];
}
