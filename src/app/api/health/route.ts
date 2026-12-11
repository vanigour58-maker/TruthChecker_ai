import { NextResponse } from "next/server";
import { getLLMConfigs } from "@/lib/llm";

export async function GET() {
  const llms = getLLMConfigs();
  const searchPref = (process.env.SEARCH_PROVIDER || "auto").toLowerCase();

  let activeSearch = "Wikipedia & DuckDuckGo (Zero-Key Live) + Mock Fallback";
  if (searchPref === "mock") {
    activeSearch = "Mock Search (Configured)";
  } else if ((searchPref === "tavily" || searchPref === "auto") && process.env.TAVILY_API_KEY?.trim()) {
    activeSearch = "Tavily Live Search";
  } else if ((searchPref === "serper" || searchPref === "auto") && process.env.SERPER_API_KEY?.trim()) {
    activeSearch = "Serper Google Search";
  } else if ((searchPref === "brave" || searchPref === "auto") && process.env.BRAVE_SEARCH_API_KEY?.trim()) {
    activeSearch = "Brave Live Search";
  }

  const llmSummary =
    llms.length === 0
      ? "Demo / Wikipedia Fallback"
      : llms.map((c) => `${c.provider} (${c.model})`).join(" → ");

  return NextResponse.json({
    ok: true,
    llmConfigured: llms.length > 0,
    llmProvider: llmSummary,
    searchProvider: activeSearch,
  });
}

