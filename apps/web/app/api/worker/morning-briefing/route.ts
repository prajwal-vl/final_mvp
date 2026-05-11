import { NextRequest, NextResponse } from "next/server";
import { verifyQStashSignature } from "@/lib/qstash/verify";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import Anthropic from "@anthropic-ai/sdk";
import { getNangoToken } from "@/lib/nango/client";

export async function POST(req: NextRequest) {
  const sig = req.headers.get("upstash-signature") || "";
  const body = await req.text();
  try {
    verifyQStashSignature({ headers: { "x-qstash-signature": sig }, body });
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const { user_id, org_id, email, connection_id, provider } = JSON.parse(body);
    if (!user_id || !org_id) {
      return NextResponse.json({ error: "user_id and org_id required" }, { status: 400 });
    }

    const supabase = createSupabaseServerClient();
    const { data: automations } = await supabase
      .from("user_automations")
      .select("id, automation_type, config")
      .eq("user_id", user_id)
      .eq("org_id", org_id)
      .eq("automation_type", "morning_briefing")
      .eq("is_active", true)
      .limit(1);

    let briefingText = "";

    const token = connection_id ? await getNangoToken(provider || "google", connection_id) : null;

    if (token) {
      const emailResp = await fetch(
        provider === "google"
          ? "https://gmail.googleapis.com/gmail/v1/me/messages?unread=true&maxResults=20"
          : "https://graph.microsoft.com/v1.0/me/messages?$filter=isRead eq false&$top=20",
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const calResp = await fetch(
        provider === "google"
          ? `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${new Date().toISOString()}&maxResults=10`
          : `https://graph.microsoft.com/v1.0/me/calendarview?startDateTime=${new Date().toISOString()}&endDateTime=${new Date(Date.now() + 86400000).toISOString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const emailData = emailResp.ok ? await emailResp.json() : {};
      const calData = calResp.ok ? await calResp.json() : {};

      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "" });
      const summary = await client.messages.create({
        model: "claude-haiku-4-5",
        max_tokens: 256,
        messages: [
          {
            role: "user",
            content: `Summarize these emails and calendar events into a morning briefing. Focus on what's urgent, important meetings, and action items.\n\nEmails: ${JSON.stringify(emailData.value || emailData.messages || [])}\n\nCalendar: ${JSON.stringify(calData.value || calData.items || [])}`,
          },
        ],
      });

      briefingText =
        summary.content[0].type === "text" ? summary.content[0].text : "Briefing generated.";
    } else {
      briefingText = "Configure your email integration to receive a personalized morning briefing.";
    }

    await supabase.from("conversations").insert({
      thread_id: `briefing_${user_id}_${Date.now()}`,
      org_id,
      user_id,
      prompt: "Morning Briefing",
      final_answer: briefingText,
      run_status: "complete",
      completed_at: new Date().toISOString(),
    });

    if (automations?.[0]) {
      await supabase
        .from("user_automations")
        .update({ last_run_at: new Date().toISOString() })
        .eq("id", automations[0].id);
    }

    return NextResponse.json({ status: "complete", briefing: briefingText });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Briefing failed" }, { status: 500 });
  }
}
