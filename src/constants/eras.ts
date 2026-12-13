export interface EraPreset {
  label: string;
  s: number;
  e: number;
  def: number;
}

export const ERA_PRESETS: EraPreset[] = [
  { label: "Early (570–800)", s: 570, e: 800, def: 632 },
  { label: "Golden Age (800–1100)", s: 800, e: 1100, def: 1001 },
  { label: "Crusades & Mongols (1100–1400)", s: 1100, e: 1400, def: 1258 },
  { label: "Gunpowder (1300–1950)", s: 1300, e: 1950, def: 1550 },
  { label: "All (570–1950)", s: 570, e: 1950, def: 632 },
];
