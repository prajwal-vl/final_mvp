"use client";
import { useUser } from "@clerk/nextjs";
import { redirect } from "next/navigation";

export default function AdminKeysPage() {
  const { user, isLoaded } = useUser();
  if (!isLoaded) return <div className="p-8">Loading...</div>;
  if (!user) redirect("/");
  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">BYOK API Keys</h1>
      <p className="text-gray-600 mb-6 text-sm">Configure your own LLM API keys. Keys are encrypted with AES and only the last 4 characters are stored.</p>
      <div className="bg-white rounded-xl border shadow-sm p-6 text-center text-gray-400">No API keys configured</div>
    </div>
  );
}
