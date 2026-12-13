import type { Empire } from "../types/history";

export interface BarSegments {
  leftPercent: number;
  widthPercent: number;
  riseWidth: number;
  peakWidth: number;
  declineWidth: number;
}

export function computeBarSegments(
  power: Empire,
  rangeStart: number,
  rangeEnd: number,
): BarSegments {
  const span = rangeEnd - rangeStart;
  const leftPercent = Math.max(
    0,
    ((power.start - rangeStart) / span) * 100,
  );
  const rightLimit = Math.min(power.end, rangeEnd);
  const effectiveStart = Math.max(power.start, rangeStart);
  const widthPercent = Math.max(
    2,
    Math.min(
      100 - leftPercent,
      ((rightLimit - effectiveStart) / span) * 100,
    ),
  );
  const peakStart =
    power.pinnacleStart ?? power.start + (power.end - power.start) * 0.3;
  const peakEnd =
    power.pinnacleEnd ?? power.start + (power.end - power.start) * 0.7;
  const riseWidth =
    ((peakStart - power.start) / (power.end - power.start)) * widthPercent;
  const peakWidth =
    ((peakEnd - peakStart) / (power.end - power.start)) * widthPercent;

  return {
    leftPercent,
    widthPercent,
    riseWidth,
    peakWidth,
    declineWidth: widthPercent - riseWidth - peakWidth,
  };
}
