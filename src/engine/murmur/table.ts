import { NEARNESS_DATA, NEARNESS_PASSWORDS, NEARNESS_WORDS } from "../../content/murmur/nearness-table";
import passwordsJson from "../../content/murmur/passwords.json";

/** Server/engine-only table of Password banned lists and Nearness rows. */
export interface MurmurTable {
  passwords: Record<string, readonly string[]>;
  nearness: Record<string, readonly (readonly [string, number])[]>;
}

let packed: Uint16Array | null = null;
/** The packed table, decoded from base64 once, on the first row a match asks for. */
function unpack(): Uint16Array {
  if (packed) return packed;
  const binary = atob(NEARNESS_DATA);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  packed = new Uint16Array(bytes.length / 2);
  for (let i = 0; i < packed.length; i++) packed[i] = bytes[2 * i]! | (bytes[2 * i + 1]! << 8);
  return packed;
}

/** One Password's row from the packed table, nearest first, without the Password itself. */
function rowOf(r: number): (readonly [string, number])[] {
  const data = unpack();
  const width = NEARNESS_WORDS.length;
  const row: [string, number][] = [];
  for (let i = 0; i < width; i++) {
    const tenths = data[r * width + i]!;
    if (tenths > 0) row.push([NEARNESS_WORDS[i]!, tenths / 10]);
  }
  return row.sort((a, b) => b[1] - a[1]);
}

let bundled: MurmurTable | null = null;
/**
 * Returns the bundled server/engine-only table: `passwords.json`, and the Nearness rows packed by
 * `scripts/build-nearness.mjs` from `nearness.json`. Each row is decoded only when first read.
 */
export function bundledTable(): MurmurTable {
  if (bundled) return bundled;
  const nearness: Record<string, readonly (readonly [string, number])[]> = {};
  NEARNESS_PASSWORDS.forEach((password, r) => {
    let row: readonly (readonly [string, number])[] | null = null;
    Object.defineProperty(nearness, password, { enumerable: true, get: () => (row ??= rowOf(r)) });
  });
  bundled = { passwords: passwordsJson, nearness };
  return bundled;
}
