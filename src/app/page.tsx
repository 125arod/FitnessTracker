import Link from "next/link";
import { ArrowUpRight, Flame, Goal, Plus, Timer, Trophy, UserCircle } from "lucide-react";
import { ensureDefaultActivityTypes } from "@/lib/actions";
import { activityCategories } from "@/lib/categories";
import { compactNumber, formatDate, formatDuration } from "@/lib/format";
import { prisma } from "@/lib/prisma";

const weeklyGoal = 4;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ finished?: string }>;
}) {
  const { finished } = await searchParams;
  await ensureDefaultActivityTypes();

  const since = new Date();
  since.setDate(since.getDate() - 6);
  since.setHours(0, 0, 0, 0);

  const [recent, openActivities, savedActivities, openWorkouts, savedWorkouts, weekly, typeCount, templateCount, streakActivities] = await Promise.all([
    prisma.activity.findMany({
      where: { status: "COMPLETED" },
      orderBy: { occurredAt: "desc" },
      take: 5,
      include: { activityType: true },
    }),
    prisma.activity.findMany({
      where: { status: "IN_PROGRESS", workoutSession: null },
      orderBy: { updatedAt: "desc" },
      take: 3,
      include: { activityType: true },
    }),
    prisma.activity.findMany({
      where: { OR: [{ status: "PLANNED" }, { status: "NOT_STARTED" }], workoutSession: null },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { activityType: true },
    }),
    prisma.workoutSession.findMany({
      where: {
        completedAt: null,
        status: "IN_PROGRESS",
      },
      orderBy: { updatedAt: "desc" },
      take: 3,
      include: { exercises: { include: { sets: true } } },
    }),
    prisma.workoutSession.findMany({
      where: {
        completedAt: null,
        OR: [{ status: "PLANNED" }, { status: "NOT_STARTED" }],
      },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { exercises: { include: { sets: true } } },
    }),
    prisma.activity.findMany({
      where: { occurredAt: { gte: since }, status: "COMPLETED" },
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
  const totalWeight = weekly.reduce((sum, item) => sum + (item.totalWeight ?? 0), 0);
  const liftingSessions = weekly.filter((activity) => activity.activityType.category === "LIFTING").length;
  const sportActivities = weekly.filter((activity) => activity.activityType.category === "SPORT");
  const hockeyPoints = sportActivities.reduce(
    (sum, activity) => sum + (activity.sportPoints ?? (activity.sportGoals ?? 0) + (activity.sportAssists ?? 0)),
    0,
  );
  const enduranceDistance = weekly
    .filter((activity) => activity.activityType.category === "ENDURANCE")
    .reduce((sum, activity) => sum + (activity.distance ?? 0), 0);
  const intensityScore = averageIntensity(weekly.map((activity) => activity.intensity).filter(Boolean) as string[]);
  const activeDays = new Set(weekly.map((activity) => dateKey(activity.occurredAt))).size;
  const progress = Math.min(100, Math.round((activeDays / weeklyGoal) * 100));
  const streak = calculateStreak(streakActivities.map((activity) => activity.occurredAt));
  const weekDays = buildWeekDays(since, weekly);
  const weeklyTone = activeDays >= 4 ? "Strong week" : activeDays >= 2 ? "Momentum building" : "Back at it";
  const recentItems = [
    ...openActivities.map((activity) => ({
      kind: "activity" as const,
      id: activity.id,
      date: activity.updatedAt,
      activity,
    })),
    ...openWorkouts.map((workout) => ({
      kind: "workout" as const,
      id: workout.id,
      date: workout.updatedAt,
      workout,
    })),
    ...savedActivities.filter((activity) => activity.createdAt >= since).map((activity) => ({
      kind: "activity" as const,
      id: activity.id,
      date: activity.updatedAt,
      activity,
    })),
    ...savedWorkouts.filter((workout) => workout.createdAt >= since).map((workout) => ({
      kind: "workout" as const,
      id: workout.id,
      date: workout.updatedAt,
      workout,
    })),
    ...recent.map((activity) => ({
      kind: "activity" as const,
      id: activity.id,
      date: activity.occurredAt,
      activity,
    })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 6);

  return (
    <div className="space-y-5">
      <section className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 ${finished === "1" ? "dashboard-flash" : ""}`}>
        <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent-secondary)]">{formatDate(new Date())}</p>
            <h1 className="mt-2 text-3xl font-black tracking-normal text-[var(--primary-text)]">Fitness Tracker</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--secondary-text)]">
              {weeklyTone}. {weekly.length} activities logged this week with {formatDuration(minutes)} active.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
            <Link href="/log" className="primary-button">
              <Plus className="h-4 w-4" />
              Quick Log Activity
            </Link>
            <Link href="/profile" className="secondary-button">
              <UserCircle className="h-4 w-4" />
              Profile
            </Link>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Metric label="Activities this week" value={weekly.length.toString()} helper="Logged this week" />
          <Metric label="Active duration" value={formatDuration(minutes)} helper="Training volume" />
          <Metric label="Lifting sessions" value={liftingSessions.toString()} helper={`${compactNumber(totalWeight, " lb")} lifted`} />
          <Metric label="Hockey points" value={hockeyPoints.toString()} helper="Sport scoreboard total" />
          <Metric label="Run/hike distance" value={compactNumber(enduranceDistance)} helper="Endurance distance" />
          <Metric label="Avg intensity" value={intensityScore} helper="From logged intensity" />
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-3">
        <ProgressCard activeDays={activeDays} progress={progress} />
        <StreakCard streak={streak} />
        <WeeklySummaryCard weekDays={weekDays} minutes={minutes} totalWeight={totalWeight} />
      </section>

      {openWorkouts[0] || openActivities[0] ? (
        <section className="rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-[var(--accent-secondary)]">Current workout</p>
              <h2 className="mt-1 text-xl font-black text-[var(--primary-text)]">{openWorkouts[0]?.name ?? openActivities[0]?.name}</h2>
              <p className="mt-1 text-sm text-[var(--secondary-text)]">In progress. Last saved {formatDate(openWorkouts[0]?.updatedAt ?? openActivities[0].updatedAt)}.</p>
            </div>
            <Link href={openWorkouts[0] ? `/sessions/${openWorkouts[0].id}` : `/activities/${openActivities[0].id}`} className="primary-button">
              Resume
            </Link>
          </div>
        </section>
      ) : null}

      {savedWorkouts.length > 0 || savedActivities.length > 0 ? (
        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-[var(--primary-text)]">Saved for later</h2>
            <Link href="/history" className="text-sm font-bold text-[var(--secondary-text)]">View all</Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {savedWorkouts.map((workout) => (
              <div key={workout.id} className="rounded-lg border border-[var(--border)] bg-[var(--elevated-surface)] p-3">
                <p className="font-semibold text-[var(--primary-text)]">{workout.name}</p>
                <p className="mt-1 text-sm text-[var(--secondary-text)]">{workout.exercises.length} exercises planned</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/sessions/${workout.id}?edit=1`} className="secondary-button">
                    Edit plan
                  </Link>
                  <Link href={`/sessions/${workout.id}`} className="primary-button">
                    Start
                  </Link>
                </div>
              </div>
            ))}
            {savedActivities.map((activity) => (
              <div key={activity.id} className="rounded-lg border border-[var(--border)] bg-[var(--elevated-surface)] p-3">
                <p className="font-semibold text-[var(--primary-text)]">{activity.name}</p>
                <p className="mt-1 text-sm text-[var(--secondary-text)]">{activity.activityType.name} ready to start</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/activities/${activity.id}?edit=1`} className="secondary-button">
                    Edit plan
                  </Link>
                  <Link href={`/activities/${activity.id}`} className="primary-button">
                    Start
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-[var(--primary-text)]">Recent activity</h2>
            <Link href="/history" className="inline-flex items-center gap-1 text-sm font-bold text-[var(--secondary-text)]">
              View all <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {recentItems.map((item) =>
              item.kind === "workout" ? (
                <div key={`workout-${item.id}`} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[var(--primary-text)]">{item.workout.name}</p>
                      <p className="text-sm text-[var(--secondary-text)]">
                        {item.workout.status === "IN_PROGRESS" ? "Workout in progress" : "Saved workout"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.workout.status === "IN_PROGRESS" ? null : (
                        <Link href={`/sessions/${item.workout.id}?edit=1`} className="secondary-button min-h-10">
                          Edit plan
                        </Link>
                      )}
                      <Link href={`/sessions/${item.workout.id}`} className={item.workout.status === "IN_PROGRESS" ? "secondary-button min-h-10" : "primary-button min-h-10"}>
                        {item.workout.status === "IN_PROGRESS" ? "Continue" : "Start"}
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div key={`activity-${item.id}`} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[var(--primary-text)]">{item.activity.name || item.activity.activityType.name}</p>
                      <p className="text-sm text-[var(--secondary-text)]">
                        {item.activity.activityType.name} - {item.activity.activityType.category}
                      </p>
                    </div>
                    {item.activity.status === "COMPLETED" ? (
                      item.activity.durationMinutes !== null ? (
                        <p className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] px-2 py-1 text-sm font-bold text-[var(--accent-secondary)]">
                          {formatDuration(item.activity.durationMinutes)}
                        </p>
                      ) : null
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/activities/${item.activity.id}?edit=1`} className="secondary-button min-h-10">
                          Edit plan
                        </Link>
                        <Link href={`/activities/${item.activity.id}`} className="primary-button min-h-10">
                          Start
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              ),
            )}
            {recentItems.length === 0 ? (
              <p className="py-6 text-sm text-[var(--secondary-text)]">No activities logged yet.</p>
            ) : null}
          </div>
        </div>

        <aside className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-lg font-bold text-[var(--primary-text)]">Category mix</h2>
          <dl className="mt-3 space-y-3 text-sm">
            {activityCategories.map((category) => {
              const count = weekly.filter((activity) => activity.activityType.category === category).length;
              return (
                <div key={category}>
                  <div className="flex justify-between gap-3">
                    <dt className="font-medium text-[var(--secondary-text)]">{category}</dt>
                    <dd className="font-bold text-[var(--primary-text)]">{count}</dd>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-[var(--elevated-surface)]">
                    <div
                      className="h-2 rounded-full bg-[var(--accent)]"
                      style={{ width: `${weekly.length ? Math.max(8, (count / weekly.length) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </dl>
          <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--elevated-surface)] p-3">
            <p className="text-sm font-semibold text-[var(--primary-text)]">{typeCount} active types</p>
            <p className="mt-1 text-xs text-[var(--secondary-text)]">{templateCount} lifting templates ready.</p>
          </div>
        </aside>
      </section>
    </div>
  );
}

function Metric({ label, value, helper }: { label: string; value: string; helper: string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--elevated-surface)] p-4">
      <p className="text-sm font-medium text-[var(--secondary-text)]">{label}</p>
      <p className="mt-2 text-3xl font-black text-[var(--primary-text)]">{value}</p>
      <p className="mt-1 text-xs text-[var(--muted-text)]">{helper}</p>
    </div>
  );
}

function ProgressCard({ activeDays, progress }: { activeDays: number; progress: number }) {
  return (
    <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-[var(--secondary-text)]">Weekly consistency</p>
          <h2 className="mt-1 text-2xl font-black text-[var(--primary-text)]">{activeDays}/{weeklyGoal} days</h2>
        </div>
        <span className="rounded-md bg-[var(--elevated-surface)] p-2 text-[var(--accent-secondary)]">
          <Goal className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-4 h-3 rounded-full bg-[var(--elevated-surface)]">
        <div className="h-3 rounded-full bg-[var(--accent)]" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-3 text-sm text-[var(--secondary-text)]">{progress}% of this week&apos;s consistency goal.</p>
    </article>
  );
}

function StreakCard({ streak }: { streak: number }) {
  return (
    <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-[var(--secondary-text)]">Daily streak</p>
          <h2 className="mt-1 text-2xl font-black text-[var(--primary-text)]">{streak} days</h2>
        </div>
        <span className="rounded-md bg-[var(--elevated-surface)] p-2 text-[var(--success)]">
          <Flame className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-4 text-sm text-[var(--secondary-text)]">
        {streak > 0 ? "Momentum building. Keep the chain moving." : "Back at it. Log today to start momentum."}
      </p>
    </article>
  );
}

function WeeklySummaryCard({
  weekDays,
  minutes,
  totalWeight,
}: {
  weekDays: { key: string; label: string; active: boolean }[];
  minutes: number;
  totalWeight: number;
}) {
  return (
    <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-[var(--secondary-text)]">Weekly summary</p>
          <h2 className="mt-1 text-2xl font-black text-[var(--primary-text)]">{compactNumber(minutes, " min")}</h2>
        </div>
        <span className="rounded-md bg-[var(--elevated-surface)] p-2 text-[var(--accent-secondary)]">
          <Timer className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1">
        {weekDays.map((day) => (
          <div key={day.key} className="text-center">
            <div className={`mx-auto h-8 rounded-md border ${day.active ? "border-[var(--accent)] bg-[var(--accent)]" : "border-[var(--border)] bg-[var(--elevated-surface)]"}`} />
            <p className="mt-1 text-[11px] font-bold text-[var(--muted-text)]">{day.label}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm text-[var(--secondary-text)]">
        <Trophy className="h-4 w-4 text-[var(--accent-secondary)]" />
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
      key: dateKey(date),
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

function averageIntensity(values: string[]) {
  if (values.length === 0) {
    return "Not set";
  }

  const score = values.reduce((sum, value) => {
    if (value === "Easy") return sum + 1;
    if (value === "Moderate") return sum + 2;
    if (value === "Hard") return sum + 3;
    if (value === "Max effort") return sum + 4;
    return sum;
  }, 0);

  const average = score / values.length;
  if (average >= 3.5) return "High";
  if (average >= 2.5) return "Hard";
  if (average >= 1.5) return "Moderate";
  return "Easy";
}
