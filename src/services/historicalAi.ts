export interface AiChronicle {
  originAndRise: string;
  territorialDynamics: string;
  peakMilestones: string;
  declineAndLegacy: string;
}

const API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent";

async function requestGemini(body: object) {
  const response = await fetch(
    `${API_URL}?key=${import.meta.env.VITE_GEMINI_API_KEY ?? ""}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Historical AI request failed with status ${response.status}`,
    );
  }

  return response.json();
}

export async function generateHistoricalChronicle(
  entityName: string,
): Promise<AiChronicle> {
  const data = await requestGemini({
    contents: [
      {
        parts: [
          { text: `Provide a structured historical analysis of ${entityName}` },
        ],
      },
    ],
    tools: [{ google_search: {} }],
    systemInstruction: {
      parts: [
        {
          text: "Act as an expert historian. Provide a structured historical analysis of the requested empire, battle, or personality in JSON format.",
        },
      ],
    },
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          originAndRise: { type: "STRING" },
          territorialDynamics: { type: "STRING" },
          peakMilestones: { type: "STRING" },
          declineAndLegacy: { type: "STRING" },
        },
        propertyOrdering: [
          "originAndRise",
          "territorialDynamics",
          "peakMilestones",
          "declineAndLegacy",
        ],
      },
    },
  });

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Historical AI returned no chronicle content");
  return JSON.parse(text) as AiChronicle;
}

export async function askHistoricalQuestion(question: string): Promise<string> {
  const data = await requestGemini({
    contents: [{ parts: [{ text: question }] }],
    tools: [{ google_search: {} }],
    systemInstruction: {
      parts: [
        {
          text: "Act as an expert Islamic historian relying on authentic classical sources. Explain power shifts, why empires rose and fell, territorial squeezes, and conflicts. Keep answers concise (1-3 paragraphs).",
        },
      ],
    },
  });

  return (
    data.candidates?.[0]?.content?.parts?.[0]?.text ??
    "I am unable to retrieve the historical record right now."
  );
}
