import { NextResponse } from "next/server";
import { runAdversarialBenchmark } from "@/core/ml";

export async function POST() {
  const report = runAdversarialBenchmark();
  return NextResponse.json(
    {
      status: "completed",
      report,
    },
    { status: 200 }
  );
}

export async function GET() {
  const report = runAdversarialBenchmark();
  return NextResponse.json(
    {
      status: "completed",
      report,
    },
    { status: 200 }
  );
}
