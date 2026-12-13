import { useState } from "react";
import { generateHistoricalChronicle } from "../services/historicalAi";
import type { AiChronicle } from "../types/history";

export function useAiChronicle() {
  const [aiChronicle, setAiChronicle] = useState<AiChronicle | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const generate = async (entityName: string) => {
    setAiLoading(true);
    setAiChronicle(null);
    try {
      setAiChronicle(await generateHistoricalChronicle(entityName));
    } catch {
      setAiChronicle({
        originAndRise: "Failed to generate AI chronicle.",
        territorialDynamics: "",
        peakMilestones: "",
        declineAndLegacy: "",
      });
    } finally {
      setAiLoading(false);
    }
  };

  return {
    aiChronicle,
    aiLoading,
    generate,
    reset: () => setAiChronicle(null),
  };
}
