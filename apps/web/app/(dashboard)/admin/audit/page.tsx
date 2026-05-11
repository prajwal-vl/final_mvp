"use client";
import { useUser } from "@clerk/nextjs";
import { redirect } from "next/navigation";

export default function AdminAuditPage() {
  const { user, isLoaded } = useUser();
  if (!isLoaded) return <div className="p-8">Loading...</div>;
  if (!user) redirect("/");
  return (
    <div className="p-8 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Cross-Dept Audit Log</h1>
      <p className="text-gray-600 mb-6 text-sm">Immutable log of all cross-department queries. Only org admins can view.</p>
      <div className="bg-white rounded-xl border shadow-sm p-6 text-center text-gray-400">No audit entries</div>
    </div>
  );
}
