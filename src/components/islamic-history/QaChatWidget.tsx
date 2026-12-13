import { History, MessageSquare, Send, Sparkles, X } from "lucide-react";
import type { QaMessage } from "../../types/history";

type Props = { qaOpen: boolean; setQaOpen: (value: boolean) => void; qaMessages: QaMessage[]; qaQuery: string; setQaQuery: (value: string) => void; qaLoading: boolean; handleAsk: (event: React.FormEvent) => void; };

export default function QaChatWidget({ qaOpen, setQaOpen, qaMessages, qaQuery, setQaQuery, qaLoading, handleAsk }: Props) {
  return (
      <div className="fixed bottom-6 right-6 z-40">
        
        {!qaOpen ? (
          <button
            onClick={() => setQaOpen(true)}
            className="bg-[#b58840] hover:bg-[#a07735] text-white p-4 rounded-full shadow-2xl flex items-center gap-2 font-bold text-xs transition-transform hover:scale-105"
          >
            
            <MessageSquare size={20} /> Ask Geopolitical Assistant
            <Sparkles size={14} className="text-amber-200" />
          </button>
        ) : (
          <div className="bg-[#fdfbf7] rounded-2xl w-85 sm:w-96 shadow-2xl border border-[#e6dece] flex flex-col h-[520px] overflow-hidden animate-in slide-in-from-bottom-5 duration-200">
            
            <div className="bg-gradient-to-r from-[#b58840] to-[#9a7030] text-white p-4 flex items-center justify-between shadow-xs">
              
              <div className="flex items-center gap-2">
                
                <MessageSquare size={16} className="text-amber-200" />
                <h3 className="font-bold text-xs tracking-wide">
                  Islamic History Geopolitics Q&A
                </h3>
              </div>
              <button
                onClick={() => setQaOpen(false)}
                className="text-white/80 hover:text-white bg-black/10 p-1.5 rounded-full transition-all"
              >
                
                <X size={14} />
              </button>
            </div>
            <div className="px-3 py-2 bg-[#f4efe6] border-b border-[#e6dece] flex gap-1.5 overflow-x-auto text-[10px] custom-scrollbar">
              
              <button
                onClick={() =>
                  setQaQuery(
                    "Who was ruling across all regions when Baghdad was sacked in 1258 CE?",
                  )
                }
                className="bg-white border border-[#e6dece] text-[#805c25] px-2.5 py-1 rounded-full whitespace-nowrap hover:bg-[#fbf7f0] font-medium shadow-2xs"
              >
                
                1258 CE Geopolitics?
              </button>
              <button
                onClick={() =>
                  setQaQuery(
                    "How did the Mamluks stop the Mongols at Ayn Jalut in 1260?",
                  )
                }
                className="bg-white border border-[#e6dece] text-[#805c25] px-2.5 py-1 rounded-full whitespace-nowrap hover:bg-[#fbf7f0] font-medium shadow-2xs"
              >
                
                Mamluks vs Mongols?
              </button>
            </div>
            <div className="flex-1 p-4 overflow-y-auto space-y-3.5 custom-scrollbar text-xs">
              
              {qaMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  
                  <div
                    className={`max-w-[88%] p-3.5 rounded-2xl leading-relaxed shadow-2xs ${msg.role === "user" ? "bg-[#b58840] text-white rounded-br-xs font-medium" : "bg-white text-gray-800 border border-[#e6dece] rounded-tl-xs"}`}
                  >
                    
                    {msg.text}
                  </div>
                </div>
              ))}
              {qaLoading && (
                <div className="flex justify-start">
                  
                  <div className="bg-white text-gray-500 border border-[#e6dece] p-3 rounded-2xl shadow-2xl animate-pulse text-xs flex items-center gap-2">
                    
                    <Sparkles
                      size={12}
                      className="animate-spin text-[#b58840]"
                    />
                    Consulting archives & sources...
                  </div>
                </div>
              )}
            </div>
            <form
              onSubmit={handleAsk}
              className="p-3 bg-white border-t border-[#e6dece] flex gap-2"
            >
              
              <input
                type="text"
                placeholder="Ask about power shifts, conquerors, or battles..."
                value={qaQuery}
                onChange={(e) => setQaQuery(e.target.value)}
                className="flex-1 border border-[#e6dece] bg-[#fdfbf7] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#b58840] text-gray-800 font-medium"
              />
              <button
                type="submit"
                disabled={qaLoading}
                className="bg-[#b58840] hover:bg-[#a07735] text-white p-2.5 rounded-xl transition-all disabled:opacity-50 shadow-xs"
              >
                
                <Send size={14} />
              </button>
            </form>
          </div>
        )}
      </div>
  );
}



