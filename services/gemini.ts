
import { GoogleGenAI, Type } from "@google/genai";
import { SYSTEM_INSTRUCTION, ESTIMATOR_INSTRUCTION } from "../constants";
import { Product } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function estimateProductPrice(name: string, description: string, category: string, features?: string) {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Product: ${name}\nCategory: ${category}\nDescription: ${description}\nDetailed Features List:\n${features || 'N/A'}`,
      config: {
        systemInstruction: ESTIMATOR_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            maxSuggestedPrice: { type: Type.NUMBER },
            minSuggestedPrice: { type: Type.NUMBER },
            confidenceScore: { type: Type.NUMBER },
            marketAnalysis: { type: Type.STRING },
            recommendedProfitFloorPct: { type: Type.NUMBER },
            featureImpacts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  feature: { type: Type.STRING },
                  impact: { type: Type.STRING },
                  reason: { type: Type.STRING }
                },
                required: ["feature", "impact", "reason"]
              }
            }
          },
          required: ["maxSuggestedPrice", "minSuggestedPrice", "confidenceScore", "marketAnalysis", "recommendedProfitFloorPct", "featureImpacts"]
        }
      }
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Price Estimation Error:", error);
    return null;
  }
}

export async function getChatResponse(
  history: { role: 'user' | 'model', parts: { text: string }[] }[],
  products: Product[]
) {
  const enrichedCatalog = products.map(p => ({
    ...p,
    minAllowedPrice: p.baseCost * (1 + p.minProfitPct / 100)
  }));

  const systemPrompt = SYSTEM_INSTRUCTION.replace('{{CATALOG_JSON}}', JSON.stringify(enrichedCatalog, null, 2));

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview', // Pro is required for high-quality grounding
      contents: history,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.7,
        tools: [{ googleSearch: {} }] // Real-world market grounding
      },
    });

    // Extract text and grounding metadata
    const text = response.text || "I'm processing the latest market data...";
    const groundingMetadata = response.candidates?.[0]?.groundingMetadata;
    const sources = groundingMetadata?.groundingChunks?.map((chunk: any) => ({
      title: chunk.web?.title || 'Market Source',
      uri: chunk.web?.uri
    })).filter((s: any) => s.uri) || [];

    return { text, sources };
  } catch (error) {
    console.error("Gemini API Error:", error);
    return { 
      text: "I'm having trouble connecting to our global market intelligence. Please try again in a moment!", 
      sources: [] 
    };
  }
}
