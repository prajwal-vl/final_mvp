import { z } from "zod";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { getNangoToken } from "@/lib/nango/client";
import { fetchSharePointFiles } from "@/lib/integrations/microsoft/sharepoint-fetcher";

export function createDataIndexTool(params: {
  orgId: string;
  connectionId: string;
  siteId: string;
  deptId: string;
  visibilityDefault: string;
}) {
  return new DynamicStructuredTool({
    name: "data_index",
    description:
      "Triggers background indexing of documents from SharePoint. This spawns an async job. The system will notify when complete. Admin-only action.",
    schema: z.object({
      action: z.literal("index_now"),
    }),
    async func() {
      const result = await fetchSharePointFiles(
        params.siteId,
        params.connectionId,
        params.orgId,
        params.deptId,
        params.visibilityDefault
      );
      return `Indexed ${result.fetched} files from SharePoint.`;
    },
  });
}

export function createLiveDocFetchTool(connectionId: string, provider: string) {
  return new DynamicStructuredTool({
    name: "live_doc_fetch",
    description: "Live-fetch a document's content from Google Drive or SharePoint for reading. Used to get full content for a specific file.",
    schema: z.object({
      source_id: z.string().describe("The document ID to fetch"),
      source_type: z.enum(["gdrive", "sharepoint"]).describe("The source type"),
    }),
    async func(input: { source_id: string; source_type: string }) {
      const accessToken = await getNangoToken(provider, connectionId);
      const baseURL =
        provider === "google"
          ? "https://www.googleapis.com/drive/v3/files"
          : "https://graph.microsoft.com/v1.0/sites";
      const resp = await fetch(
        `${baseURL}/${input.source_id}${provider === "google" ? "/export?mimeType=text/plain" : "/content"}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!resp.ok) return "Could not fetch document content.";
      return await resp.text();
    },
  });
}

export function createCalendarReadTool(connectionId: string, provider: string) {
  return new DynamicStructuredTool({
    name: "calendar_read",
    description: "Read calendar events for today or a date range.",
    schema: z.object({
      start: z.string().describe("Start date (ISO 8601)"),
      end: z.string().describe("End date (ISO 8601)"),
    }),
    async func(input: { start: string; end: string }) {
      const accessToken = await getNangoToken(provider, connectionId);
      const baseURL =
        provider === "google"
          ? "https://www.googleapis.com/calendar/v3"
          : "https://graph.microsoft.com/v1.0";
      const resp = await fetch(
        `${baseURL}/me/calendarview?start=${input.start}&end=${input.end}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!resp.ok) return "Could not read calendar.";
      const data = await resp.json();
      return JSON.stringify(data.value || data.items || [], null, 2);
    },
  });
}

export function createCalendarCreateTool(connectionId: string, provider: string) {
  return new DynamicStructuredTool({
    name: "calendar_create",
    description:
      "Create a calendar event. REQUIRES explicit human approval before execution. Do NOT execute without approval.",
    schema: z.object({
      subject: z.string(),
      start: z.string(),
      end: z.string(),
      attendees: z.array(z.string()).optional(),
    }),
    async func(input: { subject: string; start: string; end: string; attendees?: string[] }) {
      return `CALENDAR_CREATE:${JSON.stringify(input)}`;
    },
  });
}

export function createEmailReadTool(connectionId: string, provider: string) {
  return new DynamicStructuredTool({
    name: "email_read",
    description: "Read recent emails (unread by default, top 20).",
    schema: z.object({
      top: z.number().default(20).describe("Number of emails to fetch"),
      unread_only: z.boolean().default(true).describe("Fetch only unread emails"),
    }),
    async func(input: { top?: number; unread_only?: boolean }) {
      const accessToken = await getNangoToken(provider, connectionId);
      const baseURL =
        provider === "google"
          ? "https://gmail.googleapis.com/gmail/v1"
          : "https://graph.microsoft.com/v1.0";
      const filter = input.unread_only ? "&unread=true" : "";
      const resp = await fetch(
        `${baseURL}/me/messages?$top=${input.top ?? 20}${filter}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!resp.ok) return "Could not read emails.";
      const data = await resp.json();
      const msgs = data.value || data.messages || [];
      const simplified = msgs.slice(0, 10).map((m: Record<string, unknown>) => ({
        id: m.id,
        subject: (m.subject as string) || "",
        from: (m.from as string) || "",
        snippet: (m.snippet as string) || "",
        receivedAt: (m.receivedDateTime as string) || "",
      }));
      return JSON.stringify(simplified, null, 2);
    },
  });
}

export function createEmailSendTool(connectionId: string, provider: string) {
  return new DynamicStructuredTool({
    name: "email_send",
    description:
      "Send an email. REQUIRES explicit human approval before execution. Do NOT send without user confirmation.",
    schema: z.object({
      to: z.string().describe("Recipient email address"),
      subject: z.string().describe("Email subject"),
      body: z.string().describe("Email body content"),
    }),
    async func(input: { to: string; subject: string; body: string }) {
      return `EMAIL_SEND:${JSON.stringify(input)}`;
    },
  });
}
