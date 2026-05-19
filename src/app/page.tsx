import Link from "next/link";
import { ensureDefaultActivityTypes } from "@/lib/actions";
import { activityCategories } from "@/lib/categories";
import { compactNumber, formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  await ensureDefaultActivityTypes();

  const since = new Date();
  since.setDate(since.getDate() - 6);
  since.setHours(0, 0, 0, 0);

  const [recent, weekly, typeCount, templateCount] = await Promise.all([
    prisma.activity.findMany({
      orderBy: { occurredAt: "desc" },
      take: 5,
      include: { activityType: true },
    }),
    prisma.activity.findMany({
      where: { occurredAt: { gte: since } },
      include: { activityType: true },
    }),
    prisma.activityType.count({ where: { isActive: true } }),
    prisma.workoutTemplate.count(),
  ]);

  const minutes = weekly.reduce((sum, item) => sum + (item.durationMinutes ?? 0), 0);
  const calories = weekly.reduce((sum, item) => sum + (item.calories ?? 0), 0);
  const totalWeight = weekly.reduce((sum, item) => sum + (item.totalWeight ?? 0), 0);

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{formatDate(new Date())}</p>
          <h1 className="text-3xl font-bold text-zinc-950">Fitness Tracker</h1>
        </div>
        <Link href="/log" className="secondary-button">
          Log activity
        </Link>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Metric label="Activities this week" value={weekly.length.toString()} />
        <Metric label="Minutes" value={minutes.toString()} />
        <Metric label="Calories" value={calories.toString()} />
        <Metric label="Weight lifted" value={compactNumber(totalWeight, " lb")} />
        <Metric label="Templates" value={templateCount.toString()} />
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recent activity</h2>
            <Link href="/history" className="text-sm font-semibold text-zinc-600">
              View all
            </Link>
          </div>
          <div className="divide-y divide-zinc-100">
            {recent.map((activity) => (
              <div key={activity.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{activity.name || activity.activityType.name}</p>
                    <p className="text-sm text-zinc-500">
                      {activity.activityType.name} · {activity.activityType.category}
                    </p>
                  </div>
                  <p className="text-sm text-zinc-500">{compactNumber(activity.durationMinutes, " min")}</p>
                </div>
              </div>
            ))}
            {recent.length === 0 ? <p className="py-6 text-sm text-zinc-500">No activities logged yet.</p> : null}
          </div>
        </div>

        <aside className="rounded-lg border border-zinc-200 bg-white p-4">
          <h2 className="text-lg font-semibold">Setup</h2>
          <dl className="mt-3 space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">Active types</dt>
              <dd className="font-semibold">{typeCount}</dd>
            </div>
            {activityCategories.map((category) => (
              <div key={category} className="flex justify-between gap-3">
                <dt className="text-zinc-500">{category}</dt>
                <dd className="font-semibold">
                  {weekly.filter((activity) => activity.activityType.category === category).length}
                </dd>
              </div>
            ))}
          </dl>
        </aside>
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4">
      <p className="text-sm font-medium text-zinc-500">{label}</p>
      <p className="mt-2 text-3xl font-bold text-zinc-950">{value}</p>
    </div>
  );
}
