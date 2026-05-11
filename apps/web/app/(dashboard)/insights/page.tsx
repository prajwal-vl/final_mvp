"use client";
import { useUser } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import Link from "next/link";

export default function InsightsPage() {
  const { user, isLoaded } = useUser();
  if (!isLoaded) return <div className="p-8">Loading...</div>;
  if (!user) redirect("/");
  return (
    <div className="p-8 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Cross-Department Insights</h1>
      <p className="text-gray-600 mb-8">Analyze data across multiple departments with BI access grants.</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: "Q4 Planning", dept: "Engineering" },
          { label: "Brand Guidelines", dept: "Marketing" },
          { label: "Security Policy", dept: "IT" },
        ].map((item) => (
          <div key={item.label} className="bg-white rounded-xl border p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900">{item.label}</h3>
            <p className="text-sm text-gray-500 mt-1">Department: {item.dept}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
