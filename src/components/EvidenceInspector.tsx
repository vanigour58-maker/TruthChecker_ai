"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  HelpCircle,
  Search,
  Sparkles,
} from "lucide-react";
import type { VerifiedClaim } from "@/types/verification";

interface EvidenceInspectorProps {
  claims: VerifiedClaim[];
  selectedClaimId: string | null;
  onSelectClaim: (claimId: string) => void;
}

export function EvidenceInspector({
  claims,
  selectedClaimId,
  onSelectClaim,
}: EvidenceInspectorProps) {
  const selected =
    claims.find((c) => c.id === selectedClaimId) ??
    claims.find((c) => c.status === "incorrect") ??
    claims[0];

  if (!selected) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-6 text-center text-sm text-slate-500">
        Run 2-step verification to inspect live web evidence and claim-level reasoning.
      </div>
    );
  }

  const statusMeta =
    selected.status === "incorrect"
      ? {
          label: "Incorrect / Contradicted",
          badgeCls: "bg-red-100 text-red-800 border-red-200",
          borderCls: "border-red-200",
          icon: <AlertTriangle className="h-4 w-4 text-red-600" />,
        }
      : selected.status === "verified"
      ? {
          label: "Verified / OK",
          badgeCls: "bg-emerald-100 text-emerald-800 border-emerald-200",
          borderCls: "border-emerald-200",
          icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
        }
      : {
          label: "Unverified / Ambiguous",
          badgeCls: "bg-amber-100 text-amber-800 border-amber-200",
          borderCls: "border-amber-200",
          icon: <HelpCircle className="h-4 w-4 text-amber-600" />,
        };

  return (
    <div className={`rounded-xl border bg-white shadow-xs ${statusMeta.borderCls}`}>
      {/* Claim Navigator Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 bg-slate-50/70 rounded-t-xl">
        <div className="flex items-center gap-2">
          {statusMeta.icon}
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Evidence & Reason Inspector
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {claims.map((claim, idx) => {
            const active = claim.id === selected.id;
            const dotColor =
              claim.status === "incorrect"
                ? "bg-red-500"
                : claim.status === "verified"
                ? "bg-emerald-500"
                : "bg-amber-500";
            return (
              <button
                key={claim.id}
                type="button"
                onClick={() => onSelectClaim(claim.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                Claim {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Claim Details */}
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeCls}`}
            >
              {statusMeta.label}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 capitalize">
              {selected.category.replace("_", " ")}
            </span>
            {selected.isMockSearch && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
                Mock / Curated Fallback
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Confidence:</span>
            <span className="font-semibold text-slate-800">{selected.confidence}%</span>
          </div>
        </div>

        {/* Checked Statement */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Checked Claim
          </div>
          <p className="font-medium leading-relaxed">&ldquo;{selected.text}&rdquo;</p>
        </div>

        {/* Reason & Flag Explanation */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {selected.status === "incorrect"
              ? "Why It Was Flagged"
              : selected.status === "verified"
              ? "Verification Finding"
              : "Why It Is Unverified"}
          </div>
          <p className="text-sm leading-relaxed text-slate-700">{selected.reason}</p>
        </div>

        {/* Correction Callout when contradicted */}
        {selected.correction && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 p-3.5">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-800">
              <Sparkles className="h-3.5 w-3.5" />
              Verified Correction
            </div>
            <p className="text-sm font-medium text-emerald-950">{selected.correction}</p>
          </div>
        )}

        {/* Search Query & Live Sources */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Globe className="h-3.5 w-3.5" />
              Live Web Sources ({selected.sources.length})
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-600">
              <Search className="h-3 w-3 text-slate-400" />
              <span className="font-mono">{selected.searchQuery}</span>
            </div>
          </div>

          <div className="grid gap-2.5">
            {selected.sources.map((src, idx) => (
              <a
                key={`${src.url}-${idx}`}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block rounded-lg border border-slate-200 bg-white p-3 transition hover:border-indigo-300 hover:bg-indigo-50/30"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-800 group-hover:text-indigo-700">
                    {src.title}
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-indigo-600 mt-0.5" />
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-indigo-600">
                  {src.domain}
                  {src.publishedDate ? ` • ${src.publishedDate}` : ""}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {src.snippet}
                </p>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

