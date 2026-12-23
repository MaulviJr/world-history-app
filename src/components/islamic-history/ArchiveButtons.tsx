// Receives live battles for the archive count.
import { Crown, Filter, Swords } from "lucide-react";
import type { Battle } from "../../types/history";

type Props = {
  battles: Battle[];
  onOpenExplorer: (mode: "battle" | "ruler") => void;
};

export default function ArchiveButtons({ battles, onOpenExplorer }: Props) {
  return (
        <div className="flex flex-wrap items-center justify-center gap-3 bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
          
          <span className="text-xs font-bold uppercase tracking-wider text-gray-500 mr-2 flex items-center gap-1">
            
            <Filter size={14} className="text-[#b58840]" /> Master Archives:
          </span>
          <button
            onClick={() => onOpenExplorer("battle")}
            className="px-3 py-1.5 text-xs font-bold bg-rose-600 text-white rounded-lg shadow-sm hover:bg-rose-700 transition-all flex items-center gap-1.5"
          >
            
            <Swords size={13} /> Battles & Campaigns ({battles.length})
          </button>
          <button
            onClick={() => onOpenExplorer("ruler")}
            className="px-3 py-1.5 text-xs font-bold bg-amber-600 text-white rounded-lg shadow-sm hover:bg-amber-700 transition-all flex items-center gap-1.5"
          >
            
            <Crown size={13} /> Rulers & Personalities
          </button>
        </div>
  );
}



