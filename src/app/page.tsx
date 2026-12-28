import { Suspense } from "react";
import { connection } from "next/server";
import { getOverviewStats, listEntries } from "@/lib/standards";
import { RulecraftDashboard } from "@/components/RulecraftDashboard";

async function DashboardLoader() {
  await connection();
  const [entries, stats] = await Promise.all([listEntries(), getOverviewStats()]);
  return <RulecraftDashboard initialEntries={entries} initialStats={stats} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0b0e14] text-sm text-slate-400">
          Loading Rulecraft workspace...
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
