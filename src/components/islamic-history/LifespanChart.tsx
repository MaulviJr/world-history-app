// Receives live powers from the dashboard for the lifespan visualization.
import { memo } from "react";
import { BarChart2 } from "lucide-react";
import { CHART_WIDTH, LABEL_WIDTH, TRACK_WIDTH, WINDOW_YEARS } from "../../constants/chart";
import { computeBarSegments } from "../../lib/chart";
import type { Entity, Power } from "../../types/history";

type Props = {
  powers: Power[];
  yearCE: number;
  rangeStart: number;
  rangeEnd: number;
  setYearCE: (value: number) => void;
  setYearInput: (value: string) => void;
  setIsPlaying: (value: boolean) => void;
  setSelectedEntity: (entity: Entity) => void;
};

function LifespanChart({ powers, yearCE, rangeStart, rangeEnd, setYearCE, setYearInput, setIsPlaying, setSelectedEntity }: Props) {
  return (
    <section className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
          <BarChart2 size={16} className="text-[#b58840]" /> Comparative Lifespans (Active & ±100yr Window near {Math.round(yearCE)} CE)
        </h3>
        <div className="text-[11px] text-gray-500 font-medium">
          <span className="font-bold text-rose-600">Red Playhead:</span> {Math.round(yearCE)} CE
        </div>
      </div>
      <div className="relative overflow-x-auto pb-2 custom-scrollbar">
        <div className="w-[850px]" style={{ width: CHART_WIDTH }}>
          <div className="flex pl-[190px] text-[10px] text-gray-400 pb-1 justify-between w-[660px]">
            {Array.from({ length: 6 }).map((_, idx) => (
              <span key={idx}>{Math.round(rangeStart + (idx / 5) * (rangeEnd - rangeStart))} CE</span>
            ))}
          </div>
          <div className="relative space-y-1.5 mt-1 cursor-pointer w-[850px]" onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const xPos = event.clientX - rect.left - LABEL_WIDTH;
            if (xPos > 0 && xPos <= TRACK_WIDTH) {
              const clickedYear = Math.round(rangeStart + (xPos / TRACK_WIDTH) * (rangeEnd - rangeStart));
              const clamped = Math.max(rangeStart, Math.min(rangeEnd, clickedYear));
              setYearCE(clamped);
              setYearInput(String(clamped));
              setIsPlaying(false);
            }
          }}>
            {yearCE >= rangeStart && yearCE <= rangeEnd && (
              <div className="absolute top-0 bottom-0 w-[2px] bg-rose-600 z-30 pointer-events-none transition-all duration-75" style={{ left: `${LABEL_WIDTH + ((yearCE - rangeStart) / (rangeEnd - rangeStart)) * TRACK_WIDTH}px` }}>
                <div className="bg-rose-600 text-white text-[9px] px-1 rounded absolute -top-1 -translate-x-1/2 font-bold shadow-sm whitespace-nowrap">{Math.floor(yearCE)} CE</div>
              </div>
            )}
            {powers.filter((power) => power.end >= rangeStart && power.start <= rangeEnd && power.end >= yearCE - WINDOW_YEARS && power.start <= yearCE + WINDOW_YEARS).map((power) => {
              const { leftPercent, widthPercent, riseWidth, peakWidth, declineWidth } = computeBarSegments(power, rangeStart, rangeEnd);
              const isActiveAtPlayhead = yearCE >= power.start && yearCE <= power.end;
              const span = rangeEnd - rangeStart;
              return (
                <div key={power.id} className="flex items-center text-xs h-6 group w-full">
                  <div className={`w-[190px] shrink-0 pr-3 text-right font-bold text-[11px] group-hover:text-[#b58840] transition-colors cursor-pointer truncate ${isActiveAtPlayhead ? "text-gray-900 font-extrabold" : "text-gray-400 font-normal"}`} onClick={(event) => { event.stopPropagation(); setSelectedEntity(power); }} title={power.name}>
                    {power.name} {!isActiveAtPlayhead && <span className="text-[9px] font-normal italic">(Inactive)</span>}
                  </div>
                  <div className="w-[660px] relative h-3 bg-gray-100 rounded-sm shrink-0">
                    <div className={`absolute h-full flex rounded-sm overflow-hidden shadow-2xs cursor-pointer hover:opacity-90 transition-opacity ${isActiveAtPlayhead ? "opacity-100 ring-1 ring-amber-400" : "opacity-25 grayscale"}`} style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }} onClick={(event) => { event.stopPropagation(); setSelectedEntity(power); }} title={`${power.name} (${power.start}–${power.end} CE)${isActiveAtPlayhead ? " - ACTIVE AT PLAYHEAD" : " - Nearby Era"}`}>
                      <div style={{ width: `${Math.max(5, (riseWidth / widthPercent) * 100)}%` }} className="bg-emerald-500 h-full" title="Rise" />
                      <div style={{ width: `${Math.max(10, (peakWidth / widthPercent) * 100)}%` }} className="bg-amber-500 h-full border-x border-white/40" title="Peak" />
                      <div style={{ width: `${Math.max(5, (declineWidth / widthPercent) * 100)}%` }} className="bg-rose-400 h-full" title="Decline" />
                    </div>
                    {power.keyBattles?.map((battle, index) => battle.year >= rangeStart && battle.year <= rangeEnd && (
                      <div key={index} className="absolute top-0 bottom-0 z-10 flex items-center justify-center -ml-1 text-[10px] cursor-pointer hover:scale-125 transition-transform" style={{ left: `${((battle.year - rangeStart) / span) * 100}%` }} title={`${battle.name} (${battle.year} CE): ${battle.impact}`} onClick={(event) => { event.stopPropagation(); const clamped = Math.max(rangeStart, Math.min(rangeEnd, battle.year)); setYearCE(clamped); setYearInput(String(clamped)); setSelectedEntity(power); }}>
                        <span className="bg-rose-600 text-white rounded-full p-0.5 shadow-xs text-[8px]">?</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default memo(LifespanChart);
