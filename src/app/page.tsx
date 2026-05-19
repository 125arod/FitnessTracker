import Link from "next/link";
import { ArrowUpRight, Flame, Goal, Plus, Timer, Trophy } from "lucide-react";
import { ensureDefaultActivityTypes } from "@/lib/actions";
import { activityCategories } from "@/lib/categories";
import { compactNumber, formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";

const weeklyGoal = 4;

export default async function DashboardPage() {
  await ensureDefaultActivityTypes();

  const since = new Date();
  since.setDate(since.getDate() - 6);
  since.setHours(0, 0, 0, 0);

  const [recent, weekly, typeCount, templateCount, streakActivities] = await Promise.all([
    prisma.activity.findMany({
      orderBy: { occurredAt: "desc" },
      take: 5,
      include: { activityType: true },
    }),
    prisma.activity.findMany({
      where: { occurredAt: { gte: since } },
      include: { activityType: true },
      orderBy: { occurredAt: "asc" },
    }),
    prisma.activityType.count({ where: { isActive: true } }),
    prisma.workoutTemplate.count(),
    prisma.activity.findMany({
      orderBy: { occurredAt: "desc" },
      take: 90,
      select: { occurredAt: true },
    }),
  ]);

  const minutes = weekly.reduce((sum, item) => sum + (item.durationMinutes ?? 0), 0);
  const calories = weekly.reduce((sum, item) => sum + (item.calories ?? 0), 0);
  const totalWeight = weekly.reduce((sum, item) => sum + (item.totalWeight ?? 0), 0);
  const activeDays = new Set(weekly.map((activity) => dateKey(activity.occurredAt))).size;
  const progress = Math.min(100, Math.round((activeDays / weeklyGoal) * 100));
  const streak = calculateStreak(streakActivities.map((activity) => activity.occurredAt));
  const weekDays = buildWeekDays(since, weekly);

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-lg border border-zinc-900 bg-[#fffaf0]">
        <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#c2410c]">{formatDate(new Date())}</p>
            <h1 className="mt-1 text-3xl font-black tracking-normal text-zinc-950">Dashboard</h1>
            <p className="mt-2 max-w-xl text-sm text-zinc-600">
              This week: {weekly.length} activities, {compactNumber(minutes, " min")}, {compactNumber(totalWeight, " lb")} lifted.
            </p>
          </div>
          <Link href="/log" className="primary-button">
            <Plus className="h-4 w-4" />
            Quick Log Activity
          </Link>
        </div>
        <div className="grid grid-cols-3 border-t border-zinc-900 bg-zinc-950 text-white">
          <HeroStat label="Active types" value={typeCount.toString()} />
          <HeroStat label="Templates" value={templateCount.toString()} />
          <HeroStat label="Calories" value={calories.toString()} />
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-3">
        <ProgressCard activeDays={activeDays} progress={progress} />
        <StreakCard streak={streak} />
        <WeeklySummaryCard weekDays={weekDays} minutes={minutes} totalWeight={totalWeight} />
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">Recent activity</h2>
            <Link href="/history" className="inline-flex items-center gap-1 text-sm font-bold text-zinc-700">
              View all <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="divide-y divide-zinc-100">
            {recent.map((activity) => (
              <div key={activity.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-zinc-950">{activity.name || activity.activityType.name}</p>
                    <p className="text-sm text-zinc-500">
                      {activity.activityType.name} - {activity.activityType.category}
                    </p>
                  </div>
                  {activity.durationMinutes !== null ? (
                    <p className="rounded-md bg-[#e0f2fe] px-2 py-1 text-sm font-bold text-zinc-950">
                      {compactNumber(activity.durationMinutes, " min")}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
            {recent.length === 0 ? <p className="py-6 text-sm text-zinc-500">No activities logged yet.</p> : null}
          </div>
        </div>

        <aside className="rounded-lg border border-zinc-200 bg-white p-4">
          <h2 className="text-lg font-bold">Category mix</h2>
          <dl className="mt-3 space-y-3 text-sm">
            {activityCategories.map((category) => {
              const count = weekly.filter((activity) => activity.activityType.category === category).length;
              return (
                <div key={category}>
                  <div className="flex justify-between gap-3">
                    <dt className="font-medium text-zinc-600">{category}</dt>
                    <dd className="font-bold">{count}</dd>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-zinc-100">
                    <div
                      className="h-2 rounded-full bg-[#14b8a6]"
                      style={{ width: `${weekly.length ? Math.max(8, (count / weekly.length) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </dl>
        </aside>
      </section>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-r border-white/15 px-3 py-3 last:border-r-0">
      <p className="text-lg font-black">{value}</p>
      <p className="text-xs text-zinc-300">{label}</p>
    </div>
  );
}

function ProgressCard({ activeDays, progress }: { activeDays: number; progress: number }) {
  return (
    <article className="rounded-lg border border-zinc-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-zinc-500">Progress</p>
          <h2 className="mt-1 text-2xl font-black">{activeDays}/{weeklyGoal} days</h2>
        </div>
        <span className="rounded-md bg-[#fde68a] p-2 text-zinc-950">
          <Goal className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-4 h-3 rounded-full bg-zinc-100">
        <div className="h-3 rounded-full bg-[#f97316]" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-3 text-sm text-zinc-600">{progress}% of this week&apos;s activity goal.</p>
    </article>
  );
}

function StreakCard({ streak }: { streak: number }) {
  return (
    <article className="rounded-lg border border-zinc-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-zinc-500">Streak</p>
          <h2 className="mt-1 text-2xl font-black">{streak} days</h2>
        </div>
        <span className="rounded-md bg-[#fecdd3] p-2 text-zinc-950">
          <Flame className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-4 text-sm text-zinc-600">
        {streak > 0 ? "Keep the chain alive with one more log." : "Log today to start a streak."}
      </p>
    </article>
  );
}

function WeeklySummaryCard({
  weekDays,
  minutes,
  totalWeight,
}: {
  weekDays: { label: string; active: boolean }[];
  minutes: number;
  totalWeight: number;
}) {
  return (
    <article className="rounded-lg border border-zinc-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-zinc-500">Weekly summary</p>
          <h2 className="mt-1 text-2xl font-black">{compactNumber(minutes, " min")}</h2>
        </div>
        <span className="rounded-md bg-[#bae6fd] p-2 text-zinc-950">
          <Timer className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1">
        {weekDays.map((day) => (
          <div key={day.label} className="text-center">
            <div className={`mx-auto h-8 rounded-md border ${day.active ? "border-zinc-950 bg-[#14b8a6]" : "border-zinc-200 bg-zinc-50"}`} />
            <p className="mt-1 text-[11px] font-bold text-zinc-500">{day.label}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm text-zinc-600">
        <Trophy className="h-4 w-4 text-[#f97316]" />
        {compactNumber(totalWeight, " lb")} lifted this week.
      </p>
    </article>
  );
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function buildWeekDays(start: Date, activities: { occurredAt: Date }[]) {
  const active = new Set(activities.map((activity) => dateKey(activity.occurredAt)));

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return {
      label: new Intl.DateTimeFormat("en-US", { weekday: "narrow" }).format(date),
      active: active.has(dateKey(date)),
    };
  });
}

function calculateStreak(dates: Date[]) {
  const active = new Set(dates.map(dateKey));
  const cursor = new Date();
  let streak = 0;

  if (!active.has(dateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (active.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}
