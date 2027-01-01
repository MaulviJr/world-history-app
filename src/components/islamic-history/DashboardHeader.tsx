// Receives the current year and editing controls from the dashboard.
import { Compass } from "lucide-react";
import { Link } from "react-router-dom";
import { MAX_YEAR, MIN_YEAR } from "../../config/timeline";
import { getHijriYear } from "../../lib/timeline";

type Props = { yearCE: number; yearInput: string; setYearInput: (value: string) => void; setYearCE: (value: number) => void; setIsPlaying: (value: boolean) => void; };

export default function DashboardHeader({ yearCE, yearInput, setYearInput, setYearCE, setIsPlaying }: Props) {
  return (
      <header className="bg-white border-b border-gray-200 py-4 px-6 sticky top-0 z-30 shadow-xs">
        
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          
          <div>
            
            <h1 className="text-xl font-bold text-[#b58840] tracking-tight flex items-center gap-2">
              
              <Compass className="text-[#b58840]" /> Islamic History
              Regional-Dynastic Matrix & Geopolitics
            </h1>
            <p className="text-xs text-gray-500">
              Holistic view of rise, peak, decline, and inter-empire conflicts
              (570–1950 CE)
            </p>
          </div>
          <Link
            className="text-xs font-semibold text-[#8e672e] hover:text-[#755222] whitespace-nowrap"
            to="/admin/login"
          >
            Editor sign in
          </Link>
          <div className="flex items-center gap-6 bg-[#fcfbfa] px-5 py-2 rounded-xl border border-[#e6dece]">
            
            <div className="text-center">
              
              <span className="text-[10px] uppercase tracking-wider text-gray-400 block font-semibold">
                Hijri Year
              </span>
              <span className="text-2xl font-black text-[#b58840]">
                {getHijriYear(Math.round(yearCE))} AH
              </span>
            </div>
            <div className="h-8 w-[1px] bg-gray-200"></div>
            <div className="text-center">
              
              <span className="text-[10px] uppercase tracking-wider text-gray-400 block font-semibold">
                Gregorian Year (Editable)
              </span>
              <div className="flex items-center justify-center gap-1">
                
                <input
                  type="number"
                  min={MIN_YEAR}
                  max={MAX_YEAR}
                  value={yearInput}
                  onChange={(e) => {
                    setYearInput(e.target.value);
                  }}
                  onBlur={() => {
                    const val = parseInt(yearInput, 10);
                    if (!isNaN(val)) {
                      const clamped = Math.max(
                        MIN_YEAR,
                        Math.min(MAX_YEAR, val),
                      );
                      setYearCE(clamped);
                      setYearInput(String(clamped));
                      setIsPlaying(false);
                    } else {
                      setYearInput(String(Math.round(yearCE)));
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                  className="text-2xl font-black text-gray-800 bg-transparent text-center w-28 border-b-2 border-dashed border-[#b58840] focus:outline-none focus:border-solid rounded px-1 transition-all"
                />
                <span className="text-xl font-bold text-gray-800">CE</span>
              </div>
            </div>
          </div>
        </div>
      </header>
  );
}



