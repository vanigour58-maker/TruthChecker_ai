import { findCuratedFactCheck } from "./demos.ts";
import { judgeClaimWithLLM } from "./llm.ts";
import { searchLiveWeb } from "./search.ts";
import type {
  ClaimStatus,
  ExtractedClaim,
  SearchSource,
  Step2Response,
  VerifiedClaim,
} from "../types/verification.ts";

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of",
  "with", "by", "from", "as", "is", "was", "are", "were", "be", "been", "being",
  "have", "has", "had", "do", "does", "did", "will", "would", "could", "should",
  "may", "might", "that", "this", "these", "those", "it", "its", "they", "their",
  "which", "who", "where", "when", "why", "how", "also", "first", "about", "into",
  "over", "including", "through", "between", "around", "roughly", "currently",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function extractYears(text: string): string[] {
  return Array.from(new Set(text.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g) ?? []));
}

function extractNumbers(text: string): string[] {
  return Array.from(new Set(text.match(/\b\d+(?:\.\d+)?\b/g) ?? []));
}

export function heuristicVerifyClaim(
  claimText: string,
  sources: SearchSource[],
  isMockSearch: boolean
): {
  status: ClaimStatus;
  reason: string;
  correction?: string;
  confidence: number;
} {
  if (sources.length === 0 || (isMockSearch && sources[0]?.domain === "mock-search.local")) {
    return {
      status: "unverified",
      reason:
        "No live web search results were available for this claim (offline or mock fallback mode). Configure TAVILY_API_KEY, SERPER_API_KEY, or BRAVE_SEARCH_API_KEY for full live verification.",
      confidence: 35,
    };
  }

  const combinedEvidence = sources.map((s) => `${s.title} ${s.snippet}`).join(" ");
  const evidenceLower = combinedEvidence.toLowerCase();

  const claimTokens = Array.from(new Set(tokenize(claimText)));
  const matchedTokens = claimTokens.filter((t) => evidenceLower.includes(t));
  const overlapRatio = claimTokens.length > 0 ? matchedTokens.length / claimTokens.length : 0;

  const claimYears = extractYears(claimText);
  const evidenceYears = extractYears(combinedEvidence);

  // Check if claim cites specific years that are absent while conflicting years appear for the subject
  if (claimYears.length > 0 && overlapRatio >= 0.25) {
    const missingYears = claimYears.filter((y) => !evidenceYears.includes(y));
    if (missingYears.length > 0 && evidenceYears.length > 0) {
      return {
        status: "incorrect",
        reason: `Live web evidence discusses this topic (${matchedTokens.slice(0, 4).join(", ")}) but cites ${evidenceYears.join(", ")} instead of the claimed ${missingYears.join(", ")}.`,
        correction: `Retrieved sources reference ${evidenceYears.slice(0, 2).join(" / ")} rather than ${missingYears.join(", ")}.`,
        confidence: 82,
      };
    }
  }

  const claimNums = extractNumbers(claimText).filter((n) => !claimYears.includes(n));
  const missingNums = claimNums.filter((n) => !evidenceLower.includes(n));

  if (overlapRatio >= 0.45 && (claimYears.length === 0 || claimYears.every((y) => evidenceYears.includes(y))) && missingNums.length === 0) {
    return {
      status: "verified",
      reason: `Supported by ${sources.length} retrieved web source${sources.length > 1 ? "s" : ""} matching key entities and facts (${matchedTokens.slice(0, 5).join(", ")}).`,
      confidence: Math.min(94, Math.round(68 + overlapRatio * 30)),
    };
  }

  if (overlapRatio >= 0.35 && missingNums.length > 0 && missingNums.some((n) => Number(n) >= 10)) {
    return {
      status: "unverified",
      reason: `Topic matches retrieved sources, but exact figure(s) (${missingNums.join(", ")}) could not be confirmed in the top search snippets.`,
      confidence: 50,
    };
  }

  if (overlapRatio >= 0.32 && claimYears.length > 0 && claimYears.every((y) => evidenceYears.includes(y))) {
    return {
      status: "verified",
      reason: `Key entities and year (${claimYears.join(", ")}) match retrieved web sources.`,
      confidence: 80,
    };
  }

  return {
    status: "unverified",
    reason: `Search snippets partially overlap (${Math.round(overlapRatio * 100)}% term match) but do not conclusively confirm or refute this specific statement.`,
    confidence: 45,
  };
}

function mergeSources(primary: SearchSource[], secondary: SearchSource[]): SearchSource[] {
  const seen = new Set<string>();
  const out: SearchSource[] = [];
  for (const s of [...primary, ...secondary]) {
    if (seen.has(s.url)) continue;
    seen.add(s.url);
    out.push(s);
  }
  return out.slice(0, 4);
}

export async function runStep2Verification(
  claims: ExtractedClaim[]
): Promise<Step2Response> {
  const startedAt = Date.now();
  const providerCounts = new Map<string, number>();
  let anyMockSearch = false;

  const verifiedClaims: VerifiedClaim[] = await Promise.all(
    claims.map(async (claim) => {
      const curated = findCuratedFactCheck(claim.text);
      const searchBundle = await searchLiveWeb(claim.searchQuery, claim.text);

      providerCounts.set(
        searchBundle.provider,
        (providerCounts.get(searchBundle.provider) ?? 0) + 1
      );
      if (searchBundle.isMockSearch) {
        anyMockSearch = true;
      }

      // Curated demo claims keep deterministic accuracy + live/curated sources merged
      if (curated) {
        const mergedSources = searchBundle.isMockSearch
          ? curated.sources
          : mergeSources(curated.sources, searchBundle.sources);

        return {
          ...claim,
          status: curated.status,
          reason: curated.reason,
          correction: curated.correction,
          confidence: curated.confidence,
          sources: mergedSources,
          isMockSearch: searchBundle.isMockSearch,
        };
      }

      // Try LLM judge first when configured, else deterministic evidence matcher
      const llmJudgment = await judgeClaimWithLLM(claim.text, searchBundle.sources);
      const judgment =
        llmJudgment ??
        heuristicVerifyClaim(claim.text, searchBundle.sources, searchBundle.isMockSearch);

      return {
        ...claim,
        status: judgment.status,
        reason: judgment.reason,
        correction: judgment.correction,
        confidence: judgment.confidence,
        sources: searchBundle.sources,
        isMockSearch: searchBundle.isMockSearch,
      };
    })
  );

  const verified = verifiedClaims.filter((c) => c.status === "verified").length;
  const incorrect = verifiedClaims.filter((c) => c.status === "incorrect").length;
  const unverified = verifiedClaims.filter((c) => c.status === "unverified").length;
  const total = verifiedClaims.length;

  const accuracyScore =
    total > 0 ? Math.round(((verified * 100 + unverified * 50) / (total * 100)) * 100) : 0;

  let overallStatus: Step2Response["overallStatus"] = "UNVERIFIED";
  let summaryLabel = "No verifiable claims extracted";

  if (total > 0) {
    if (incorrect > 0) {
      overallStatus = "ISSUES_FOUND";
      summaryLabel = `${incorrect} Flagged${unverified > 0 ? ` • ${unverified} Unverified` : ""}`;
    } else if (unverified === 0 && verified > 0) {
      overallStatus = "OK";
      summaryLabel = `OK • All ${verified} Verified`;
    } else {
      overallStatus = "UNVERIFIED";
      summaryLabel = `${verified} Verified • ${unverified} Unverified`;
    }
  }

  const topProvider =
    Array.from(providerCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ||
    "Mock / Curated Search Fallback";

  return {
    overallStatus,
    summaryLabel,
    accuracyScore,
    counts: { verified, incorrect, unverified, total },
    verifiedClaims,
    searchProvider: topProvider,
    isMockSearch: anyMockSearch,
    durationMs: Date.now() - startedAt,
  };
}
