import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { vectorSearch } from "@/lib/supabase/vector";
import { generateEmbedding } from "@/lib/supabase/vector";
import type { UserAccess } from "@/lib/auth/rbac";

export function createVectorSearchTool(userAccess: UserAccess) {
  return new DynamicStructuredTool({
    name: "vector_search",
    description:
      "Semantic document search across the org's knowledge base. Returns cited sources with URLs and titles. Use for finding documents, policies, specifications, and any structured knowledge.",
    schema: z.object({
      query: z.string().describe("The search query"),
      topK: z.number().default(10).describe("Number of results to return"),
    }),
    async func(input: { query: string; topK?: number }) {
      const embedding = await generateEmbedding(input.query);
      const results = await vectorSearch(embedding, userAccess, input.topK ?? 10);
      return JSON.stringify(results, null, 2);
    },
  });
}
