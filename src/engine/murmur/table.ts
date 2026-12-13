import nearnessJson from "../../content/murmur/nearness.json";
import passwordsJson from "../../content/murmur/passwords.json";

/** Server/engine-only table of Password banned lists and Nearness rows. */
export interface MurmurTable {
  passwords: Record<string, readonly string[]>;
  nearness: Record<string, readonly (readonly [string, number])[]>;
}

/** Returns the bundled server/engine-only table loaded from `passwords.json` and `nearness.json`. */
export function bundledTable(): MurmurTable {
  return {
    passwords: passwordsJson,
    nearness: nearnessJson as unknown as Record<string, readonly (readonly [string, number])[]>,
  };
}
