"use client";
import { useUser } from "@clerk/nextjs";
import { redirect } from "next/navigation";

export default function AdminIntegrationsPage() {
  const { user, isLoaded } = useUser();
  if (!isLoaded) return <div className="p-8">Loading...</div>;
  if (!user) redirect("/");
  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Data Source Integrations</h1>
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-6">
        <p className="text-blue-900 font-medium mb-2">Connect Nango</p>
        <p className="text-sm text-blue-700">Configure OAuth connections to SharePoint, Google Drive, Jira, and more via Nango.</p>
        <button className="mt-4 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">Open Nango Connect</button>
      </div>
      <div className="bg-white rounded-xl border shadow-sm p-6 text-center text-gray-400">No integrations configured yet</div>
    </div>
  );
}
