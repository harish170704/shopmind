import React, { useEffect, useRef, useState } from 'react';
import type { Product } from '../types';
import { generateNegotiationChatReply, generateNegotiationReply, generateNegotiationStartReply, generateProductSearchReply } from '../services/gemini';
import { negotiatePrice } from '../services/negotiation';

interface Props {
  products: Product[];
  onNegotiationSuccess: (productId: string, price: number, quantity: number) => void;
  hasGroupCart: boolean;
  userName: string;
  onClose?: () => void;
  initialProduct?: Product | null;
}

const normalize = (value: string) => value.toLowerCase().trim();
const isExplicitNegotiationIntent = (value: string) => /\b(negotiate|negotiation|deal|bargain|discount|best price|reduce price|lower price|price cut|final price)\b/i.test(value);
const isDealConfirmation = (value: string) => /\b(deal|done|ok|okay|accepted|accept|final|book it|go ahead)\b/i.test(value);
const isPositiveCartConfirmation = (value: string) => /\b(yes|yeah|yup|sure|add|add to cart|please add|confirm|go ahead|do it)\b/i.test(value);
const isNegativeCartConfirmation = (value: string) => /\b(no|nah|later|not now|cancel|don\'?t add|do not add|skip)\b/i.test(value);

const parseQuantity = (text: string): number | null => {
  const normalized = text.toLowerCase().replace(/,/g, ' ');
  const keywordMatch = normalized.match(/(?:qty|quantity|piece|pieces|item|items|unit|units)\s*(?:of\s*)?(\d+)/i)
    || normalized.match(/(\d+)\s*(?:qty|quantity|piece|pieces|item|items|unit|units)/i);

  if (keywordMatch) {
    const qty = Number(keywordMatch[1]);
    return Number.isFinite(qty) && qty > 0 ? Math.min(50, Math.round(qty)) : null;
  }

  return null;
};

const parseBudgetCaps = (text: string): { max?: number; min?: number } => {
  const compact = text.toLowerCase().replace(/,/g, ' ');
  const under = compact.match(/(?:under|below|less than|upto|up to|max)\s*₹?\s*(\d+)/i);
  const above = compact.match(/(?:above|over|more than|min|at least)\s*₹?\s*(\d+)/i);

  const max = under ? Number(under[1]) : undefined;
  const min = above ? Number(above[1]) : undefined;

  return {
    max: Number.isFinite(max) ? max : undefined,
    min: Number.isFinite(min) ? min : undefined,
  };
};

const getSafeBounds = (product: Product) => {
  const maxPrice = Number(product.maxPrice ?? product.price ?? 0);
  const minCandidate = Number(product.minPrice);
  const minPrice = Number.isFinite(minCandidate) && minCandidate > 0
    ? minCandidate
    : Math.max(1, Math.round(maxPrice * 0.8));
  return {
    minPrice,
    maxPrice: Math.max(minPrice + 1, maxPrice),
  };
};

const AIAgent: React.FC<Props> = ({ products, onNegotiationSuccess, hasGroupCart, userName, onClose, initialProduct }) => {
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(initialProduct || null);
  const [lastAiOffer, setLastAiOffer] = useState<number | undefined>(
    initialProduct ? Number(initialProduct.maxPrice ?? initialProduct.price ?? 0) : undefined
  );
  const [pendingCartAction, setPendingCartAction] = useState<{
    productId: string;
    productName: string;
    price: number;
    quantity: number | null;
  } | null>(null);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const hasWelcomeMessage = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const addAssistantMessage = (text: string) => {
    if (!text.trim()) return;
    setMessages((prev) => [...prev, { role: 'assistant', text }]);
  };

  const addUserMessage = (text: string) => {
    if (!text.trim()) return;
    setMessages((prev) => [...prev, { role: 'user', text }]);
  };

  const commonWords = new Set([
    'the', 'for', 'and', 'how', 'you', 'are', 'can', 'its', 'has', 'was', 'were', 'been',
    'what', 'that', 'this', 'with', 'from', 'have', 'will', 'your', 'about', 'which', 'make',
    'give', 'tell', 'more', 'less', 'best', 'lower', 'lesser', 'reduce', 'price', 'offer',
  ]);

  const findMatchingProducts = (query: string): Product[] => {
    const normalizedQuery = normalize(query);
    const { max, min } = parseBudgetCaps(query);
    const terms = normalizedQuery
      .split(/\s+/)
      .filter((word) => word.length > 3 && !/^\d+$/.test(word) && !commonWords.has(word));

    if (!terms.length) {
      return products
        .filter((product) => {
          const candidatePrice = Number(product.maxPrice ?? product.price ?? 0);
          if (typeof max === 'number' && candidatePrice > max) return false;
          if (typeof min === 'number' && candidatePrice < min) return false;
          return true;
        })
        .slice(0, 6);
    }

    return [...products]
      .map((product) => {
        const nameText = normalize(product.name || '');
        const categoryText = normalize((product as any).category || product.category || '');
        const descriptionText = normalize(product.description || '');
        const featuresText = normalize((product.features || []).join(' '));
        const usesText = normalize((product.uses || []).join(' '));
        const haystack = `${nameText} ${categoryText} ${descriptionText} ${featuresText} ${usesText}`;
        const candidatePrice = Number(product.maxPrice ?? product.price ?? 0);

        if (typeof max === 'number' && candidatePrice > max) {
          return { product, score: -1 };
        }
        if (typeof min === 'number' && candidatePrice < min) {
          return { product, score: -1 };
        }

        let score = 0;
        for (const term of terms) {
          if (nameText.includes(term)) score += 6;
          if (categoryText.includes(term)) score += 4;
          if (featuresText.includes(term)) score += 5;
          if (usesText.includes(term)) score += 4;
          if (descriptionText.includes(term)) score += 2;
          if (haystack.includes(term)) score += 1;
        }

        if (nameText.includes(normalizedQuery)) score += 8;
        if (featuresText.includes(normalizedQuery) || usesText.includes(normalizedQuery)) score += 6;

        if (typeof max === 'number' && candidatePrice <= max) score += 2;
        if (typeof min === 'number' && candidatePrice >= min) score += 2;

        return { product, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return Number(a.product.maxPrice ?? a.product.price ?? 0) - Number(b.product.maxPrice ?? b.product.price ?? 0);
      })
      .map((entry) => entry.product)
      .slice(0, 6);
  };

  const setActiveProductSilent = (product: Product) => {
    const { maxPrice } = getSafeBounds(product);

    setActiveProduct(product);
    setLastAiOffer(maxPrice);
    setPendingCartAction(null);
  };

  const selectProductForNegotiation = async (product: Product) => {
    setActiveProductSilent(product);

    const intro = await generateNegotiationStartReply({ product });
    addAssistantMessage(intro);
  };

  useEffect(() => {
    if (!initialProduct) return;
    selectProductForNegotiation(initialProduct);
  }, [initialProduct]);

  useEffect(() => {
    if (hasWelcomeMessage.current) return;
    addAssistantMessage(`Hi ${userName}, how can I help you?`);
    hasWelcomeMessage.current = true;
  }, [userName]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const parseOffer = (text: string): number | null => {
    const normalized = text.toLowerCase();
    const priceIntent = /₹|rs\.?|rupees?|offer|price|for\s*₹?|at\s*₹?/i.test(normalized);
    if (!priceIntent && parseQuantity(text) !== null) return null;

    const match = text.replace(/,/g, '').match(/(\d+(\.\d+)?)/);
    if (!match) return null;
    const value = Number(match[1]);
    return Number.isFinite(value) ? value : null;
  };

  const handleSend = async () => {
    if (!input.trim() || isTyping) return;

    const currentInput = input.trim();
    setInput('');
    addUserMessage(currentInput);

    if (pendingCartAction) {
      const quantityFromUser = parseQuantity(currentInput);

      if (isNegativeCartConfirmation(currentInput)) {
        setPendingCartAction(null);
        addAssistantMessage('No problem, I have not added it to your cart. We can continue negotiating anytime.');
        return;
      }

      if (isPositiveCartConfirmation(currentInput)) {
        const finalQty = quantityFromUser ?? pendingCartAction.quantity ?? 1;
        onNegotiationSuccess(pendingCartAction.productId, pendingCartAction.price, finalQty);
        setPendingCartAction(null);
        addAssistantMessage(`Done ✅ Added ${finalQty} x ${pendingCartAction.productName} to your cart at ₹${pendingCartAction.price} each.`);
        return;
      }

      if (quantityFromUser) {
        setPendingCartAction((prev) => prev ? { ...prev, quantity: quantityFromUser } : prev);
        addAssistantMessage(`Got it, quantity is ${quantityFromUser}. Should I add it to your cart now? Please reply yes or no.`);
        return;
      }

      addAssistantMessage('Please reply with yes/no to confirm cart addition. You can also mention quantity, like "yes, add 2 items".');
      return;
    }

    const wantsNegotiation = isExplicitNegotiationIntent(currentInput);
    const userOffer = parseOffer(currentInput);
    const quantityHint = parseQuantity(currentInput);
    const explicitSearch = /(show|find|search|recommend|looking for|need|want|suggest|any|like)/i.test(currentInput);
    
    // Only search if explicitly asked OR if no active product and not negotiating
    const shouldSearch = (explicitSearch && !activeProduct) || (!activeProduct && !wantsNegotiation);
    
    // Calculate matches only when we might need them (to avoid wasting compute)
    const matches = shouldSearch || (wantsNegotiation && !activeProduct) ? findMatchingProducts(currentInput) : [];

    if (wantsNegotiation && !activeProduct) {
      if (!matches.length) {
        addAssistantMessage('Sorry, that product is not available in our listings right now. Please check out some new products and I can help you choose one.');
        return;
      }

      setIsTyping(true);
      await selectProductForNegotiation(matches[0]);
      setIsTyping(false);
      return;
    }

    if (shouldSearch) {
      if (!matches.length) {
        addAssistantMessage('Sorry, that product is not available in our listings right now. Please check out some new products and I will help you pick the best one.');
        return;
      }

      setIsTyping(true);

      const assistantReply = await generateProductSearchReply({
        userQuery: currentInput,
        matchedProducts: matches,
      });

      addAssistantMessage(assistantReply);

      // Auto-select the recommended product so follow-up questions work
      setActiveProductSilent(matches[0]);

      setIsTyping(false);
      return;
    }

    if (!activeProduct) {
      addAssistantMessage('Tell me what product you want first, like show watches or recommend laptops. If you want bargaining, say "negotiate for <product>".');
      return;
    }

    if (!wantsNegotiation && userOffer === null && !isDealConfirmation(currentInput)) {
      const previousContext = messages
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Customer' : 'Salesperson'}: ${m.text}`)
        .join('\n');

      setIsTyping(true);
      const chatReply = await generateNegotiationChatReply({
        product: activeProduct,
        userMessage: currentInput,
        currentAskingPrice: Math.round(lastAiOffer ?? getSafeBounds(activeProduct).maxPrice),
        previousContext,
      });
      addAssistantMessage(chatReply);
      setIsTyping(false);
      return;
    }

    if (userOffer === null) {
      const previousContext = messages
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Customer' : 'Salesperson'}: ${m.text}`)
        .join('\n');

      // Only switch products if explicitly mentioned AND explicitly searching for new product
      const mentionedProduct = explicitSearch && matches.find((product) => normalize(currentInput).includes(normalize(product.name)));
      if (mentionedProduct && explicitSearch) {
        selectProductForNegotiation(mentionedProduct);
      } else if (isDealConfirmation(currentInput) && typeof lastAiOffer === 'number') {
        const initialQty = quantityHint ?? null;
        setPendingCartAction({
          productId: activeProduct._id,
          productName: activeProduct.name,
          price: Math.round(lastAiOffer),
          quantity: initialQty,
        });
        addAssistantMessage(
          initialQty
            ? `Perfect, deal done 🤝 Should I add ${initialQty} x ${activeProduct.name} to your cart at ₹${Math.round(lastAiOffer)} each?`
            : `Perfect, deal done 🤝 How many ${activeProduct.name} units do you need? I will add to cart only after your confirmation.`
        );
      } else {
        setIsTyping(true);
        const chatReply = await generateNegotiationChatReply({
          product: activeProduct,
          userMessage: currentInput,
          currentAskingPrice: Math.round(lastAiOffer ?? getSafeBounds(activeProduct).maxPrice),
          previousContext,
        });
        addAssistantMessage(chatReply);
        setIsTyping(false);
      }
      return;
    }

    setIsTyping(true);

    const decision = negotiatePrice({
      productName: activeProduct.name,
      description: activeProduct.description,
      ...getSafeBounds(activeProduct),
      currentPrice: lastAiOffer,
      stock: activeProduct.stock,
      userOffer,
      lastAiOffer,
    });

    const safeBounds = getSafeBounds(activeProduct);
    const previousContext = messages
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Customer' : 'Salesperson'}: ${m.text}`)
      .join('\n');

    const assistantReply = await generateNegotiationReply({
      product: {
        ...activeProduct,
        minPrice: safeBounds.minPrice,
        maxPrice: safeBounds.maxPrice,
      },
      userOffer,
      decision,
      previousContext,
    });

    addAssistantMessage(assistantReply);
    setLastAiOffer(decision.price);
    setIsTyping(false);

    if (decision.decision === 'accept') {
      const initialQty = quantityHint ?? null;
      setPendingCartAction({
        productId: activeProduct._id,
        productName: activeProduct.name,
        price: decision.price,
        quantity: initialQty,
      });
      addAssistantMessage(
        initialQty
          ? `Deal is confirmed at ₹${decision.price}. Should I add ${initialQty} item(s) to your cart now?`
          : `Deal is confirmed at ₹${decision.price}. How many items should I add to your cart?`
      );
    }
  };

  return (
    <div className="bg-white rounded-[2rem] sm:rounded-[2.5rem] border border-slate-200 shadow-2xl overflow-hidden flex flex-col h-[min(650px,80vh)] w-full border-indigo-100 ring-1 ring-black/5 animate-in slide-in-from-bottom-5 duration-300">
      <div className="bg-slate-900 p-4 sm:p-5 text-white flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-500 rounded-xl flex items-center justify-center text-lg shadow-inner">🛍️</div>
          <div>
            <h3 className="font-bold text-xs sm:text-sm">ShopMind AI Assistant</h3>
            <span className="text-[8px] bg-green-500 text-green-950 px-2 py-0.5 rounded-full uppercase tracking-widest font-black">Catalog Connected</span>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6 bg-slate-50/30">
        {activeProduct && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 text-xs sm:text-sm text-slate-700 shadow-sm">
            <div className="text-[11px] sm:text-xs text-slate-500">
              Current product: <span className="font-semibold text-slate-700">{activeProduct.name}</span>
            </div>
          </div>
        )}
        <div className="space-y-3">
          {messages.map((message, index) => (
            <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:text-sm shadow-sm border ${message.role === 'user' ? 'bg-indigo-600 text-white border-indigo-600 rounded-br-md' : 'bg-white text-slate-700 border-slate-200 rounded-bl-md'}`}>
                {message.text}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
        {isTyping && (
          <div className="flex flex-col items-start space-y-2">
            <div className="bg-white border border-slate-200 p-3 rounded-2xl rounded-tl-none space-x-1 flex items-center shadow-sm">
              <div className="w-1.5 h-1.5 bg-indigo-300 rounded-full animate-bounce"></div>
              <div className="w-1.5 h-1.5 bg-indigo-300 rounded-full animate-bounce [animation-delay:0.2s]"></div>
              <div className="w-1.5 h-1.5 bg-indigo-300 rounded-full animate-bounce [animation-delay:0.4s]"></div>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 sm:p-5 border-t border-slate-100 bg-white shrink-0">
        {!hasGroupCart && (
          <p className="mb-3 text-[10px] font-bold text-amber-600 uppercase tracking-wider">Tip: Create or join a group cart to add confirmed negotiated deals.</p>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            placeholder={activeProduct ? `Offer for ${activeProduct.name}...` : 'Show watches / Recommend laptops / Offer 2100'}
            className="flex-1 bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-2 sm:py-3 text-xs sm:text-sm focus:border-indigo-600 outline-none transition-all"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && handleSend()}
          />
          <button
            onClick={handleSend}
            disabled={isTyping}
            className="bg-indigo-600 text-white w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center hover:bg-indigo-700 disabled:opacity-50 shadow-lg shadow-indigo-100 transition-all"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path></svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AIAgent;
