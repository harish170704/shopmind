export type NegotiationStatus = 'reject' | 'counter' | 'accept';

export interface NegotiationInput {
  productName?: string;
  description?: string;
  minPrice: number;
  maxPrice: number;
  currentPrice?: number;
  stock?: number;
  userOffer: number;
  lastAiOffer?: number;
  previousContext?: string;
  negotiationRound?: number; // Track rounds to encourage acceptance
  offerHistory?: number[]; // Track user's previous offers
}

export interface NegotiationResult {
  decision: NegotiationStatus;
  price: number;
  message: string;

  status: NegotiationStatus;
  aiPrice: number;
  reason?: string;
}

const randomBetween = (min: number, max: number): number => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

const clamp = (value: number, min: number, max: number): number => {
  return Math.max(min, Math.min(max, value));
};

const pick = (values: string[]): string => values[randomBetween(0, values.length - 1)];

const createMessage = (
  decision: NegotiationStatus,
  productName: string,
  price: number,
  userOffer: number,
  stock: number,
  description?: string,
  negotiationRound?: number,
): string => {
  const stockHint = stock <= 4
    ? 'Stock is very limited right now. Not sure how long we can hold this price.'
    : stock >= 20
    ? 'Good news—we have healthy stock, so I can be flexible with you.'
    : 'Stock is moderate, but I can work with you.';
  const roundHint = negotiationRound && negotiationRound >= 4 ? 'We\'ve been at this a while—let\'s get this done! 🤝' : '';
  const descHint = description ? `${description.split('.').at(0)?.trim() || ''}`.trim() : '';

  if (decision === 'accept') {
    return pick([
      `Excellent! Deal confirmed on ${productName} at ₹${price}. Let's complete this! 🎉`,
      `You've got it! ${productName} is yours at ₹${price}. Ready to move forward?`,
      `Perfect offer on ${productName}. I'm happy to close at ₹${price}. Let's proceed!`,
      `That works perfectly for me. ${productName} at ₹${price}—deal done! 🤝`,
    ]);
  }

  if (decision === 'reject') {
    const gap = price - userOffer;
    if (gap <= 200) {
      return pick([
        `You're really close on ${productName}. Just ₹${price} and we have a deal. ${roundHint}`.trim(),
        `C'mon, just ₹${gap} more gets you ${productName}. ${roundHint}`.trim(),
        `Almost there. At ₹${price}, I can close this right now for you.`,
        `So close! Pay ₹${price} and it's yours, ${productName}.`,
      ]);
    }
    return pick([
      `I can't approve ₹${userOffer} for ${productName}. Be realistic—I can do ₹${price}. ${stockHint}`,
      `₹${userOffer} is too low for ${productName}. My best offer is ₹${price}.`,
      `I understand your budget, but ₹${userOffer} won't work for a quality product like ${productName}. I can do ₹${price}.`,
      `Budget's tight, I get it. But ₹${price} is the lowest I can go for ${productName}.`,
    ]);
  }

  return pick([
    `You're close! I can compromise to ₹${price} for ${productName}. How about that?`,
    `Let me meet you partway. For ${productName}, I can offer ₹${price}. ${roundHint}`.trim(),
    `I appreciate the counter. For ${productName}, best I can do is ₹${price}.`,
    `You seem serious about this. Let me come down to ₹${price} for ${productName}.`,
  ]);
};

export function negotiatePrice(input: NegotiationInput): NegotiationResult {
  const minPrice = Math.round(Math.max(0, input.minPrice));
  const maxPrice = Math.round(Math.max(minPrice, input.maxPrice));
  const userOffer = Math.round(Math.max(0, input.userOffer));
  const stock = Math.max(0, Math.round(input.stock ?? 0));
  const productName = (input.productName || 'this product').trim();

  const startOffer = Math.round(
    clamp(input.currentPrice ?? input.lastAiOffer ?? maxPrice, minPrice, maxPrice),
  );

  const range = Math.max(1, maxPrice - minPrice);
  const highStock = stock >= 20;
  const lowStock = stock > 0 && stock <= 5;

  // Track negotiation rounds for smarter conversions
  const negotiationRound = input.negotiationRound ?? 0;
  const offerHistory = input.offerHistory ?? [];

  const acceptanceFactor = lowStock ? 0.78 : highStock ? 0.38 : 0.56;
  const floorFactor = lowStock ? 0.68 : highStock ? 0.3 : 0.48;
  const maxDropFactor = lowStock ? 0.04 : highStock ? 0.12 : 0.08;

  const acceptanceThreshold = Math.round(minPrice + range * acceptanceFactor);
  const floorPrice = Math.round(minPrice + range * floorFactor);

  const toResult = (decision: NegotiationStatus, price: number, reason?: string): NegotiationResult => {
    const safePrice = clamp(Math.round(price), minPrice, maxPrice);
    return {
      decision,
      price: safePrice,
      message: createMessage(decision, productName, safePrice, userOffer, stock, input.description, negotiationRound),
      status: decision,
      aiPrice: safePrice,
      reason,
    };
  };

  if (userOffer < minPrice) {
    const minStep = Math.max(10, Math.round(range * 0.03));
    const maxStep = Math.max(minStep + 1, Math.round(range * maxDropFactor));
    const reduced = clamp(startOffer - randomBetween(minStep, maxStep), floorPrice, maxPrice);
    return toResult('reject', reduced, 'offer_below_min_price');
  }

  if (userOffer >= startOffer || userOffer >= acceptanceThreshold) {
    return toResult('accept', userOffer, 'offer_accepted');
  }
  // Encourage conversion after multiple rounds - give in a bit
  if (negotiationRound >= 5) {
    const gap = startOffer - userOffer;
    if (gap <= Math.round(range * 0.12)) {
      return toResult('accept', userOffer, 'offer_accepted_after_rounds');
    }
  }

  // Check if user moved up in their offer 
  const lastUserOffer = offerHistory[offerHistory.length - 1];
  const userMovedUp = lastUserOffer && userOffer > lastUserOffer;

  const minStep = Math.max(8, Math.round(range * 0.02));
  const maxStep = Math.max(minStep + 1, Math.round(range * maxDropFactor));
  
  // More aggressive discounts if user has moved up or we're in later rounds
  const discountMultiplier = (userMovedUp ? 1.3 : 1) * (negotiationRound >= 3 ? 1.2 : 1);
  const discountedFromCurrent = startOffer - Math.round(randomBetween(minStep, maxStep) * discountMultiplier);
  const elevatedFromUser = userOffer + Math.max(6, Math.round(range * (lowStock ? 0.07 : highStock ? 0.03 : 0.05)));
  let counterOffer = clamp(Math.max(discountedFromCurrent, elevatedFromUser, floorPrice), minPrice, maxPrice);

  if (counterOffer <= userOffer) {
    counterOffer = clamp(userOffer + Math.max(5, Math.round(range * 0.03)), minPrice, maxPrice);
  }

  // Accept if gap is small enough, especially in later rounds
  const closeGapFactor = negotiationRound >= 4 ? 0.04 : negotiationRound >= 2 ? 0.025 : 0.02;
  const closeGap = Math.max(10, Math.round(range * closeGapFactor));
  if (userOffer >= counterOffer - closeGap && negotiationRound >= 2) {
    return toResult('accept', userOffer, 'offer_close_to_counter');
  }

  return toResult('counter', counterOffer, 'counter_offer_generated');
}
