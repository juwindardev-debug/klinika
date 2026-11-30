import { processDueReminders } from "@/lib/services/reminders";

/**
 * Cron endpoint — processes due H-1 reminder jobs.
 * Secured with a bearer secret (CRON_SECRET). Cloudflare Cron Triggers (or any
 * scheduler) calls this on a schedule (e.g. hourly).
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || auth !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await processDueReminders();
    return Response.json({ ok: true, ...result });
  } catch {
    return Response.json({ error: "server_error" }, { status: 500 });
  }
}

// Some schedulers use GET; allow both with the same auth.
export async function GET(req: Request) {
  return POST(req);
}
