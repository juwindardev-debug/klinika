import { NextResponse } from "next/server";

/**
 * TEMPORARY diagnostic: reports which database REGION the runtime env points to.
 * Returns only the DB host (no credentials) so we can verify the DATABASE_URL
 * env change took effect after redeploy. Safe to remove after diagnosis.
 */
export async function GET() {
  const url = process.env.DATABASE_URL ?? "";
  let host = "";
  try {
    host = new URL(url).host;
  } catch {
    host = "(unparseable)";
  }
  const region = host.includes("us-east-2")
    ? "US-EAST-2 (Ohio) ✅"
    : host.includes("ap-southeast-1")
      ? "AP-SOUTHEAST-1 (Singapore) ❌ still old"
      : "unknown";
  return NextResponse.json({ db_host: host, region });
}
