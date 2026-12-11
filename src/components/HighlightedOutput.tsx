"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react";
import type { ExtractedClaim, VerifiedClaim } from "@/types/verification";

interface HighlightedOutputProps {
  answerText: string;
  extractedClaims: ExtractedClaim[];
  verifiedClaims: VerifiedClaim[] | null;
  selectedClaimId: string | null;
  onSelectClaim: (claimId: string) => void;
  showInlineBadges: boolean;
  isVerifyingStep2: boolean;
}

interface TextSegment {
  key: string;
  text: string;
  claim?: VerifiedClaim;
  pendingClaim?: ExtractedClaim;
}

function buildSegments(
  answerText: string,
  extractedClaims: ExtractedClaim[],
  verifiedClaims: VerifiedClaim[] | null
): TextSegment[] {
  const sourceClaims = verifiedClaims ?? extractedClaims;
  if (!sourceClaims || sourceClaims.length === 0) {
    return [{ key: "raw-0", text: answerText }];
  }

  const sorted = [...sourceClaims].sort((a, b) => a.startIndex - b.startIndex);
  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const item of sorted) {
    if (item.startIndex < cursor || item.startIndex >= answerText.length) {
      continue;
    }
    if (item.startIndex > cursor) {
      segments.push({
        key: `gap-${cursor}`,
        text: answerText.slice(cursor, item.startIndex),
      });
    }

    const end = Math.min(item.endIndex, answerText.length);
    const sliceText = answerText.slice(item.startIndex, end);
    if ("status" in item) {
      segments.push({
        key: item.id,
        text: sliceText,
        claim: item as VerifiedClaim,
      });
    } else {
      segments.push({
        key: item.id,
        text: sliceText,
        pendingClaim: item,
      });
    }
    cursor = end;
  }

  if (cursor < answerText.length) {
    segments.push({
      key: `tail-${cursor}`,
      text: answerText.slice(cursor),
    });
  }

  return segments;
}

export function HighlightedOutput({
  answerText,
  extractedClaims,
  verifiedClaims,
  selectedClaimId,
  onSelectClaim,
  showInlineBadges,
  isVerifyingStep2,
}: HighlightedOutputProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const segments = buildSegments(answerText, extractedClaims, verifiedClaims);

  return (
    <div className="relative rounded-xl border border-slate-200 bg-white p-5 leading-8 text-[15.5px] text-slate-800 shadow-xs">
      {segments.map((seg) => {
        if (seg.claim) {
          const claim = seg.claim;
          const isSelected = selectedClaimId === claim.id;
          const isHovered = hoveredId === claim.id;

          const className =
            claim.status === "incorrect"
              ? "claim-incorrect cursor-pointer"
              : claim.status === "verified"
              ? "claim-verified cursor-pointer"
              : "claim-unverified cursor-pointer";

          return (
            <span
              key={seg.key}
              className="relative inline"
              onMouseEnter={() => setHoveredId(claim.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === claim.id ? null : prev))}
            >
              <button
                type="button"
                data-selected={isSelected ? "true" : "false"}
                data-claim-status={claim.status}
                onClick={() => onSelectClaim(claim.id)}
                className={`${className} inline text-left font-normal focus:outline-none`}
              >
                <span>{seg.text}</span>
                {showInlineBadges && (
                  <span
                    className={`ml-1.5 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide align-middle no-underline ${
                      claim.status === "verified"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : claim.status === "incorrect"
                        ? "bg-red-100 text-red-800 border border-red-200"
                        : "bg-amber-100 text-amber-800 border border-amber-200"
                    }`}
                    style={{ textDecoration: "none" }}
                  >
                    {claim.status === "verified" && (
                      <>
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        OK
                      </>
                    )}
                    {claim.status === "incorrect" && (
                      <>
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Flagged
                      </>
                    )}
                    {claim.status === "unverified" && (
                      <>
                        <HelpCircle className="h-2.5 w-2.5" />
                        Unverified
                      </>
                    )}
                  </span>
                )}
              </button>

              {/* Quick Hover Tooltip Preview */}
              {isHovered && (
                <span
                  role="tooltip"
                  className="pointer-events-none absolute left-0 top-full z-30 mt-2 block w-80 max-w-[90vw] rounded-lg border border-slate-200 bg-slate-900 p-3 text-xs leading-relaxed text-slate-100 shadow-xl"
                >
                  <span className="mb-1 flex items-center justify-between gap-2 font-semibold">
                    <span
                      className={
                        claim.status === "incorrect"
                          ? "text-red-300"
                          : claim.status === "verified"
                          ? "text-emerald-300"
                          : "text-amber-300"
                      }
                    >
                      {claim.status === "incorrect"
                        ? "Contradicted by Live Web Search"
                        : claim.status === "verified"
                        ? "Verified / OK"
                        : "Unverified / Ambiguous"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Click to inspect
                    </span>
                  </span>
                  <span className="block text-slate-200">{claim.reason}</span>
                  {claim.correction && (
                    <span className="mt-1.5 block rounded bg-emerald-950/70 px-2 py-1 text-emerald-200 border border-emerald-800/60">
                      Correction: {claim.correction}
                    </span>
                  )}
                </span>
              )}
            </span>
          );
        }

        if (seg.pendingClaim) {
          return (
            <span
              key={seg.key}
              className={`rounded px-1 py-0.5 transition-colors ${
                isVerifyingStep2
                  ? "bg-indigo-50 border-b border-dashed border-indigo-300 text-slate-800"
                  : "bg-slate-100 text-slate-800"
              }`}
            >
              {seg.text}
            </span>
          );
        }

        return <span key={seg.key}>{seg.text}</span>;
      })}
    </div>
  );
}

