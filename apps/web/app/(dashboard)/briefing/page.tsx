"use client";
import { useUser } from "@clerk/nextjs";
import { redirect } from "next/navigation";

export default function BriefingPage() {
  const { user, isLoaded } = useUser();
  if (!isLoaded) return <div className="p-8">Loading...</div>;
  if (!user) redirect("/");
  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Morning Briefing</h1>
      <p className="text-gray-500 text-sm mb-8">Your personalized daily summary</p>
      <div className="bg-white rounded-xl border p-8 shadow-sm text-center text-gray-400">
        <div className="text-4xl mb-4">☀️</div>
        <p className="text-lg">Configure your email + calendar integration</p>
        <p className="text-sm mt-2">to receive a personalized morning briefing</p>
      </div>
    </div>
  );
}
