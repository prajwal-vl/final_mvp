import { createClerkClient } from "@clerk/backend";
import { NextRequest } from "next/server";

export async function verifyClerkJWT(authHeader: string | null) {
  if (!authHeader?.startsWith("Bearer ")) {
    throw new Error("Missing or invalid Authorization header");
  }
  const token = authHeader.slice(7);
  const clerkClient = createClerkClient({
    secretKey: process.env.CLERK_SECRET_KEY,
  });
  const payload = await clerkClient.verifyToken(token);
  const orgMemberships = payload.publicMetadata?.orgMemberships as Array<{
    orgId: string;
    role: string;
    slug: string;
  }> | undefined;
  const primaryOrg = orgMemberships?.[0];
  if (!primaryOrg) {
    throw new Error("No org membership found in token");
  }
  return {
    userId: payload.sub,
    orgId: primaryOrg.orgId,
    orgRole: mapRole(primaryOrg.role),
    orgSlug: primaryOrg.slug,
    email: payload.email || "",
    exp: payload.exp || 0,
  };
}

function mapRole(clerkRole: string): "admin" | "member" | "bi_analyst" {
  if (clerkRole === "org:admin") return "admin";
  if (clerkRole === "org:bi_analyst") return "bi_analyst";
  return "member";
}
