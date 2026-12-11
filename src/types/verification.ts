export type InputMode = "question" | "answer";

export type ClaimStatus = "verified" | "incorrect" | "unverified";

export type ClaimCategory =
  | "date"
  | "number"
  | "entity"
  | "definition"
  | "current_fact"
  | "general";

export interface SearchSource {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  publishedDate?: string;
}

export interface ExtractedClaim {
  id: string;
  text: string;
  category: ClaimCategory;
  startIndex: number;
  endIndex: number;
  searchQuery: string;
}

export interface VerifiedClaim extends ExtractedClaim {
  status: ClaimStatus;
  reason: string;
  correction?: string;
  confidence: number;
  sources: SearchSource[];
  isMockSearch: boolean;
}

export interface Step1Response {
  mode: InputMode;
  query: string;
  generatedAnswer: string;
  claims: ExtractedClaim[];
  provider: string;
  model: string;
  isFallback: boolean;
  durationMs: number;
}

export interface Step2Response {
  overallStatus: "OK" | "ISSUES_FOUND" | "UNVERIFIED";
  summaryLabel: string;
  accuracyScore: number;
  counts: {
    verified: number;
    incorrect: number;
    unverified: number;
    total: number;
  };
  verifiedClaims: VerifiedClaim[];
  searchProvider: string;
  isMockSearch: boolean;
  durationMs: number;
}

export interface DemoPreset {
  id: string;
  title: string;
  badge: string;
  badgeTone: "ok" | "error" | "mixed";
  description: string;
  mode: InputMode;
  input: string;
}

