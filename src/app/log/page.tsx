import { ensureDefaultActivityTypes } from "@/lib/actions";
import { getExerciseNames } from "@/lib/exercises";
import { prisma } from "@/lib/prisma";
import { LogActivityForm } from "@/components/log-activity-form";

export default async function LogActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  await ensureDefaultActivityTypes();

  const [activityTypes, templates, exerciseNames, savedWorkouts, savedActivities] = await Promise.all([
    prisma.activityType.findMany({
      where: { isActive: true },
      orderBy: [{ orderIndex: "asc" }, { name: "asc" }],
    }),
    prisma.workoutTemplate.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        exercises: {
          orderBy: { orderIndex: "asc" },
          include: { sets: { orderBy: { orderIndex: "asc" } } },
        },
      },
    }),
    getExerciseNames(),
    prisma.workoutSession.findMany({
      where: {
        completedAt: null,
        OR: [{ status: "PLANNED" }, { status: "NOT_STARTED" }],
      },
      orderBy: { updatedAt: "desc" },
      take: 8,
      include: { exercises: { include: { sets: true } } },
    }),
    prisma.activity.findMany({
      where: {
        workoutSession: null,
        OR: [{ status: "PLANNED" }, { status: "NOT_STARTED" }],
      },
      orderBy: { updatedAt: "desc" },
      take: 8,
      include: { activityType: true },
    }),
  ]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold">Log activity</h1>
        <p className="mt-1 text-sm text-zinc-500">Manual entry for sport, lifting, endurance, or custom work.</p>
      </header>

      {saved === "1" ? (
        <div className="rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
          <p className="font-bold text-[var(--primary-text)]">Saved for later</p>
          <p className="mt-1 text-sm text-[var(--secondary-text)]">Your plan is pending and ready below.</p>
        </div>
      ) : null}

      <LogActivityForm
        activityTypes={activityTypes}
        templates={templates}
        exerciseNames={exerciseNames}
        savedWorkouts={savedWorkouts}
        savedActivities={savedActivities}
      />
    </div>
  );
}
