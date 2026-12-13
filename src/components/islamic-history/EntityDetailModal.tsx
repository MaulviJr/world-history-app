import { AlertCircle, Swords, X } from "lucide-react";
import type { AiChronicle, Entity } from "../../types/history";
import AiChroniclePanel from "./AiChroniclePanel";

type Props = { selectedEntity: Entity | null; setSelectedEntity: (entity: Entity | null) => void; aiChronicle: AiChronicle | null; aiLoading: boolean; generateAiChronicle: (entityName: string) => void; resetAiChronicle: () => void; };

export default function EntityDetailModal({ selectedEntity, setSelectedEntity, aiChronicle, aiLoading, generateAiChronicle, resetAiChronicle }: Props) {
  return selectedEntity ? (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-gray-200 relative animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
            
            <button
              onClick={() => {
                setSelectedEntity(null);
                resetAiChronicle();
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 bg-gray-100 p-2 rounded-full transition-all"
            >
              
              <X size={18} />
            </button>
            <div className="flex items-center gap-2 mb-2">
              
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#fbf7f0] text-[#b58840] border border-[#e6dece]">
                
                {selectedEntity.type === "power"
                  ? "Empire / Dynasty"
                  : selectedEntity.type === "battle"
                    ? "Battle / Campaign"
                    : "Personality / Scholar"}
              </span>
              <span className="text-xs font-medium text-gray-500">
                {selectedEntity.region || selectedEntity.subArea}
              </span>
            </div>
            <h2 className="text-xl font-black text-gray-900 mb-2">
              {selectedEntity.name}
            </h2>
            {selectedEntity.type === "power" && (
              <div className="text-xs font-mono font-bold text-[#b58840] mb-4">
                
                Active Lifespan: {selectedEntity.start} – {selectedEntity.end}
                CE
              </div>
            )}
            {selectedEntity.type === "battle" && (
              <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl mb-4 space-y-2 text-xs">
                
                <div>
                  <strong className="text-rose-900">Year:</strong>
                  {selectedEntity.year} CE
                </div>
                <div>
                  <strong className="text-rose-900">Context:</strong>
                  {selectedEntity.context}
                </div>
                <div>
                  <strong className="text-rose-900">Belligerents:</strong>
                  {selectedEntity.belligerents}
                </div>
                <div>
                  <strong className="text-rose-900">Key Leaders:</strong>
                  {selectedEntity.leaders}
                </div>
                <div>
                  <strong className="text-rose-900">Outcome:</strong>
                  {selectedEntity.outcome}
                </div>
                <div>
                  <strong className="text-rose-900">Significance:</strong>
                  {selectedEntity.significance}
                </div>
              </div>
            )}
            <p className="text-sm text-gray-600 leading-relaxed mb-4">
              
              {selectedEntity.desc || selectedEntity.significance}
            </p>
            <AiChroniclePanel
              entityName={selectedEntity.name}
              aiChronicle={aiChronicle}
              aiLoading={aiLoading}
              generateAiChronicle={generateAiChronicle}
            />
            {(selectedEntity.precededBy || selectedEntity.supersededBy) && (
              <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-xl mb-4 text-xs space-y-1.5">
                
                <div className="font-bold text-amber-900 flex items-center gap-1.5">
                  
                  <AlertCircle size={14} className="text-[#b58840]" />
                  Geopolitical Lineage & Succession:
                </div>
                {selectedEntity.precededBy && (
                  <div className="text-amber-800">
                    <strong className="font-semibold">Preceded By:</strong>
                    {selectedEntity.precededBy}
                  </div>
                )}
                {selectedEntity.supersededBy && (
                  <div className="text-amber-800">
                    <strong className="font-semibold">Superseded By:</strong>
                    {selectedEntity.supersededBy}
                  </div>
                )}
                {selectedEntity.geopoliticalNotes && (
                  <div className="text-amber-800 leading-relaxed">
                    <strong className="font-semibold">
                      Historical Dynamics:
                    </strong>
                    {selectedEntity.geopoliticalNotes}
                  </div>
                )}
              </div>
            )}
            {selectedEntity.keyBattles &&
              selectedEntity.keyBattles.length > 0 && (
                <div className="mb-4">
                  
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-600 mb-2 flex items-center gap-1">
                    
                    <Swords size={14} /> Key Turning Point Battles
                  </h4>
                  <div className="space-y-1.5">
                    
                    {selectedEntity.keyBattles.map((kb, kIdx) => (
                      <div
                        key={kIdx}
                        className="text-xs bg-rose-50/70 border border-rose-100 p-2 rounded-lg flex items-center justify-between"
                      >
                        
                        <div>
                          
                          <span className="font-bold text-rose-900">
                            {kb.name}
                          </span>
                          <p className="text-[10px] text-rose-700">
                            {kb.impact}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-bold text-rose-800 bg-rose-200/70 px-2 py-0.5 rounded">
                          {kb.year} CE
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            {selectedEntity.rulers && (
              <div className="mt-4">
                
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Notable Rulers & Reign Phases
                </h4>
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-2 custom-scrollbar">
                  
                  {selectedEntity.rulers.map((r, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-xs bg-gray-50 p-2 rounded-lg border border-gray-100 gap-2"
                    >
                      
                      <div>
                        
                        <span className="font-semibold text-gray-800">
                          {r.name}
                        </span>
                        <span className="text-gray-500 font-mono text-[10px] ml-2">
                          ({r.start}–{r.end} CE)
                        </span>
                      </div>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap ${r.phase === "Rise / Expansion" ? "bg-emerald-100 text-emerald-800 border-emerald-300" : r.phase === "Zenith / Peak" ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-rose-100 text-rose-800 border-rose-300"}`}
                      >
                        
                        {r.phase}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null;
}



