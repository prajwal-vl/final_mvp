import Anthropic from "@anthropic-ai/sdk";
import type { AtheneStateType } from "../state";

function extractTextFromContent(
  content: Anthropic.MessageContentBlock[]
): string {
  return content
    .filter((block) => block.type === "text")
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("\n");
}

const SYNTHESIS_SYSTEM = `You are the Athene AI synthesis agent. Your job is to produce a clear, cited answer from the retrieved context.

Rules:
- Use citations from the sources provided (format: [Title])
- If the retrieved context is empty or unhelpful, say you couldn't find relevant information
- NEVER make up facts. Only use what is in the retrieved context.
- Keep the answer concise and well-structured
- For cross-dept queries, note which departments were accessed`;

export async function synthesisAgent(state: AtheneStateType): Promise<Partial<AtheneStateType>> {
  const msgs = state.messages;
  const lastUserMsg = msgs[msgs.length - 1];

  // Strip non-text content blocks (images, tool_use, etc.) — haiku/sonnet don't support them
  let userText = "";
  if (lastUserMsg && Array.isArray((lastUserMsg.content as unknown[]))) {
    userText = extractTextFromContent(lastUserMsg.content as unknown as Anthropic.MessageContentBlock[]);
  } else {
    userText = (lastUserMsg?.content as string) || "";
  }

  if (!userText.trim()) {
    return {
      final_answer: "I can only process text messages at the moment. Please type your question instead of uploading an image.",
      run_status: "complete",
      active_agent: "synthesis_agent",
    };
  }

  // Only use text content for synthesis
  const ctxLines: string[] = [];
  for (const r of state.retrieved_context) {
    ctxLines.push(`[${r.title}] ${r.content || "(no description)"}`);
  }
  const ctxText = ctxLines.join("\n\n");
  const citationNote = state.is_cross_dept_query
    ? "\nNote: This answer used data from departments outside your own. Access has been logged."
    : "";

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "" });

  const response = await client.messages.create({
    model: state.complexity === "complex" ? "claude-opus-4-6" : "claude-sonnet-4-6",
    max_tokens: 1024,
    system: SYNTHESIS_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Query: ${userText}\n\nRetrieved context:\n${ctxText || "(no relevant documents found)"}${citationNote}`,
      },
    ],
  });

  const answer =
    response.content[0].type === "text" ? response.content[0].text : "No answer generated.";

  return {
    final_answer: answer,
    run_status: "complete",
    active_agent: "synthesis_agent",
  };
}
