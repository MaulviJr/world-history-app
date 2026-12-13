import { Award, Compass, MapPin, Sparkles, TrendingDown } from "lucide-react";
import type { AiChronicle } from '../../types/history';

type Props = {
  entityName: string;
  aiChronicle: AiChronicle | null;
  aiLoading: boolean;
  generateAiChronicle: (entityName: string) => void;
};

export default function AiChroniclePanel({ entityName, aiChronicle, aiLoading, generateAiChronicle }: Props) {
  return (
            <div className="mb-4 bg-[#fbf7f0] border border-[#e6dece] p-4 rounded-xl">
              
              <div className="flex items-center justify-between mb-3">
                
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#b58840] flex items-center gap-1.5">
                  
                  <Sparkles size={14} /> AI Historical Chronicle & Visual
                  Breakdown
                </h4>
                <button
                  onClick={() => generateAiChronicle(entityName)}
                  disabled={aiLoading}
                  className="px-3 py-1 bg-[#b58840] hover:bg-[#a07735] text-white text-xs font-bold rounded-lg shadow-xs transition-all disabled:opacity-50"
                >
                  
                  {aiLoading
                    ? "Generating..."
                    : aiChronicle
                      ? "Refresh Chronicle"
                      : "Generate Chronicle"}
                </button>
              </div>
              {aiLoading && (
                <div className="py-6 text-center">
                  
                  <Sparkles
                    size={20}
                    className="animate-spin text-[#b58840] mx-auto mb-2"
                  />
                  <p className="text-xs text-gray-500 animate-pulse font-medium">
                    Consulting primary archives & structuring chronicle...
                  </p>
                </div>
              )}
              {aiChronicle && !aiLoading && (
                <div className="space-y-3">
                  
                  <div className="bg-white border border-[#e6dece] p-3 rounded-xl shadow-2xs">
                    
                    <h5 className="font-bold text-xs text-[#b58840] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                      
                      <Compass size={13} /> 1. Origin & Rise
                    </h5>
                    <p className="text-xs text-gray-700 leading-relaxed">
                      {aiChronicle.originAndRise}
                    </p>
                  </div>
                  <div className="bg-white border border-[#e6dece] p-3 rounded-xl shadow-2xs">
                    
                    <h5 className="font-bold text-xs text-[#b58840] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                      
                      <MapPin size={13} /> 2. Territorial Dynamics & Geopolitics
                    </h5>
                    <p className="text-xs text-gray-700 leading-relaxed">
                      {aiChronicle.territorialDynamics}
                    </p>
                  </div>
                  <div className="bg-white border border-[#e6dece] p-3 rounded-xl shadow-2xs">
                    
                    <h5 className="font-bold text-xs text-[#b58840] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                      
                      <Award size={13} /> 3. Zenith & Peak Milestones
                    </h5>
                    <p className="text-xs text-gray-700 leading-relaxed">
                      {aiChronicle.peakMilestones}
                    </p>
                  </div>
                  <div className="bg-white border border-[#e6dece] p-3 rounded-xl shadow-2xs">
                    
                    <h5 className="font-bold text-xs text-[#b58840] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                      
                      <TrendingDown size={13} /> 4. Decline, Successors & Legacy
                    </h5>
                    <p className="text-xs text-gray-700 leading-relaxed">
                      {aiChronicle.declineAndLegacy}
                    </p>
                  </div>
                </div>
              )}
            </div>
  );
}

