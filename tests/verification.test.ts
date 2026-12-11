import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { alignClaimSpans, extractClaimsFromText } from "../src/lib/claims.ts";
import { DEMO_PRESETS } from "../src/lib/demos.ts";
import { runStep1Generation } from "../src/lib/llm.ts";
import { heuristicVerifyClaim, runStep2Verification } from "../src/lib/verifier.ts";

describe("Claim extraction & span alignment", () => {
  it("extracts sentences with decimals and versions without splitting prematurely", () => {
    const text =
      "Python 3.0 was released in 2015. JWST has a 6.5-meter mirror. Node.js launched in 2009.";
    const claims = extractClaimsFromText(text);

    assert.equal(claims.length, 3);
    assert.equal(claims[0].text, "Python 3.0 was released in 2015.");
    assert.equal(text.slice(claims[1].startIndex, claims[1].endIndex), "JWST has a 6.5-meter mirror.");
    assert.equal(text.slice(claims[2].startIndex, claims[2].endIndex), "Node.js launched in 2009.");
  });

  it("aligns verbatim claims back to non-overlapping character indices", () => {
    const full = "First fact in 1991. Second fact about 330 meters.";
    const aligned = alignClaimSpans(full, [
      { text: "First fact in 1991.", category: "date" },
      { text: "Second fact about 330 meters.", category: "number" },
    ]);

    assert.equal(aligned.length, 2);
    assert.equal(full.slice(aligned[0].startIndex, aligned[0].endIndex), "First fact in 1991.");
    assert.equal(full.slice(aligned[1].startIndex, aligned[1].endIndex), "Second fact about 330 meters.");
  });
});

describe("Heuristic evidence verification", () => {
  it("marks claim as verified when entities and year match retrieved sources", () => {
    const result = heuristicVerifyClaim(
      "Node.js was created by Ryan Dahl in 2009 using Chrome V8.",
      [
        {
          title: "About Node.js",
          url: "https://nodejs.org/en/about",
          domain: "nodejs.org",
          snippet: "Node.js was originally written by Ryan Dahl in 2009 on Chrome's V8 engine.",
        },
      ],
      false
    );

    assert.equal(result.status, "verified");
    assert.ok(result.confidence >= 70);
  });

  it("flags claim as incorrect when retrieved evidence cites a different year", () => {
    const result = heuristicVerifyClaim(
      "TypeScript was released in 2016 as a typed superset of JavaScript.",
      [
        {
          title: "TypeScript — Wikipedia",
          url: "https://en.wikipedia.org/wiki/TypeScript",
          domain: "en.wikipedia.org",
          snippet: "TypeScript is a typed superset of JavaScript first released by Microsoft in 2012.",
        },
      ],
      false
    );

    assert.equal(result.status, "incorrect");
    assert.ok(result.correction?.includes("2012"));
  });

  it("returns unverified in offline mock-only fallback without curated match", () => {
    const result = heuristicVerifyClaim(
      "Unrecognized custom statement from 2042.",
      [
        {
          title: "Mock Web Search Fallback",
          url: "https://duckduckgo.com/?q=test",
          domain: "mock-search.local",
          snippet: "Offline mock fallback.",
        },
      ],
      true
    );

    assert.equal(result.status, "unverified");
  });
});

describe("2-Step Demo Preset workflows (offline deterministic mode)", () => {
  it("verifies JWST preset as OK (100% verified)", async () => {
    process.env.SEARCH_PROVIDER = "mock";
    const preset = DEMO_PRESETS.find((p) => p.id === "jwst-ok")!;
    const step1 = await runStep1Generation(preset.input, preset.mode);
    const step2 = await runStep2Verification(step1.claims);

    assert.equal(step2.overallStatus, "OK");
    assert.equal(step2.counts.incorrect, 0);
    assert.equal(step2.counts.unverified, 0);
    assert.equal(step2.counts.verified, step1.claims.length);
  });

  it("flags deliberate errors in programming languages preset", async () => {
    process.env.SEARCH_PROVIDER = "mock";
    const preset = DEMO_PRESETS.find((p) => p.id === "tech-errors")!;
    const step1 = await runStep1Generation(preset.input, preset.mode);
    const step2 = await runStep2Verification(step1.claims);

    assert.equal(step2.overallStatus, "ISSUES_FOUND");
    assert.equal(step2.counts.verified, 2);
    assert.equal(step2.counts.incorrect, 2);
    const flagged = step2.verifiedClaims.filter((c) => c.status === "incorrect");
    assert.ok(flagged.every((c) => Boolean(c.correction)));
  });

  it("verifies pasted mixed answer with verified, incorrect, and unverified claims", async () => {
    process.env.SEARCH_PROVIDER = "mock";
    const preset = DEMO_PRESETS.find((p) => p.id === "paste-verify-mixed")!;
    const step1 = await runStep1Generation(preset.input, preset.mode);
    const step2 = await runStep2Verification(step1.claims);

    assert.equal(step2.overallStatus, "ISSUES_FOUND");
    assert.ok(step2.counts.verified >= 2);
    assert.equal(step2.counts.incorrect, 1);
    assert.equal(step2.counts.unverified, 1);
  });
});

