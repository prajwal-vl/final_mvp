import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ModelProvider = "anthropic" | "openai" | "gemini" | "azure_openai" | "custom";

export interface LLMConfig {
  provider: ModelProvider;
  model: string;
  apiKey?: string;
  baseURL?: string;
}

export async function resolveModelClient(
  orgId: string,
  complexity: "simple" | "medium" | "complex"
): Promise<LLMConfig> {
  const supabase = createSupabaseServerClient();
  const { data: keyRow } = await supabase
    .from("org_api_keys")
    .select("provider, encrypted_key, custom_endpoint")
    .eq("org_id", orgId)
    .eq("is_active", true)
    .maybeSingle();
  if (keyRow) {
    const { data: decrypted } = await supabase.rpc("decrypt_key", {
      p_encrypted: keyRow.encrypted_key,
      p_secret: process.env.ENCRYPTION_SECRET!,
    });
    return {
      provider: keyRow.provider as ModelProvider,
      model: resolveModelForComplexity(keyRow.provider as ModelProvider, complexity),
      apiKey: decrypted,
      baseURL: keyRow.custom_endpoint || undefined,
    };
  }
  if (process.env.ANTHROPIC_API_KEY) {
    return {
      provider: "anthropic",
      model: resolveModelForComplexity("anthropic", complexity),
      apiKey: process.env.ANTHROPIC_API_KEY,
    };
  }
  return {
    provider: "openai",
    model: resolveModelForComplexity("openai", complexity),
    apiKey: process.env.OPENAI_API_KEY,
  };
}

function resolveModelForComplexity(
  provider: ModelProvider,
  complexity: "simple" | "medium" | "complex"
): string {
  if (provider === "anthropic") {
    if (complexity === "simple") return "claude-haiku-4-5";
    if (complexity === "medium") return "claude-sonnet-4-6";
    return "claude-opus-4-6";
  }
  if (provider === "openai") {
    if (complexity === "simple") return "gpt-4o-mini";
    if (complexity === "medium") return "gpt-4o";
    return "gpt-4o";
  }
  if (provider === "gemini") {
    if (complexity === "simple") return "gemini-2.0-flash";
    if (complexity === "medium") return "gemini-2.5-pro";
    return "gemini-2.5-pro";
  }
  return "gpt-4o";
}

export function createClient(config: LLMConfig) {
  if (config.provider === "anthropic") {
    return new Anthropic({ apiKey: config.apiKey });
  }
  return new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
  });
}
