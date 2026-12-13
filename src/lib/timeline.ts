import type { Power } from "../data/historicalData";

export function getHijriYear(ce: number): number {
  return Math.round((ce - 622) * (33 / 32));
}

export function getEmpireLifecycle(power: Power, year: number) {
  if (year < power.start || year > power.end) {
    return { status: "Inactive", color: "bg-gray-200 text-gray-500" };
  }

  const span = power.end - power.start;
  const peakStart = power.pinnacleStart ?? power.start + span * 0.3;
  const peakEnd = power.pinnacleEnd ?? power.start + span * 0.7;

  if (year < peakStart) {
    return {
      status: "Rise / Expansion",
      color: "bg-emerald-100 text-emerald-800 border-emerald-300",
    };
  }
  if (year <= peakEnd) {
    return {
      status: "Zenith / Peak",
      color: "bg-amber-100 text-amber-800 border-amber-300",
    };
  }
  return {
    status: "Decline / Fragmentation",
    color: "bg-rose-100 text-rose-800 border-rose-300",
  };
}

export function getCurrentRulerInfo(power: Power, year: number) {
  const ruler = power.rulers?.find(
    (candidate) => year >= candidate.start && year <= candidate.end,
  );
  if (!ruler) return null;

  return {
    name: ruler.name,
    range: `${ruler.start}–${ruler.end} CE`,
    phase: ruler.phase,
  };
}
