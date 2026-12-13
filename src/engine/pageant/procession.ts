import { shuffle } from "../random";
import { FLAG_BANK, LOOKALIKE_GROUPS, PAGEANT_PROCESSIONS, type FlagCode, type ProcessionSettings } from "./data";

export type Procession = {
  readonly settings: ProcessionSettings;
  readonly sequence: readonly FlagCode[];
  readonly grid: readonly FlagCode[];
  readonly trueFlags: readonly FlagCode[];
};

// Cap shared flags even when a seed happens to favour the broadcast's sequence.
const broadcastSequenceFlags = new Set<FlagCode>(["NI", "IS", "VU", "BI", "TL", "GT", "CI", "MU", "GM", "MW"]);
const maxBroadcastFlags = 4;

const flagCodes = Object.keys(FLAG_BANK) as FlagCode[];
const hueOnlyGroups = LOOKALIKE_GROUPS.filter((group) => group.kind === "hue-only");
const shapeGroups = LOOKALIKE_GROUPS.filter((group) => group.kind === "shape");

function excludeHueLookalikes(flag: FlagCode, unavailable: Set<FlagCode>): void {
  unavailable.add(flag);
  for (const group of hueOnlyGroups) {
    if (group.flags.includes(flag)) {
      for (const related of group.flags) unavailable.add(related);
    }
  }
}

function takeFlags(
  candidates: readonly FlagCode[], count: number, unavailable: Set<FlagCode>, broadcastLimit = Infinity,
): FlagCode[] {
  const flags: FlagCode[] = [];
  let broadcastCount = 0;
  for (const flag of candidates) {
    if (flags.length === count) break;
    if (unavailable.has(flag)) continue;
    if (broadcastSequenceFlags.has(flag)) {
      if (broadcastCount === broadcastLimit) continue;
      broadcastCount++;
    }
    flags.push(flag);
    excludeHueLookalikes(flag, unavailable);
  }
  return flags;
}

export function drawProcessions(
  seed: number, settings: readonly ProcessionSettings[] = PAGEANT_PROCESSIONS,
): { processions: readonly Procession[]; seed: number } {
  const used = new Set<FlagCode>();
  const processions = settings.map((rules) => {
    const unavailable = new Set(used);
    const [candidates, sequenceSeed] = shuffle(seed, flagCodes);
    const sequence = takeFlags(candidates, rules.sequenceSize, unavailable, maxBroadcastFlags);
    const [shuffledSequence, trueFlagSeed] = shuffle(sequenceSeed, sequence);
    const trueFlags = shuffledSequence.slice(0, rules.trueFlagCount);

    const shapeLookalikes = new Set(shapeGroups
      .filter((group) => group.flags.some((flag) => sequence.includes(flag)))
      .flatMap((group) => group.flags));
    const [lookalikeCandidates, lookalikeSeed] = shuffle(trueFlagSeed, [...shapeLookalikes]);
    const decoyCount = rules.gridSize - rules.trueFlagCount;
    const lookalikes = takeFlags(lookalikeCandidates, Math.floor(decoyCount * rules.lookalikeShare), unavailable);
    const unrelated = takeFlags(
      candidates.filter((flag) => !shapeLookalikes.has(flag)),
      decoyCount - lookalikes.length,
      unavailable,
    );

    const [grid, nextSeed] = shuffle(lookalikeSeed, [...trueFlags, ...lookalikes, ...unrelated]);
    if (sequence.length !== rules.sequenceSize || trueFlags.length !== rules.trueFlagCount || grid.length !== rules.gridSize) {
      throw new Error("The flag bank cannot fill these Procession settings.");
    }
    seed = nextSeed;
    for (const flag of [...sequence, ...grid]) used.add(flag);
    return { settings: rules, sequence, grid, trueFlags };
  });
  return { processions, seed };
}
