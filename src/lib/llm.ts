import { alignClaimSpans, extractClaimsFromText } from "./claims.ts";
import { DEMO_STEP1_ANSWERS, matchDemoPresetByInput } from "./demos.ts";
import type {
  ClaimCategory,
  ClaimStatus,
  ExtractedClaim,
  InputMode,
  SearchSource,
  Step1Response,
} from "../types/verification.ts";

interface LLMConfig {
  provider: "openai" | "gemini" | "none";
  model: string;
  apiKey: string;
  baseUrl?: string;
}

export function getLLMConfigs(): LLMConfig[] {
  const preferred = (process.env.LLM_PROVIDER || "auto").toLowerCase();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const configs: LLMConfig[] = [];

  if ((preferred === "openai" || preferred === "auto") && openaiKey) {
    configs.push({
      provider: "openai",
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      apiKey: openaiKey,
      baseUrl: (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, ""),
    });
  }

  if ((preferred === "gemini" || preferred === "auto") && geminiKey) {
    configs.push({
      provider: "gemini",
      model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
      apiKey: geminiKey,
    });
  }

  return configs;
}

export function getLLMConfig(): LLMConfig {
  return getLLMConfigs()[0] ?? { provider: "none", model: "built-in-fallback", apiKey: "" };
}

function parseJsonSafe<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

async function callSingleLLMJson<T>(
  cfg: LLMConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<{ data: T; provider: string; model: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    if (cfg.provider === "openai") {
      const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = json.choices?.[0]?.message?.content;
      if (!raw) throw new Error("Empty OpenAI response");
      return { data: parseJsonSafe<T>(raw), provider: "OpenAI", model: cfg.model };
    }

    if (cfg.provider === "gemini") {
      const modelsToTry = Array.from(
        new Set([cfg.model, "gemini-flash-latest", "gemini-2.5-flash-lite"])
      );

      let lastErr: Error | null = null;
      for (const modelName of modelsToTry) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          lastErr = new Error(`Gemini (${modelName}) HTTP ${res.status}`);
          if (res.status === 404 || res.status === 429 || res.status === 503) {
            continue;
          }
          throw lastErr;
        }
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!raw) throw new Error("Empty Gemini response");
        return {
          data: parseJsonSafe<T>(raw),
          provider: "Google Gemini",
          model: modelName,
        };
      }
      if (lastErr) throw lastErr;
    }
  } finally {
    clearTimeout(timer);
  }

  return null;
}

async function callLLMJson<T>(
  systemPrompt: string,
  userPrompt: string
): Promise<{ data: T; provider: string; model: string } | null> {
  const configs = getLLMConfigs();
  for (const cfg of configs) {
    try {
      const res = await callSingleLLMJson<T>(cfg, systemPrompt, userPrompt);
      if (res) return res;
    } catch (err) {
      console.warn(
        `[TruthCheck LLM] ${cfg.provider} (${cfg.model}) failed:`,
        err instanceof Error ? err.message : err
      );
    }
  }
  return null;
}

async function fetchWikipediaSummaryFallback(question: string): Promise<string | null> {
  if ((process.env.SEARCH_PROVIDER || "auto").toLowerCase() === "mock") {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      question
    )}&srlimit=1&format=json&utf8=1`;
    const searchRes = await fetch(searchUrl, {
      headers: { "User-Agent": "TruthCheckAI/1.0" },
      signal: controller.signal,
    });
    if (!searchRes.ok) return null;
    const searchJson = (await searchRes.json()) as {
      query?: { search?: Array<{ title: string }> };
    };
    const topTitle = searchJson.query?.search?.[0]?.title;
    if (!topTitle) return null;

    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      topTitle.replace(/\s+/g, "_")
    )}`;
    const summaryRes = await fetch(summaryUrl, {
      headers: { "User-Agent": "TruthCheckAI/1.0" },
      signal: controller.signal,
    });
    if (!summaryRes.ok) return null;
    const summaryJson = (await summaryRes.json()) as { extract?: string };
    const extract = summaryJson.extract?.trim();
    if (!extract) return null;

    // Take up to 4 clean sentences for verification
    const sentences = extract.match(/[^.!?]+[.!?]/g) ?? [extract];
    return sentences.slice(0, 4).join(" ").trim();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function runStep1Generation(
  input: string,
  mode: InputMode
): Promise<Step1Response> {
  const startedAt = Date.now();
  const trimmed = input.trim();

  if (mode === "answer") {
    const llmResult = await callLLMJson<{
      claims: Array<{ text: string; category?: ClaimCategory; searchQuery?: string }>;
    }>(
      "You extract verifiable factual claims from user-provided AI text. Return strict JSON: { \"claims\": [ { \"text\": \"exact verbatim sentence or clause from the input\", \"category\": \"date|number|entity|definition|current_fact|general\", \"searchQuery\": \"concise English web search query (translate to English if input is in Hinglish or another language)\" } ] }.",
      `Extract all verifiable factual claims verbatim from this text:\n\n${trimmed}`
    ).catch(() => null);

    const claims: ExtractedClaim[] = llmResult?.data?.claims?.length
      ? alignClaimSpans(trimmed, llmResult.data.claims)
      : extractClaimsFromText(trimmed);

    return {
      mode,
      query: trimmed,
      generatedAnswer: trimmed,
      claims,
      provider: llmResult ? llmResult.provider : "Deterministic Claim Extractor",
      model: llmResult ? llmResult.model : "rule-based-v1",
      isFallback: !llmResult,
      durationMs: Date.now() - startedAt,
    };
  }

  // Question mode: check demo preset first ONLY when no external LLM key is configured,
  // or always preserve deterministic demo behavior when user explicitly picks a demo preset?
  // Wait: if user picks the "Deliberate Errors" demo, preserving the deliberate error text
  // ensures the red-underline showcase always works even if an LLM key IS configured!
  const matchedPreset = matchDemoPresetByInput(trimmed);
  if (matchedPreset && DEMO_STEP1_ANSWERS[matchedPreset.id]) {
    const answer = DEMO_STEP1_ANSWERS[matchedPreset.id].answer;
    return {
      mode,
      query: trimmed,
      generatedAnswer: answer,
      claims: extractClaimsFromText(answer),
      provider: "Demo Preset Generator",
      model: matchedPreset.id,
      isFallback: true,
      durationMs: Date.now() - startedAt,
    };
  }

  // Try configured LLM (OpenAI / Gemini)
  const llmResult = await callLLMJson<{
    answer: string;
    claims: Array<{ text: string; category?: ClaimCategory; searchQuery?: string }>;
  }>(
    "You are Step 1 of TruthCheck AI. Answer the user's question or evaluate their statement clearly in 3-5 concise, factual English sentences (even if the prompt is in Hinglish or another language) rich with specific dates, numbers, names, and verifiable statements. Then return exact verbatim substrings for each factual claim along with concise English web search queries. Respond strictly in JSON: { \"answer\": \"...\", \"claims\": [ { \"text\": \"exact verbatim sentence from answer\", \"category\": \"date|number|entity|definition|current_fact|general\", \"searchQuery\": \"concise English search query\" } ] }.",
    `Input: ${trimmed}`
  ).catch(() => null);

  if (llmResult?.data?.answer) {
    const answer = llmResult.data.answer.trim();
    const claims = llmResult.data.claims?.length
      ? alignClaimSpans(answer, llmResult.data.claims)
      : extractClaimsFromText(answer);
    return {
      mode,
      query: trimmed,
      generatedAnswer: answer,
      claims,
      provider: llmResult.provider,
      model: llmResult.model,
      isFallback: false,
      durationMs: Date.now() - startedAt,
    };
  }

  // Zero-key live fallback: try Wikipedia summary for real-world questions
  const wikiDraft = await fetchWikipediaSummaryFallback(trimmed);
  if (wikiDraft) {
    return {
      mode,
      query: trimmed,
      generatedAnswer: wikiDraft,
      claims: extractClaimsFromText(wikiDraft),
      provider: "Wikipedia Draft Fallback (No LLM Key)",
      model: "wikipedia-rest-v1",
      isFallback: true,
      durationMs: Date.now() - startedAt,
    };
  }

  // Pure offline / unconfigured fallback
  const hasKeys = getLLMConfigs().length > 0;
  const fallbackAnswer = hasKeys
    ? `Configured LLM providers could not fulfill the request for "${trimmed}" (check API quota, billing, or model name in .env.local). You can still use "Verify Existing Answer" mode to paste any AI text for checking, or load one of the Demo Presets above.`
    : `No external LLM API key is configured for free-form question generation on "${trimmed}". Configure OPENAI_API_KEY or GEMINI_API_KEY in .env.local to generate live AI answers, switch to "Verify Existing Answer" mode to paste any AI text for checking, or load one of the Demo Presets above.`;
  return {
    mode,
    query: trimmed,
    generatedAnswer: fallbackAnswer,
    claims: extractClaimsFromText(fallbackAnswer),
    provider: hasKeys ? "Local Fallback (LLM Call Failed)" : "Local Fallback (No LLM Key)",
    model: "offline-template",
    isFallback: true,
    durationMs: Date.now() - startedAt,
  };
}

export interface LLMVerificationJudgment {
  status: ClaimStatus;
  reason: string;
  correction?: string;
  confidence: number;
}

export async function judgeClaimWithLLM(
  claimText: string,
  sources: SearchSource[]
): Promise<LLMVerificationJudgment | null> {
  if (sources.length === 0) return null;

  const evidenceBlock = sources
    .map((s, idx) => `[${idx + 1}] ${s.title} (${s.domain})\nURL: ${s.url}\nSnippet: ${s.snippet}`)
    .join("\n\n");

  const result = await callLLMJson<{
    status: ClaimStatus;
    reason: string;
    correction?: string;
    confidence?: number;
  }>(
    `You are Step 2 of TruthCheck AI, a strict factual verifier. Compare the CLAIM against the LIVE WEB EVIDENCE.
Classify status as:
- "verified": Evidence directly supports the core facts, dates, numbers, and names in the claim.
- "incorrect": Evidence contradicts a date, number, name, or core assertion in the claim.
- "unverified": Evidence is insufficient, inconclusive, or does not confirm/refute the claim.
Return strict JSON: { "status": "verified|incorrect|unverified", "reason": "1-2 sentence explanation citing what the evidence says", "correction": "if incorrect, state the accurate fact concisely, else omit or null", "confidence": 0-100 }.`,
    `CLAIM: ${claimText}\n\nLIVE WEB EVIDENCE:\n${evidenceBlock}`
  ).catch(() => null);

  if (!result?.data?.status) return null;

  const validStatus: ClaimStatus =
    result.data.status === "verified" ||
    result.data.status === "incorrect" ||
    result.data.status === "unverified"
      ? result.data.status
      : "unverified";

  return {
    status: validStatus,
    reason: result.data.reason || "Evaluated against retrieved web search evidence.",
    correction: result.data.correction || undefined,
    confidence: typeof result.data.confidence === "number" ? Math.min(100, Math.max(0, result.data.confidence)) : 80,
  };
}
