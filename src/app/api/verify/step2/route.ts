import { NextResponse } from "next/server";
import { runStep2Verification } from "@/lib/verifier";
import type { ExtractedClaim } from "@/types/verification";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      claims?: ExtractedClaim[];
    };

    if (!Array.isArray(body.claims) || body.claims.length === 0) {
      return NextResponse.json(
        { error: "No claims provided for Step 2 verification." },
        { status: 400 }
      );
    }

    const sanitizedClaims = body.claims.slice(0, 25);
    const result = await runStep2Verification(sanitizedClaims);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Step 2 verification failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

