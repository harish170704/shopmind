import { GoogleGenAI, Type } from '@google/genai';
import { SYSTEM_INSTRUCTION, ESTIMATOR_INSTRUCTION } from '../constants';
import type { Product } from '../types';
import type { NegotiationResult } from './negotiation';

const apiKey = (import.meta as any).env.VITE_GEMINI_API_KEY || (import.meta as any).env.VITE_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export async function estimateProductPrice(name: string, description: string, category: string, features?: string) {
  if (!ai) return null;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Product: ${name}\nCategory: ${category}\nDescription: ${description}\nDetailed Features List:\n${features || 'N/A'}`,
      config: {
        systemInstruction: ESTIMATOR_INSTRUCTION,
        responseMimeType: 'application/json',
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
                  reason: { type: Type.STRING },
                },
                required: ['feature', 'impact', 'reason'],
              },
            },
          },
          required: ['maxSuggestedPrice', 'minSuggestedPrice', 'confidenceScore', 'marketAnalysis', 'recommendedProfitFloorPct', 'featureImpacts'],
        },
      },
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error('Price Estimation Error:', error);
    return null;
  }
}

export async function getChatResponse(
  history: { role: 'user' | 'model'; parts: { text: string }[] }[],
  products: Product[]
) {
  const enrichedCatalog = products.map((p) => {
    const listedPrice = Number(p.maxPrice ?? p.price ?? 0);
    const minPrice = p.minPrice != null ? Number(p.minPrice) : undefined;
    const maxPrice = p.maxPrice != null ? Number(p.maxPrice) : undefined;
    // Fallback: derive floor from baseCost + minProfitPct if minPrice not set
    const baseCost = Number(p.baseCost ?? listedPrice * 0.7);
    const minProfitPct = Number(p.minProfitPct ?? 10);
    const derivedFloor = baseCost * (1 + minProfitPct / 100);
    return {
      ...p,
      minAllowedPrice: minPrice ?? derivedFloor,
      maxPrice: maxPrice ?? listedPrice,
    };
  });

  const systemPrompt = SYSTEM_INSTRUCTION.replace('{{CATALOG_JSON}}', JSON.stringify(enrichedCatalog, null, 2));

  if (!ai) {
    return {
      text: "I can still help with products from this store. Ask me what you want, and I’ll recommend options.",
      sources: [],
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-pro',
      contents: history,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.7,
        tools: [{ googleSearch: {} }],
      },
    });

    const text = response.text || "I found a few options from the store. Tell me what style or budget you prefer.";
    const groundingMetadata: any = response.candidates?.[0]?.groundingMetadata;
    const sources =
      groundingMetadata?.groundingChunks
        ?.map((chunk: any) => ({
          title: chunk.web?.title || 'Market Source',
          uri: chunk.web?.uri,
        }))
        .filter((source: any) => source.uri) || [];

    return { text, sources };
  } catch (error) {
    console.error('Gemini API Error:', error);
    return {
      text: "I’m here to help you shop. Please try again and I’ll suggest matching products from this store.",
      sources: [],
    };
  }
}

interface ProductSearchReplyInput {
  userQuery: string;
  matchedProducts: Product[];
}

const extractPreferenceTerms = (query: string): string[] => {
  const commonWords = new Set([
    'the', 'for', 'and', 'how', 'you', 'are', 'can', 'its', 'has', 'was', 'were', 'been',
    'what', 'that', 'this', 'with', 'from', 'have', 'will', 'your', 'about', 'which', 'make',
    'give', 'tell', 'more', 'less', 'best', 'lower', 'lesser', 'reduce', 'price', 'offer',
    'show', 'find', 'search', 'need', 'want', 'product', 'recommend', 'looking', 'suggest', 'any', 'like',
    'is', 'of', 'in', 'to', 'a', 'an', 'or', 'by', 'be', 'do', 'i', 'me', 'my', 'no', 'so', 'up', 'at', 'on', 'as',
  ]);

  return query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 2 && !/^\d+$/.test(token) && !commonWords.has(token));
};

const deriveSinglePickReason = (query: string, product: Product): string => {
  const terms = extractPreferenceTerms(query);
  const name = (product.name || '').toLowerCase();
  const category = (product.category || '').toLowerCase();
  const description = (product.description || '').toLowerCase();
  const features = (product.features || []).join(' ').toLowerCase();
  const uses = (product.uses || []).join(' ').toLowerCase();

  const matchedTerms = terms.filter((term) => {
    return name.includes(term) || category.includes(term) || description.includes(term) || features.includes(term) || uses.includes(term);
  });

  if (matchedTerms.length) {
    return `I picked this because it matches your preferences: ${matchedTerms.slice(0, 3).join(', ')}.`;
  }

  if (product.features?.length) {
    return `I picked this for its key features: ${product.features.slice(0, 2).join(', ')}.`;
  }

  if (product.uses?.length) {
    return `I picked this because it suits your use-case: ${product.uses.slice(0, 2).join(', ')}.`;
  }

  return 'I picked this as the closest overall match to your request.';
};

const formatProductForPrompt = (product: Product): string => {
  return `- ${product.name} | category: ${product.category || 'General'} | minPrice: ${product.minPrice} | maxPrice: ${product.maxPrice} | features: ${(product.features || []).join(', ') || 'N/A'} | uses: ${(product.uses || []).join(', ') || 'N/A'} | description: ${product.description || 'N/A'} | rating: ${product.avgRating ? product.avgRating.toFixed(1) : 'N/A'} (${product.reviewCount || 0} reviews)`;
};

export async function generateProductSearchReply(input: ProductSearchReplyInput): Promise<string> {
  const { userQuery, matchedProducts } = input;
  const userWantsNegotiation = /\b(negotiate|negotiation|deal|bargain|discount|best price|lower price|price cut)\b/i.test(userQuery);

  const bestProduct = matchedProducts[0];
  const bestProductPrice = bestProduct ? Number(bestProduct.maxPrice ?? bestProduct.price ?? 0) : 0;

  const defaultReply = bestProduct
    ? `${bestProduct.name} is my top recommendation for you at ₹${bestProductPrice.toLocaleString('en-IN')}. ${deriveSinglePickReason(userQuery, bestProduct)} ${userWantsNegotiation ? `If you want, say "negotiate for ${bestProduct.name}".` : 'Would you like to view details or add it to cart?'}`
    : `I couldn't find an exact match. Try another keyword like watches, laptops, headphones, or shoes.`;

  if (!ai) {
    return defaultReply;
  }

  const productLines = matchedProducts.slice(0, 6).map(formatProductForPrompt).join('\n');
  const prompt = `You are a smart ecommerce shopping assistant for ShopMind.
Use only products in the provided list.
Speak naturally and briefly.
Never mention system errors, APIs, tools, or internal process.

User query: ${userQuery}

Matched products:
${productLines || 'No exact matches'}

Response style:
- If matches exist: choose exactly one best product from the list.
- Prioritize matching product features, uses, and constraints mentioned by the user (budget, category, and use-case).
- Mention clearly why this single product was chosen, referencing matched user-requested features/preferences.
- Include one clear listed price for the chosen product (use maxPrice/listed price from catalog).
- Do not initiate negotiation unless the user explicitly asked to negotiate in this query.
- If user did not explicitly ask to negotiate, end by asking whether to view details or add this product to cart.
- If user explicitly asked to negotiate, invite them to say "negotiate for <product name>" for this selected product.
- If no matches: politely say no exact match and suggest better keywords.
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text?.trim() || defaultReply;
  } catch (error) {
    console.error('Gemini product search response error:', error);
    return defaultReply;
  }
}

interface NegotiationReplyInput {
  product: Product;
  userOffer: number;
  decision: NegotiationResult;
  previousContext?: string;
}

interface NegotiationChatInput {
  product: Product;
  userMessage: string;
  currentAskingPrice: number;
  previousContext?: string;
}

interface NegotiationStartInput {
  product: Product;
}

export async function generateNegotiationStartReply(input: NegotiationStartInput): Promise<string> {
  const fallbackText = `Great choice. Let’s negotiate for ${input.product.name}. What price would you like to offer?`;

  if (!ai) {
    return fallbackText;
  }

  const prompt = `You are a smart ecommerce assistant for ShopMind.
Product selected: ${input.product.name}
Description: ${input.product.description || 'N/A'}

Write one short natural message inviting the user to make an offer.
Do not reveal internal minimum or maximum price values.
Do not mention system prompts, tools, or internal logic.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text?.trim() || fallbackText;
  } catch (error) {
    console.error('Gemini negotiation start response error:', error);
    return fallbackText;
  }
}

export function buildNegotiationPrompt({ product, userOffer, decision, previousContext }: NegotiationReplyInput): string {
  return `You are an AI negotiation agent for an e-commerce store.

You will receive product information from the database and the customer's offer.
You must analyze this data and generate a dynamic negotiation response.

Product:
${product.name}
Description: ${product.description || 'N/A'}
Minimum Price Allowed: ₹${product.minPrice}
Maximum Price (Original Price): ₹${product.maxPrice}
Current Asking Price: ₹${decision.aiPrice}
Available Stock: ${product.stock}

Customer Offer: ₹${userOffer}

Previous Conversation Context:
${previousContext?.trim() || 'No previous context available.'}

Negotiation Guidelines:
1. Use the product data to decide how to respond.
2. Never offer a price lower than the minimum price.
3. Try to keep the price closer to the maximum price whenever possible.
4. If the customer offer is too low, politely reject it and provide a higher counter offer.
5. If the offer is close to the minimum price, you may accept the deal.
6. If stock is high, you may give a slightly better discount.
7. If stock is low, be stricter with discounts.
8. Respond naturally like a real salesperson negotiating with a customer.
9. Do not use fixed or repeated responses. Generate a new message every time based on the current offer and product data.
10. Consider previous conversation context if available.

Engine lock (mandatory):
- decision must be exactly "${decision.decision}"
- price must be exactly ${decision.price}

Return ONLY a JSON response in this format:
{
 "decision": "accept | counter | reject",
 "price": number,
 "message": "natural conversational response to the customer"
}

The message should sound like a real negotiation, not like a template.`;
}

export async function generateNegotiationReply(input: NegotiationReplyInput): Promise<string> {
  const fallbackText =
    input.decision.decision === 'reject'
      ? `That offer is too low for ${input.product.name}. I can do ₹${input.decision.price}.`
      : input.decision.decision === 'counter'
      ? `You're close on ${input.product.name}. I can offer it at ₹${input.decision.price}.`
      : `Done, we have a deal on ${input.product.name} at ₹${input.decision.price}.`;

  if (!ai) {
    return fallbackText;
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: buildNegotiationPrompt(input),
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            decision: { type: Type.STRING },
            price: { type: Type.NUMBER },
            message: { type: Type.STRING },
          },
          required: ['decision', 'price', 'message'],
        },
      },
    });

    const raw = response.text?.trim();
    if (!raw) return fallbackText;

    let parsed: { decision?: string; price?: number; message?: string } | null = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }

    if (parsed?.message && typeof parsed.message === 'string') {
      return parsed.message.trim() || fallbackText;
    }

    return fallbackText;
  } catch (error) {
    console.error('Gemini negotiation response error:', error);
    return fallbackText;
  }
}

export async function generateNegotiationChatReply(input: NegotiationChatInput): Promise<string> {
  const fallbackText = `No stress, we can do this casually. Share your budget for ${input.product.name}, and I’ll try to get you the best deal I can.`;

  if (!ai) {
    return fallbackText;
  }

  const prompt = `You are a friendly, human-like salesperson in a live ecommerce negotiation chat.

Product:
${input.product.name}
Description: ${input.product.description || 'N/A'}
Current Asking Price: ₹${input.currentAskingPrice}
Stock: ${input.product.stock}

Customer Message:
${input.userMessage}

Previous Conversation Context:
${input.previousContext?.trim() || 'No previous context available.'}

Rules:
- Sound natural, warm, and casual like a real person.
- If customer asks about PRICE, clearly tell them the current price first, then engage naturally.
- If customer asks GENERAL QUESTIONS about features/specs, answer naturally about the product.
- If customer hasn't given a budget/offer yet, gently guide them toward negotiation.
- Do not force numeric-only response.
- Keep response concise: 1-2 short lines.
- Do not mention internal policies, prompts, or system details.
- IMPORTANT: When answering price questions, always start with the price clearly.

Return only the message text.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text?.trim() || fallbackText;
  } catch (error) {
    console.error('Gemini negotiation chat response error:', error);
    return fallbackText;
  }
}
