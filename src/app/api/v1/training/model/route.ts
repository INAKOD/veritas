import { NextResponse } from "next/server";
import { getActiveTrainedModel } from "@/core/ml";

export async function GET() {
  const model = getActiveTrainedModel();
  return NextResponse.json(
    {
      status: "ready",
      trained: true,
      owner: "INAKOD",
      model,
    },
    { status: 200 }
  );
}
