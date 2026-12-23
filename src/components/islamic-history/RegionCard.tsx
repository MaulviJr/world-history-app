// Receives a region and live archive collections from RegionGrid.
import { memo } from 'react';
import { Crown } from 'lucide-react';
import type { Region } from "../../data/historicalData";
import { getCurrentRulerInfo, getEmpireLifecycle } from '../../lib/timeline';
import type { Battle, Entity, Personality, Power } from '../../types/history';

type Props = {
  reg: Region;
  powers: Power[];
  personalities: Personality[];
  battles: Battle[];
  yearCE: number;
  setSelectedEntity: (entity: Entity) => void;
};

function RegionCard({
  reg,
  powers,
  personalities,
  battles,
  yearCE,
  setSelectedEntity,
}: Props) {
  const activeEmpires = powers.filter((p) => (p.region === reg.title || p.regions?.includes(reg.title)) && yearCE >= p.start && yearCE <= p.end);
  const activePersonalities = personalities.filter((p) => p.region === reg.title && yearCE >= p.start && yearCE <= p.end);
  const activeBattles = battles.filter((b) => b.region === reg.title && Math.abs(b.year - yearCE) <= 3);
  return (
              <div
                key={reg.title}
                className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm flex flex-col justify-between"
              >
                
                <div>
                  
                  <div className="border-b border-gray-100 pb-2 mb-3">
                    
                    <h3 className="font-bold text-sm text-gray-900">
                      {reg.title}
                    </h3>
                    <p className="text-[11px] text-gray-500">{reg.desc}</p>
                  </div>
                  <div className="space-y-3 mb-4">
                    
                    {activeEmpires.length === 0 ? (
                      <div className="text-[11px] text-gray-400 italic bg-gray-50 p-2 rounded text-center">
                        
                        No major empire recorded here for {Math.round(
                          yearCE,
                        )}
                        CE.
                      </div>
                    ) : (
                      activeEmpires.map((emp) => {
                        const lifecycle = getEmpireLifecycle(emp, yearCE);
                        const currentRuler = getCurrentRulerInfo(emp, yearCE);
                        return (
                          <div
                            key={emp.id}
                            onClick={() => setSelectedEntity(emp)}
                            className="p-3 rounded-xl border border-gray-200 bg-[#fdfdfc] hover:border-[#b58840] cursor-pointer transition-all shadow-2xs group"
                          >
                            
                            <div className="flex items-center justify-between mb-1">
                              
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-gray-200 bg-gray-50 text-gray-600 truncate max-w-[100px]">
                                
                                {emp.subArea}
                              </span>
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap ${lifecycle.color}`}
                              >
                                
                                {lifecycle.status}
                              </span>
                            </div>
                            <h4 className="font-bold text-xs text-gray-900 group-hover:text-[#b58840] transition-colors underline decoration-dotted underline-offset-2">
                              
                              {emp.name}
                            </h4>
                            {currentRuler ? (
                              <div className="mt-2 text-[11px] bg-amber-50/70 border border-amber-200 text-amber-900 p-1.5 rounded flex items-center gap-1">
                                
                                <Crown
                                  size={12}
                                  className="text-[#b58840] shrink-0"
                                />
                                <div className="truncate">
                                  
                                  <span className="font-semibold block truncate">
                                    Ruler: {currentRuler.name}
                                  </span>
                                  <span className="text-[9px] text-gray-500 font-mono">
                                    ({currentRuler.range}) •
                                    <span className="font-bold">
                                      {currentRuler.phase}
                                    </span>
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="mt-2 text-[10px] text-gray-400 italic bg-gray-50 p-1 rounded">
                                
                                Reign mapped in epoch archives
                              </div>
                            )}
                            <div className="text-[10px] text-gray-400 mt-2 font-mono">
                              
                              {emp.start}–{emp.end} CE
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  {activePersonalities.length > 0 && (
                    <div className="mb-3 space-y-1.5">
                      
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Figures Active
                      </span>
                      {activePersonalities.map((per) => (
                        <div
                          key={per.id}
                          onClick={() => setSelectedEntity(per)}
                          className="text-xs p-2 rounded bg-blue-50/50 border border-blue-100 hover:bg-blue-50 cursor-pointer transition-all"
                        >
                          
                          <div className="flex items-center gap-1.5">
                            
                            <span
                              className={`w-2 h-2 rounded-full ${per.type === "sufi" ? "bg-purple-600" : per.type === "jurist" ? "bg-blue-600" : "bg-emerald-600"}`}
                            ></span>
                            <span className="font-semibold text-blue-900 underline decoration-dotted">
                              {per.name}
                            </span>
                          </div>
                          <span className="text-[10px] text-blue-600 block mt-0.5 capitalize">
                            {per.subArea} ({per.type})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {activeBattles.length > 0 && (
                    <div className="space-y-1.5">
                      
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500">
                        Key Battles (⚔️)
                      </span>
                      {activeBattles.map((bat) => (
                        <div
                          key={bat.id}
                          onClick={() => setSelectedEntity(bat)}
                          className="text-xs p-2 rounded bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer transition-all"
                        >
                          
                          <div className="flex items-center justify-between">
                            
                            <span className="font-bold text-rose-900">
                              ⚔ {bat.name}
                            </span>
                            <span className="text-[10px] font-mono text-rose-700 bg-rose-200 px-1 rounded">
                              {bat.year} CE
                            </span>
                          </div>
                          <p className="text-[10px] text-rose-800 mt-0.5 truncate">
                            {bat.outcome}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="mt-4 pt-2 border-t border-gray-100 text-[10px] text-gray-400 text-center font-medium">
                  
                  {reg.title}
                </div>
              </div>
  );
}

export default memo(RegionCard);
