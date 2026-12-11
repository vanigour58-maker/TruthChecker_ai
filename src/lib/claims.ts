import type { ClaimCategory, ExtractedClaim } from "../types/verification.ts";

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of",
  "with", "by", "from", "as", "is", "was", "are", "were", "be", "been", "being",
  "have", "has", "had", "do", "does", "did", "will", "would", "could", "should",
  "may", "might", "that", "this", "these", "those", "it", "its", "they", "their",
  "them", "which", "who", "whom", "whose", "where", "when", "why", "how", "also",
  "meanwhile", "currently", "originally", "first", "about", "into", "over",
]);

/**
 * Classifies a sentence into a factual claim category based on linguistic signals.
 */
export function classifyClaimCategory(text: string): ClaimCategory {
  if (/\b(1\d{3}|20\d{2}|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(text)) {
    return "date";
  }
  if (/\b\d+(?:\.\d+)?\s*(?:%|percent|million|billion|thousand|km|kilometers|meters|m\b|miles|years|days|hours|kg|tons|segments)\b/i.test(text) || /\b\d+(?:\.\d+)?\b/.test(text)) {
    return "number";
  }
  if (/\b(?:currently|today|scheduled|latest|now|recent|modern|active)\b/i.test(text)) {
    return "current_fact";
  }
  if (/\b(?:is defined as|refers to|means|protocol|architecture|mechanism|process)\b/i.test(text)) {
    return "definition";
  }
  if (/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b/.test(text)) {
    return "entity";
  }
  return "general";
}

/**
 * Generates a concise web search query for a given factual claim.
 */
export function buildSearchQuery(claimText: string): string {
  // Preserve proper nouns, acronyms, numbers, and key nouns/verbs
  const cleaned = claimText
    .replace(/["""'()\[\],;:!?]/g, " ")
    .replace(/\.(?=\s|$)/g, " ")
    .trim();

  const words = cleaned.split(/\s+/).filter(Boolean);
  const important = words.filter((w) => {
    const lower = w.toLowerCase();
    if (/^\d/.test(w)) return true;
    if (/^[A-Z]/.test(w)) return true;
    return !STOP_WORDS.has(lower) && lower.length > 2;
  });

  const selected = (important.length >= 3 ? important : words).slice(0, 10);
  return selected.join(" ");
}

/**
 * Splits prose into sentence-level spans with exact character offsets in the source text.
 */
export function extractClaimsFromText(text: string): ExtractedClaim[] {
  const claims: ExtractedClaim[] = [];
  if (!text || !text.trim()) {
    return claims;
  }

  // Match sentences while respecting decimals like 6.5, 3.0, HTTP/1.1, Node.js, etc.
  const sentenceRegex = /[^.!?\n]+(?:[.!?](?!\s|$)[^.!?\n]*)*[.!?]?/g;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = sentenceRegex.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length < 12) {
      continue;
    }

    const leadingSpaces = raw.indexOf(trimmed);
    const startIndex = match.index + leadingSpaces;
    const endIndex = startIndex + trimmed.length;

    index += 1;
    claims.push({
      id: `claim-${index}`,
      text: trimmed,
      category: classifyClaimCategory(trimmed),
      startIndex,
      endIndex,
      searchQuery: buildSearchQuery(trimmed),
    });
  }

  return claims;
}

/**
 * Aligns an array of claim texts to non-overlapping character spans in `fullText`.
 */
export function alignClaimSpans(
  fullText: string,
  items: Array<{ text: string; category?: ClaimCategory; searchQuery?: string }>
): ExtractedClaim[] {
  const claims: ExtractedClaim[] = [];
  let cursor = 0;

  items.forEach((item, idx) => {
    const target = item.text.trim();
    if (!target) return;

    let foundAt = fullText.indexOf(target, cursor);
    if (foundAt === -1) {
      foundAt = fullText.indexOf(target);
    }

    if (foundAt !== -1) {
      const startIndex = foundAt;
      const endIndex = foundAt + target.length;
      cursor = Math.max(cursor, endIndex);
      claims.push({
        id: `claim-${idx + 1}`,
        text: target,
        category: item.category ?? classifyClaimCategory(target),
        startIndex,
        endIndex,
        searchQuery: item.searchQuery || buildSearchQuery(target),
      });
    }
  });

  if (claims.length === 0) {
    return extractClaimsFromText(fullText);
  }

  return claims.sort((a, b) => a.startIndex - b.startIndex);
}
