"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { DEMO_PRESETS } from "@/lib/demos";
import { EvidenceInspector } from "@/components/EvidenceInspector";
import { HighlightedOutput } from "@/components/HighlightedOutput";
import type {
  DemoPreset,
  InputMode,
  Step1Response,
  Step2Response,
} from "@/types/verification";

type StepPhase = "idle" | "running" | "done" | "error";

interface HealthStatus {
  llmConfigured: boolean;
  llmProvider: string;
  searchProvider: string;
}

export function TruthCheckWorkspace() {
  const [mode, setMode] = useState<InputMode>("question");
  const [input, setInput] = useState<string>(DEMO_PRESETS[1].input);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    DEMO_PRESETS[1].id
  );

  const [step1Status, setStep1Status] = useState<StepPhase>("idle");
  const [step2Status, setStep2Status] = useState<StepPhase>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [step1Result, setStep1Result] = useState<Step1Response | null>(null);
  const [step2Result, setStep2Result] = useState<Step2Response | null>(null);
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [showInlineBadges, setShowInlineBadges] = useState<boolean>(true);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HealthStatus | null) => {
        if (data) setHealth(data);
      })
      .catch(() => {
        // Non-blocking status probe
      });
  }, []);

  async function executeVerification(targetInput: string, targetMode: InputMode) {
    const trimmed = targetInput.trim();
    if (!trimmed) {
      setErrorMessage("Please enter a question, topic, or existing AI answer first.");
      return;
    }

    setErrorMessage(null);
    setStep1Result(null);
    setStep2Result(null);
    setSelectedClaimId(null);
    setStep1Status("running");
    setStep2Status("idle");

    try {
      // Step 1: Initial Answer Generation & Claim Extraction
      const res1 = await fetch("/api/verify/step1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: trimmed, mode: targetMode }),
      });

      const data1 = (await res1.json()) as Step1Response & { error?: string };
      if (!res1.ok || data1.error) {
        throw new Error(data1.error || "Step 1 failed.");
      }

      setStep1Result(data1);
      setStep1Status("done");

      if (!data1.claims || data1.claims.length === 0) {
        setStep2Status("done");
        return;
      }

      // Step 2: Live Web Cross-Check
      setStep2Status("running");
      const res2 = await fetch("/api/verify/step2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claims: data1.claims }),
      });

      const data2 = (await res2.json()) as Step2Response & { error?: string };
      if (!res2.ok || data2.error) {
        throw new Error(data2.error || "Step 2 failed.");
      }

      setStep2Result(data2);
      setStep2Status("done");

      // Automatically select first flagged claim (or first claim) in Inspector
      const firstFlagged = data2.verifiedClaims.find(
        (c) => c.status === "incorrect"
      );
      const firstUnverified = data2.verifiedClaims.find(
        (c) => c.status === "unverified"
      );
      setSelectedClaimId(
        firstFlagged?.id ??
          firstUnverified?.id ??
          data2.verifiedClaims[0]?.id ??
          null
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Verification failed";
      setErrorMessage(msg);
      setStep1Status((prev) => (prev === "running" ? "error" : prev));
      setStep2Status((prev) => (prev === "running" ? "error" : prev));
    }
  }

  function handleSelectPreset(preset: DemoPreset) {
    setMode(preset.mode);
    setInput(preset.input);
    setActivePresetId(preset.id);
    void executeVerification(preset.input, preset.mode);
  }

  function handleReset() {
    setInput("");
    setActivePresetId(null);
    setStep1Status("idle");
    setStep2Status("idle");
    setStep1Result(null);
    setStep2Result(null);
    setSelectedClaimId(null);
    setErrorMessage(null);
  }

  const isRunning = step1Status === "running" || step2Status === "running";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation & Provider Status */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  TruthCheck AI
                </h1>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 border border-indigo-200">
                  2-Step Fact Verifier
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Cross-checks AI responses against live web search & highlights inaccurate claims
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {health && (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-600">
                  <Sparkles className="h-3 w-3 text-indigo-500" />
                  <span className="font-medium">LLM:</span> {health.llmProvider}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-600">
                  <Zap className="h-3 w-3 text-emerald-500" />
                  <span className="font-medium">Search:</span> {health.searchProvider}
                </span>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* Demo / Sample Mode Preset Strip */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Demo / Sample Mode — One-Click Test Cases
              </h2>
              <p className="text-xs text-slate-500">
                Try an all-verified &ldquo;OK&rdquo; case, a deliberate error case (red wavy underline), or paste-to-verify mode.
              </p>
            </div>

            {/* Inline Legend */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Verified / OK
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="claim-incorrect px-1 text-[11px] font-medium text-red-700">
                  Flagged
                </span>
                Incorrect / Contradicted
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="claim-unverified px-1 text-[11px] font-medium text-amber-800">
                  Ambiguous
                </span>
                Unverified
              </span>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {DEMO_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              const badgeCls =
                preset.badgeTone === "ok"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : preset.badgeTone === "error"
                  ? "bg-red-50 text-red-700 border-red-200"
                  : "bg-amber-50 text-amber-700 border-amber-200";

              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleSelectPreset(preset)}
                  className={`group flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                    isActive
                      ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                  } disabled:opacity-60`}
                >
                  <div className="mb-1.5 flex w-full items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeCls}`}
                    >
                      {preset.badge}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 group-hover:translate-x-0.5 transition">
                      Run Demo <Play className="h-3 w-3" />
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {preset.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2-Step Pipeline Status Bar + Summary Accuracy Badge */}
        <section className="grid gap-3 md:grid-cols-12">
          {/* Step 1 Status */}
          <div className="md:col-span-4 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    step1Status === "done"
                      ? "bg-emerald-100 text-emerald-700"
                      : step1Status === "running"
                      ? "bg-indigo-100 text-indigo-700"
                      : step1Status === "error"
                      ? "bg-red-100 text-red-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {step1Status === "running" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : step1Status === "done" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    "1"
                  )}
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Step 1: Initial Answer & Claims
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {step1Status === "idle" && "Waiting to run"}
                    {step1Status === "running" && "Generating & extracting claims..."}
                    {step1Status === "done" &&
                      `${step1Result?.claims.length ?? 0} claims • ${step1Result?.durationMs ?? 0}ms`}
                    {step1Status === "error" && "Step 1 encountered an error"}
                  </div>
                </div>
              </div>
              {step1Result && (
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  {step1Result.provider}
                </span>
              )}
            </div>
          </div>

          {/* Step 2 Status */}
          <div className="md:col-span-4 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    step2Status === "done"
                      ? "bg-emerald-100 text-emerald-700"
                      : step2Status === "running"
                      ? "bg-indigo-100 text-indigo-700"
                      : step2Status === "error"
                      ? "bg-red-100 text-red-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {step2Status === "running" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : step2Status === "done" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    "2"
                  )}
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Step 2: Live Web Cross-Check
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {step2Status === "idle" && "Queued after Step 1"}
                    {step2Status === "running" && "Searching live web sources..."}
                    {step2Status === "done" &&
                      `Checked in ${step2Result?.durationMs ?? 0}ms`}
                    {step2Status === "error" && "Step 2 encountered an error"}
                  </div>
                </div>
              </div>
              {step2Result && (
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  {step2Result.isMockSearch ? "Fallback/Curated" : "Live Search"}
                </span>
              )}
            </div>
          </div>

          {/* Overall Summary Verification Badge */}
          <div className="md:col-span-4 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs flex items-center justify-between gap-3">
            {step2Result ? (
              <>
                <div className="flex items-center gap-2.5">
                  {step2Result.overallStatus === "OK" ? (
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                  ) : step2Result.overallStatus === "ISSUES_FOUND" ? (
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-100 text-red-700">
                      <ShieldAlert className="h-5 w-5" />
                    </div>
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                      <HelpCircle className="h-5 w-5" />
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        data-testid="summary-status-badge"
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          step2Result.overallStatus === "OK"
                            ? "bg-emerald-600 text-white"
                            : step2Result.overallStatus === "ISSUES_FOUND"
                            ? "bg-red-600 text-white"
                            : "bg-amber-500 text-white"
                        }`}
                      >
                        {step2Result.overallStatus === "OK"
                          ? "OK"
                          : step2Result.overallStatus === "ISSUES_FOUND"
                          ? `${step2Result.counts.incorrect} Flagged`
                          : "Needs Review"}
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        {step2Result.accuracyScore}% Score
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {step2Result.counts.verified} verified •{" "}
                      {step2Result.counts.incorrect} incorrect •{" "}
                      {step2Result.counts.unverified} unverified
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2.5 text-slate-400">
                <ClipboardCheck className="h-5 w-5" />
                <div className="text-xs">
                  <div className="font-semibold text-slate-600">
                    Verification Summary
                  </div>
                  <div>Run verification to see OK / Flagged status</div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Main Split-Pane Workspace */}
        <section className="grid gap-5 lg:grid-cols-12 items-start">
          {/* Left Pane: Input, Controls & Extracted Claims List */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
              {/* Mode Toggle */}
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setMode("question");
                    setActivePresetId(null);
                  }}
                  className={`rounded-md px-3 py-2 transition ${
                    mode === "question"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Ask Question (2-Step)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("answer");
                    setActivePresetId(null);
                  }}
                  className={`rounded-md px-3 py-2 transition ${
                    mode === "answer"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Verify Existing Answer
                </button>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="truthcheck-input"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-600"
                  >
                    {mode === "question"
                      ? "Question or Topic"
                      : "Paste AI-Generated Response to Verify"}
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {input.length} chars
                  </span>
                </div>
                <textarea
                  id="truthcheck-input"
                  rows={mode === "question" ? 4 : 7}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    setActivePresetId(null);
                  }}
                  placeholder={
                    mode === "question"
                      ? "e.g., What are the key facts about the James Webb Space Telescope?"
                      : "Paste any AI-generated paragraph containing dates, statistics, names, or facts..."
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50/50 p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {errorMessage && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {errorMessage}
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={isRunning || !input.trim()}
                  onClick={() => executeVerification(input, mode)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {step1Status === "running"
                        ? "Step 1: Generating Answer..."
                        : "Step 2: Cross-Checking Web..."}
                    </>
                  ) : (
                    <>
                      Run 2-Step Verification
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isRunning}
                  onClick={handleReset}
                  title="Clear workspace"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Extracted Claims Breakdown List */}
            {step1Result && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Extracted Factual Claims ({step1Result.claims.length})
                  </h3>
                  {step2Result && (
                    <span className="text-[11px] text-slate-500">
                      Click any claim to inspect
                    </span>
                  )}
                </div>

                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {(step2Result?.verifiedClaims ?? step1Result.claims).map(
                    (claim, idx) => {
                      const verified = "status" in claim ? claim : null;
                      const isSelected = selectedClaimId === claim.id;

                      return (
                        <button
                          key={claim.id}
                          type="button"
                          onClick={() => verified && setSelectedClaimId(claim.id)}
                          disabled={!verified}
                          className={`w-full rounded-lg border p-2.5 text-left transition ${
                            isSelected
                              ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
                              : verified?.status === "incorrect"
                              ? "border-red-200 bg-red-50/40 hover:bg-red-50"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-500">
                              Claim #{idx + 1} • {claim.category.replace("_", " ")}
                            </span>
                            {verified ? (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  verified.status === "verified"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : verified.status === "incorrect"
                                    ? "bg-red-100 text-red-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {verified.status === "verified" && (
                                  <>
                                    <CheckCircle2 className="h-2.5 w-2.5" /> OK
                                  </>
                                )}
                                {verified.status === "incorrect" && (
                                  <>
                                    <AlertTriangle className="h-2.5 w-2.5" /> Incorrect
                                  </>
                                )}
                                {verified.status === "unverified" && (
                                  <>
                                    <HelpCircle className="h-2.5 w-2.5" /> Unverified
                                  </>
                                )}
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-indigo-600">
                                Pending check...
                              </span>
                            )}
                          </div>
                          <p className="text-xs leading-relaxed text-slate-700 line-clamp-2">
                            {claim.text}
                          </p>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Pane: Highlighted Output View + Evidence & Reason Inspector */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-slate-600" />
                  <h2 className="text-sm font-bold text-slate-800">
                    Highlighted Output View
                  </h2>
                  {step2Result && (
                    <span className="text-xs text-slate-500">
                      (Hover or click any highlighted segment)
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowInlineBadges((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  {showInlineBadges ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Hide Inline Badges
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Show Inline Badges
                    </>
                  )}
                </button>
              </div>

              {step1Result ? (
                <HighlightedOutput
                  answerText={step1Result.generatedAnswer}
                  extractedClaims={step1Result.claims}
                  verifiedClaims={step2Result?.verifiedClaims ?? null}
                  selectedClaimId={selectedClaimId}
                  onSelectClaim={setSelectedClaimId}
                  showInlineBadges={showInlineBadges}
                  isVerifyingStep2={step2Status === "running"}
                />
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white/80 p-10 text-center">
                  <ShieldCheck className="mx-auto h-9 w-9 text-slate-300" />
                  <h3 className="mt-3 text-sm font-semibold text-slate-700">
                    Ready to Verify AI Claims
                  </h3>
                  <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                    Click any <strong>Demo Preset</strong> above or enter your own question / AI-generated text and click{" "}
                    <strong>Run 2-Step Verification</strong>. Inaccurate parts will be flagged with a{" "}
                    <span className="claim-incorrect text-red-700">red wavy underline</span>.
                  </p>
                </div>
              )}
            </div>

            {/* Evidence & Reason Inspector */}
            <EvidenceInspector
              claims={step2Result?.verifiedClaims ?? []}
              selectedClaimId={selectedClaimId}
              onSelectClaim={setSelectedClaimId}
            />
          </div>
        </section>
      </main>
    </div>
  );
}

