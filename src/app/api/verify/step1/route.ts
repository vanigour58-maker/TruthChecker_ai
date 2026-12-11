import { NextResponse } from "next/server";
import { runStep1Generation } from "@/lib/llm";
import type { InputMode } from "@/types/verification";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      input?: string;
      mode?: InputMode;
    };

    const input = typeof body.input === "string" ? body.input.trim() : "";
    const mode: InputMode = body.mode === "answer" ? "answer" : "question";

    if (!input) {
      return NextResponse.json(
        { error: "Please enter a question, topic, or AI answer to verify." },
        { status: 400 }
      );
    }

    if (input.length > 8000) {
      return NextResponse.json(
        { error: "Input exceeds 8,000 characters. Please shorten the text." },
        { status: 400 }
      );
    }

    const result = await runStep1Generation(input, mode);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Step 1 failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

