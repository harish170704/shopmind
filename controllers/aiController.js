const OpenAI = require('openai');

const buildFallbackOffer = (price, strength) => {
  const maxDiscount = 0.2;
  const discountFactor = (strength / 100) * maxDiscount;
  return Math.max(1, Math.round(price * (1 - discountFactor)));
};

exports.negotiate = async (req, res) => {
  const { productName, category, listedPrice, strength } = req.body;

  if (!productName || typeof listedPrice !== 'number') {
    return res.status(400).json({ message: 'productName and listedPrice are required' });
  }

  const safeStrength = Math.max(10, Math.min(100, Number(strength) || 50));
  const fallbackOffer = buildFallbackOffer(listedPrice, safeStrength);

  if (!process.env.OPENAI_API_KEY) {
    return res.json({
      offerPrice: fallbackOffer,
      reasoning: 'Using local negotiation strategy because OPENAI_API_KEY is not configured.',
      confidence: 0.55,
    });
  }

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      temperature: 0.4,
      input: [
        {
          role: 'system',
          content: [
            {
              type: 'text',
              text: 'You are a concise ecommerce negotiation assistant. Return strict JSON only with keys: offerPrice (number), reasoning (string, max 2 sentences), confidence (number between 0 and 1). Keep offerPrice realistic and never less than 50% of listedPrice.',
            },
          ],
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Product: ${productName}\nCategory: ${category || 'General'}\nListedPrice: ${listedPrice}\nNegotiationStrength(10-100): ${safeStrength}`,
            },
          ],
        },
      ],
    });

    const text = response.output_text || '';
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }

    if (!parsed || typeof parsed.offerPrice !== 'number') {
      return res.json({
        offerPrice: fallbackOffer,
        reasoning: 'AI response format was invalid, so a fallback strategy was applied.',
        confidence: 0.5,
      });
    }

    const minAllowed = Math.round(listedPrice * 0.5);
    const sanitized = Math.max(minAllowed, Math.round(parsed.offerPrice));

    return res.json({
      offerPrice: sanitized,
      reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : 'Balanced offer generated for this product.',
      confidence: typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, parsed.confidence)) : 0.65,
    });
  } catch (error) {
    console.error('OpenAI negotiation error:', error.message);
    return res.json({
      offerPrice: fallbackOffer,
      reasoning: 'OpenAI was temporarily unavailable, so a fallback strategy was applied.',
      confidence: 0.5,
    });
  }
};
