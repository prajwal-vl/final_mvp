import { NextRequest, NextResponse } from "next/server";
import { verifyQStashSignature } from "@/lib/qstash/verify";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchSharePointFiles } from "@/lib/integrations/microsoft/sharepoint-fetcher";
import { fetchDriveFiles } from "@/lib/integrations/google/drive-fetcher";
import { qstash } from "@/lib/qstash/client";
import { createRedisClient } from "@/lib/redis/client";

const MAX_CONCURRENT = 3;
const CONCURRENCY_TTL = 900;

export async function POST(req: NextRequest) {
  const sig = req.headers.get("upstash-signature") || "";
  const body = await req.text();
  try {
    verifyQStashSignature({ headers: { "x-qstash-signature": sig }, body });
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(body);
    const { org_id, connection_id, source_type, site_id, dept_id, visibility_default, thread_id, tool_call_id } = payload;

    const redis = createRedisClient();
    const concurrencyKey = `nango_concurrency:${org_id}:${source_type}`;
    const current = await redis.incr(concurrencyKey);
    if (current === 1) {
      await redis.expire(concurrencyKey, CONCURRENCY_TTL);
    }

    if (current > MAX_CONCURRENT) {
      await redis.decr(concurrencyKey);
      const supabase = createSupabaseServerClient();
      await supabase.from("pending_background_jobs").insert({
        thread_id,
        tool_call_id,
        org_id,
        tool_name: "data_index",
        tool_args: payload,
        status: "waiting",
      });
      return NextResponse.json({ status: "queued", reason: "concurrency_limit" });
    }

    let result: { fetched: number };
    if (source_type === "sharepoint") {
      result = await fetchSharePointFiles(site_id, connection_id, org_id, dept_id, visibility_default);
    } else if (source_type === "gdrive") {
      result = await fetchDriveFiles(connection_id, org_id, dept_id, visibility_default);
    } else {
      result = { fetched: 0 };
    }

    await redis.decr(concurrencyKey);

    await qstash.publishJSON({
      url: `${process.env.NEXT_PUBLIC_APP_URL}/api/agent/resume`,
      body: { thread_id, result: result, org_id, user_id: payload.user_id },
    });

    return NextResponse.json({ status: "complete", result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Index failed" }, { status: 500 });
  }
}
