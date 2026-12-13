import { Pause, Play } from "lucide-react";
import { ERA_PRESETS } from "../../constants/eras";

type Props = { yearCE: number; setYearInput: (value: string) => void; isPlaying: boolean; setIsPlaying: (value: boolean) => void; playbackSpeed: number; setPlaybackSpeed: (value: number) => void; rangeStart: number; rangeEnd: number; setRangeStart: (value: number) => void; setRangeEnd: (value: number) => void; setYearCE: (value: number) => void; };

export default function TimelineControls({ yearCE, setYearInput, isPlaying, setIsPlaying, playbackSpeed, setPlaybackSpeed, rangeStart, rangeEnd, setRangeStart, setRangeEnd, setYearCE }: Props) {
  return (<>
        
        
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-3">
            
            <div className="flex items-center gap-2">
              
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white shadow-sm transition-all ${isPlaying ? "bg-amber-600 hover:bg-amber-700" : "bg-[#b58840] hover:bg-[#a07735]"}`}
              >
                
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                {isPlaying ? "Pause Simulation" : "Play Timeline"}
              </button>
              <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg text-xs">
                
                <span className="text-gray-500 px-2 font-medium">
                  Speed:
                </span>
                {[1, 2, 5, 10].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => setPlaybackSpeed(spd)}
                    className={`px-2 py-1 rounded font-semibold transition-all ${playbackSpeed === spd ? "bg-white text-[#b58840] shadow-xs" : "text-gray-600 hover:text-gray-900"}`}
                  >
                    
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              
              {[
                { label: "Early (570–800)", s: 570, e: 800, def: 632 },
                {
                  label: "Golden Age (800–1100)",
                  s: 800,
                  e: 1100,
                  def: 1001,
                },
                {
                  label: "Crusades & Mongols (1100–1400)",
                  s: 1100,
                  e: 1400,
                  def: 1258,
                },
                {
                  label: "Gunpowder (1300–1950)",
                  s: 1300,
                  e: 1950,
                  def: 1550,
                },
                { label: "All (570–1950)", s: 570, e: 1950, def: 632 },
              ].map((ep) => (
                <button
                  key={ep.label}
                  onClick={() => {
                    setRangeStart(ep.s);
                    setRangeEnd(ep.e);
                    const clampedDef = Math.max(
                      ep.s,
                      Math.min(
                        ep.e,
                        yearCE < ep.s || yearCE > ep.e ? ep.def : yearCE,
                      ),
                    );
                    setYearCE(clampedDef);
                    setYearInput(String(clampedDef));
                    setIsPlaying(false);
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-all ${rangeStart === ep.s && rangeEnd === ep.e ? "bg-[#b58840] text-white border-[#b58840]" : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-[#fbf7f0] hover:border-[#b58840]"}`}
                >
                  
                  {ep.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            
            <input
              type="range"
              min={rangeStart}
              max={rangeEnd}
              step={1}
              value={yearCE}
              onChange={(e) => {
                const newYr = Number(e.target.value);
                setYearCE(newYr);
                setYearInput(String(newYr));
                setIsPlaying(false);
              }}
              className="w-full accent-[#b58840] cursor-pointer h-2 bg-gray-200 rounded-lg"
            />
            <div className="flex justify-between text-[11px] text-gray-400 font-medium px-1">
              
              <span>{rangeStart} CE</span>
              <span>{Math.round((rangeStart + rangeEnd) / 2)} CE</span>
              <span>{rangeEnd} CE</span>
            </div>
          </div>
        </div>
        
    </>
  );
}




