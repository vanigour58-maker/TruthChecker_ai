# TruthCheck AI

**TruthCheck AI** is a 2-step AI answer verification web application that generates (or accepts) an AI response, extracts verifiable factual claims, cross-checks them against live web search results, and visually highlights verified vs. inaccurate parts inline.

---

## Core 2-Step Verification Workflow

1. **Step 1 — Initial Answer Generation & Claim Extraction (`/api/verify/step1`)**
   - Supports two modes:
     - **Ask Question (2-Step):** Generates a concise, fact-dense answer using OpenAI or Google Gemini (with a zero-key Wikipedia & Demo fallback if no LLM key is configured) and extracts verifiable claims with exact character spans.
     - **Verify Existing Answer:** Accepts any pasted AI-generated text and extracts factual claims (dates, numbers, entities, definitions, current facts).

2. **Step 2 — Live Web Cross-Check (`/api/verify/step2`)**
   - Queries live web search for each extracted claim (`Tavily`, `Serper`, `Brave Search`, or zero-key `Wikipedia + DuckDuckGo`, with graceful offline/mock fallback).
   - Classifies every claim as:
     - **Verified / OK** — subtle green underline + `OK` badge
     - **Incorrect / Contradicted** — **red wavy underline** (`text-decoration: underline wavy #ef4444`) + red tint + `Flagged` badge
     - **Unverified / Ambiguous** — amber dashed underline + `Unverified` badge
   - Selecting or hovering any segment opens the **Evidence & Reason Inspector** with the flag explanation, verified correction, search query, and clickable live source snippets.

---

## Folder Structure

```text
truthcheck-ai/
├── .env.example                      # Environment variables for LLM & Search APIs
├── package.json
├── next.config.ts
├── tsconfig.json
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── health/route.ts       # Active LLM & Search provider status
│   │   │   └── verify/
│   │   │       ├── step1/route.ts    # Step 1: Answer generation & claim extraction
│   │   │       └── step2/route.ts    # Step 2: Live web cross-check & classification
│   │   ├── globals.css               # Tailwind v4 + wavy red underline styles
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── EvidenceInspector.tsx     # Source links, snippets, reasons & corrections
│   │   ├── HighlightedOutput.tsx     # Inline annotated text with hover tooltips
│   │   └── TruthCheckWorkspace.tsx   # Main split-pane UI & Demo Mode presets
│   ├── lib/
│   │   ├── claims.ts                 # Sentence/claim extraction & span alignment
│   │   ├── demos.ts                  # 3 preset demo test cases & curated fact checks
│   │   ├── llm.ts                    # OpenAI / Gemini integration + fallback draft
│   │   ├── search.ts                 # Tavily / Serper / Brave / DDG+Wiki / Mock search
│   │   └── verifier.ts               # Step 2 orchestration & evidence matching
│   └── types/
│       └── verification.ts           # Shared TypeScript interfaces
└── tests/
    └── verification.test.ts          # Unit & integration tests (node:test)
```

---

## Setup & Running Locally

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables (Optional)
TruthCheck AI works **out of the box** without any API keys using its Demo Mode presets, Wikipedia/DuckDuckGo zero-key search, and offline mock fallback.

To enable full live LLM generation & commercial search APIs, copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Add any combination of keys in `.env.local`:
- **LLM (Step 1 & Step 2):** `OPENAI_API_KEY` or `GEMINI_API_KEY`
- **Live Search (Step 2):** `TAVILY_API_KEY`, `SERPER_API_KEY`, or `BRAVE_SEARCH_API_KEY`

### 3. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Run Tests & Production Build
```bash
npm test
npm run build
```

---

## Built-In Demo / Sample Mode Presets

1. **James Webb Space Telescope (All Verified):** Demonstrates a clean `"OK"` result where every date, mirror spec, and agency detail passes verification.
2. **Programming Languages History (Deliberate Errors):** Demonstrates the **red wavy underline** and Evidence Inspector catching wrong release years (`Python 3.0 in 2015` -> `2008`, `TypeScript by Google in 2016` -> `Microsoft in 2012`).
3. **Verify Existing AI Answer (Mixed Results):** Pre-fills the "Verify Existing Answer" mode with verified facts, a contradicted Statue of Liberty claim, and an unverified 2027 Mars schedule.

