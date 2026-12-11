import { findCuratedFactCheck } from "./demos.ts";
import type { SearchSource } from "../types/verification.ts";

export interface SearchResultBundle {
  sources: SearchSource[];
  provider: string;
  isMockSearch: boolean;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "web-source";
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 4500
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function searchTavily(query: string, apiKey: string): Promise<SearchSource[]> {
  const res = await fetchWithTimeout("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: "basic",
      max_results: 4,
      include_answer: false,
    }),
  });
  if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`);
  const data = (await res.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string; published_date?: string }>;
  };
  return (data.results ?? [])
    .filter((r) => r.url && r.content)
    .map((r) => ({
      title: r.title || "Web Result",
      url: r.url!,
      snippet: r.content!.slice(0, 320),
      domain: extractDomain(r.url!),
      publishedDate: r.published_date,
    }));
}

async function searchSerper(query: string, apiKey: string): Promise<SearchSource[]> {
  const res = await fetchWithTimeout("https://google.serper.dev/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-KEY": apiKey,
    },
    body: JSON.stringify({ q: query, num: 4 }),
  });
  if (!res.ok) throw new Error(`Serper HTTP ${res.status}`);
  const data = (await res.json()) as {
    organic?: Array<{ title?: string; link?: string; snippet?: string; date?: string }>;
    answerBox?: { title?: string; link?: string; snippet?: string; answer?: string };
  };

  const sources: SearchSource[] = [];
  if (data.answerBox?.snippet || data.answerBox?.answer) {
    const url = data.answerBox.link || "https://www.google.com/search?q=" + encodeURIComponent(query);
    sources.push({
      title: data.answerBox.title || "Google Answer Box",
      url,
      snippet: (data.answerBox.answer || data.answerBox.snippet || "").slice(0, 320),
      domain: extractDomain(url),
    });
  }
  for (const item of data.organic ?? []) {
    if (!item.link || !item.snippet) continue;
    sources.push({
      title: item.title || "Google Result",
      url: item.link,
      snippet: item.snippet.slice(0, 320),
      domain: extractDomain(item.link),
      publishedDate: item.date,
    });
  }
  return sources.slice(0, 4);
}

async function searchBrave(query: string, apiKey: string): Promise<SearchSource[]> {
  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=4`;
  const res = await fetchWithTimeout(url, {
    headers: {
      Accept: "application/json",
      "X-Subscription-Token": apiKey,
    },
  });
  if (!res.ok) throw new Error(`Brave HTTP ${res.status}`);
  const data = (await res.json()) as {
    web?: { results?: Array<{ title?: string; url?: string; description?: string; age?: string }> };
  };
  return (data.web?.results ?? [])
    .filter((r) => r.url && r.description)
    .map((r) => ({
      title: r.title || "Brave Result",
      url: r.url!,
      snippet: r.description!.replace(/<[^>]+>/g, "").slice(0, 320),
      domain: extractDomain(r.url!),
      publishedDate: r.age,
    }));
}

async function searchWikipediaAndDuckDuckGo(query: string): Promise<SearchSource[]> {
  const sources: SearchSource[] = [];

  // 1. Wikipedia Action Search API (live encyclopedia data, reliable JSON, no key needed)
  try {
    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&srlimit=3&format=json&utf8=1`;
    const res = await fetchWithTimeout(wikiUrl, {
      headers: { "User-Agent": "TruthCheckAI/1.0 (fact-verification-mini-project)" },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        query?: { search?: Array<{ title: string; snippet: string; pageid: number }> };
      };
      for (const item of data.query?.search ?? []) {
        const cleanSnippet = item.snippet
          .replace(/<[^>]+>/g, "")
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, "&")
          .replace(/&#039;/g, "'");
        const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, "_"))}`;
        sources.push({
          title: `${item.title} — Wikipedia`,
          url: pageUrl,
          snippet: cleanSnippet,
          domain: "en.wikipedia.org",
        });
      }
    }
  } catch {
    // Ignore and try DuckDuckGo
  }

  // 2. DuckDuckGo Instant Answer API
  try {
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetchWithTimeout(ddgUrl, {
      headers: { "User-Agent": "TruthCheckAI/1.0" },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        Heading?: string;
        AbstractText?: string;
        AbstractURL?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      };
      if (data.AbstractText && data.AbstractURL) {
        sources.unshift({
          title: data.Heading ? `${data.Heading} — DuckDuckGo Summary` : "DuckDuckGo Instant Answer",
          url: data.AbstractURL,
          snippet: data.AbstractText.slice(0, 320),
          domain: extractDomain(data.AbstractURL),
        });
      } else if (data.RelatedTopics && data.RelatedTopics.length > 0) {
        const first = data.RelatedTopics.find((t) => t.Text && t.FirstURL);
        if (first?.Text && first?.FirstURL) {
          sources.push({
            title: "DuckDuckGo Related Topic",
            url: first.FirstURL,
            snippet: first.Text.slice(0, 320),
            domain: extractDomain(first.FirstURL),
          });
        }
      }
    }
  } catch {
    // Ignore DuckDuckGo error
  }

  return sources.slice(0, 4);
}

function buildMockFallbackSources(claimText: string, query: string): SearchSource[] {
  const curated = findCuratedFactCheck(claimText);
  if (curated) {
    return curated.sources;
  }

  return [
    {
      title: `Mock Web Search Fallback: ${query}`,
      url: `https://duckduckgo.com/?q=${encodeURIComponent(query)}`,
      domain: "mock-search.local",
      snippet:
        "No external live search API key was configured and live public endpoints were unreachable; running in offline mock-search fallback mode.",
    },
  ];
}

/**
 * Queries the configured live web search provider, with graceful fallback to
 * free Wikipedia/DuckDuckGo search and then deterministic mock search.
 */
export async function searchLiveWeb(
  query: string,
  claimText: string
): Promise<SearchResultBundle> {
  const configured = (process.env.SEARCH_PROVIDER || "auto").toLowerCase();
  const tavilyKey = process.env.TAVILY_API_KEY?.trim();
  const serperKey = process.env.SERPER_API_KEY?.trim();
  const braveKey = process.env.BRAVE_SEARCH_API_KEY?.trim();

  if (configured === "mock") {
    return {
      sources: buildMockFallbackSources(claimText, query),
      provider: "Mock Search (Configured)",
      isMockSearch: true,
    };
  }

  try {
    if ((configured === "tavily" || configured === "auto") && tavilyKey) {
      const results = await searchTavily(query, tavilyKey);
      if (results.length > 0) {
        return { sources: results, provider: "Tavily Live Search", isMockSearch: false };
      }
    }

    if ((configured === "serper" || configured === "auto") && serperKey) {
      const results = await searchSerper(query, serperKey);
      if (results.length > 0) {
        return { sources: results, provider: "Serper Google Search", isMockSearch: false };
      }
    }

    if ((configured === "brave" || configured === "auto") && braveKey) {
      const results = await searchBrave(query, braveKey);
      if (results.length > 0) {
        return { sources: results, provider: "Brave Live Search", isMockSearch: false };
      }
    }

    if (configured === "duckduckgo" || configured === "auto") {
      const results = await searchWikipediaAndDuckDuckGo(query);
      if (results.length > 0) {
        return {
          sources: results,
          provider: "Wikipedia & DuckDuckGo Live Search",
          isMockSearch: false,
        };
      }
    }
  } catch {
    // Fall through gracefully to mock/curated fallback
  }

  return {
    sources: buildMockFallbackSources(claimText, query),
    provider: "Mock / Curated Search Fallback",
    isMockSearch: true,
  };
}
