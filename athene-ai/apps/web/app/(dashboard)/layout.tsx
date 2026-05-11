"use client";
import { useUser } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import Link from "next/link";

const NAV_ITEMS = [
  { label: "Chat", href: "/chat", icon: "💬" },
  { label: "Insights", href: "/insights", icon: "📊" },
  { label: "Briefing", href: "/briefing", icon: "☀️" },
  { label: "Users", href: "/admin/users", icon: "👥" },
  { label: "Integrations", href: "/admin/integrations", icon: "🔗" },
  { label: "API Keys", href: "/admin/keys", icon: "🔑" },
  { label: "BI Grants", href: "/admin/grants", icon: "🏛️" },
  { label: "Audit Log", href: "/admin/audit", icon: "📋" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoaded } = useUser();
  if (!isLoaded) return <div className="p-8 text-gray-500">Loading...</div>;
  if (!user) redirect("/sign-in");

  return (
    <div className="flex h-screen bg-gray-50">
      <aside className="w-56 bg-white border-r flex flex-col">
        <div className="px-4 py-5 border-b">
          <h2 className="font-bold text-gray-900">Athene AI</h2>
          <p className="text-xs text-gray-500 mt-0.5">Enterprise</p>
        </div>
        <nav className="flex-1 p-3 space-y-0.5">
          {NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 transition">
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="p-3 border-t">
          <div className="text-xs text-gray-500">{user.primaryEmailAddress?.emailAddress}</div>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
