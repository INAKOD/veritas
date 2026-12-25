import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyClaimAgainstSources } from "@/core/ml";

const claimSchema = z.object({
  claim: z.string().min(5, "Claim must be at least 5 characters.").max(5000),
  sources: z.array(z.string().min(1).max(10_000)).min(1).max(20),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = claimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = verifyClaimAgainstSources(
      parsed.data.claim,
      parsed.data.sources
    );
    return NextResponse.json({ status: "verified", ...result }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "CLAIM_VERIFICATION_FAILED", message },
      { status: 400 }
    );
  }
}
