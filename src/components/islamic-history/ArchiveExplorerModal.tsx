// Receives live battles, personalities, and regions from the dashboard.
import { BookOpen, ChevronRight, Search, X } from "lucide-react";
import type { Region } from "../../data/historicalData";
import type { Battle, Entity, Personality } from "../../types/history";

type Props = {
  battles: Battle[];
  personalities: Personality[];
  regions: Region[];
  archiveMode: "battle" | "ruler" | null;
  setArchiveMode: (mode: "battle" | "ruler" | null) => void;
  archiveSearch: string;
  setArchiveSearch: (value: string) => void;
  archiveRegion: string;
  setArchiveRegion: (value: string) => void;
  setSelectedEntity: (entity: Entity) => void;
};

export default function ArchiveExplorerModal({
  battles,
  personalities,
  regions,
  archiveMode,
  setArchiveMode,
  archiveSearch,
  setArchiveSearch,
  archiveRegion,
  setArchiveRegion,
  setSelectedEntity,
}: Props) {
  return archiveMode ? (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-gray-200 relative flex flex-col max-h-[85vh]">
            
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
              
              <div className="flex items-center gap-2">
                
                <BookOpen className="text-[#b58840]" />
                <h3 className="text-lg font-bold text-gray-900 capitalize">
                  
                  {archiveMode === "battle"
                    ? "Battles & Campaigns Archive (" +
                      battles.length +
                      ")"
                    : "Rulers & Personalities Archive"}
                </h3>
              </div>
              <button
                onClick={() => setArchiveMode(null)}
                className="text-gray-400 hover:text-gray-700 bg-gray-100 p-2 rounded-full transition-all"
              >
                
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              
              <div className="relative flex-1">
                
                <Search
                  size={16}
                  className="absolute left-3 top-3 text-gray-400"
                />
                <input
                  type="text"
                  placeholder="Search by name, region, or keywords..."
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-[#b58840]"
                />
              </div>
              <select
                value={archiveRegion}
                onChange={(e) => setArchiveRegion(e.target.value)}
                className="border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#b58840] bg-white font-medium"
              >
                
                <option value="All">All Regions</option>
                {regions.map((r) => (
                  <option key={r.title} value={r.title}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              
              {(archiveMode === "battle"
                ? battles
                : personalities
              )
                .filter((item) => {
                  const matchesSearch =
                    item.name
                      .toLowerCase()
                      .includes(archiveSearch.toLowerCase()) ||
                    (item.desc &&
                      item.desc
                        .toLowerCase()
                        .includes(archiveSearch.toLowerCase())) ||
                    (item.significance &&
                      item.significance
                        .toLowerCase()
                        .includes(archiveSearch.toLowerCase()));
                  const matchesRegion =
                    archiveRegion === "All" ||
                    item.region === archiveRegion;
                  return matchesSearch && matchesRegion;
                })
                .map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedEntity(item);
                      setArchiveMode(null);
                    }}
                    className="p-3 rounded-xl border border-gray-200 hover:border-[#b58840] hover:bg-[#fbf7f0]/40 cursor-pointer transition-all flex items-start justify-between gap-4"
                  >
                    
                    <div>
                      
                      <div className="flex items-center gap-2 mb-1">
                        
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                          
                          {item.region}
                        </span>
                        <span className="text-[11px] font-mono text-[#b58840] font-bold">
                          
                          {item.year
                            ? item.year + " CE"
                            : item.start + "–" + item.end + " CE"}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-gray-900 underline decoration-dotted">
                        {item.name}
                      </h4>
                      <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                        {item.desc || item.significance}
                      </p>
                    </div>
                    <ChevronRight
                      size={16}
                      className="text-gray-400 shrink-0 self-center"
                    />
                  </div>
                ))}
            </div>
          </div>
        </div>
      ) : null;
}








