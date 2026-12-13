export type HistoricalEntityType =
  | "power"
  | "prophet"
  | "ruler"
  | "sufi"
  | "jurist"
  | "hadith"
  | "battle";

export interface KeyBattle {
  year: number;
  name: string;
  impact: string;
}

export interface Ruler {
  name: string;
  start: number;
  end: number;
  phase: string;
}

export interface Empire {
  id: string;
  name: string;
  type: "power";
  region: string;
  regions?: string[];
  subArea: string;
  start: number;
  end: number;
  pinnacleStart?: number;
  pinnacleEnd?: number;
  desc: string;
  significance?: string;
  precededBy?: string;
  supersededBy?: string;
  geopoliticalNotes?: string;
  keyBattles?: KeyBattle[];
  rulers?: Ruler[];
}

export interface Personality {
  id: string;
  name: string;
  type: Exclude<HistoricalEntityType, "power" | "battle">;
  region: string;
  subArea: string;
  start: number;
  end: number;
  desc: string;
  significance?: string;
  year?: number;
  precededBy?: string;
  supersededBy?: string;
  geopoliticalNotes?: string;
  keyBattles?: KeyBattle[];
  rulers?: Ruler[];
}

export interface Battle {
  id: string;
  name: string;
  type?: "battle";
  year: number;
  region: string;
  start?: number;
  end?: number;
  desc?: string;
  context: string;
  belligerents: string;
  leaders: string;
  outcome: string;
  significance: string;
  subArea?: string;
  precededBy?: string;
  supersededBy?: string;
  geopoliticalNotes?: string;
  keyBattles?: KeyBattle[];
  rulers?: Ruler[];
}

export type Entity = Empire | Personality | Battle;
export type Power = Empire;

export interface AiChronicle {
  originAndRise: string;
  territorialDynamics: string;
  peakMilestones: string;
  declineAndLegacy: string;
}

export interface QaMessage {
  role: "assistant" | "user";
  text: string;
}
