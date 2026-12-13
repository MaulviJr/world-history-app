import { useState } from "react";
import { askHistoricalQuestion } from "../services/historicalAi";
import type { QaMessage } from "../types/history";

const INITIAL_MESSAGE: QaMessage = {
  role: "assistant",
  text: "Peace be upon you! Ask me anything about Islamic history, dynastic power shifts, conquerors, and inter-empire geopolitics.",
};

export function useHistoricalQa() {
  const [qaMessages, setQaMessages] = useState<QaMessage[]>([INITIAL_MESSAGE]);
  const [qaQuery, setQaQuery] = useState("");
  const [qaLoading, setQaLoading] = useState(false);

  const handleAsk = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!qaQuery.trim() || qaLoading) return;
    const userQuestion = qaQuery.trim();
    setQaQuery("");
    setQaMessages((previous) => [
      ...previous,
      { role: "user", text: userQuestion },
    ]);
    setQaLoading(true);

    try {
      const text = await askHistoricalQuestion(userQuestion);
      setQaMessages((previous) => [...previous, { role: "assistant", text }]);
    } catch {
      setQaMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: "An error occurred while connecting to archives. Please try again.",
        },
      ]);
    } finally {
      setQaLoading(false);
    }
  };

  return { qaMessages, qaQuery, setQaQuery, qaLoading, handleAsk };
}
