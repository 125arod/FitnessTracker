import { ensureDefaultActivityTypes } from "@/lib/actions";
import { getExerciseNames } from "@/lib/exercises";
import { prisma } from "@/lib/prisma";
import { LogActivityForm } from "@/components/log-activity-form";

export default async function LogActivityPage() {
  await ensureDefaultActivityTypes();

  const [activityTypes, templates, exerciseNames] = await Promise.all([
    prisma.activityType.findMany({
      where: { isActive: true },
      orderBy: [{ orderIndex: "asc" }, { name: "asc" }],
    }),
    prisma.workoutTemplate.findMany({
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, notes: true },
    }),
    getExerciseNames(),
  ]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold">Log activity</h1>
        <p className="mt-1 text-sm text-zinc-500">Manual entry for sport, lifting, endurance, or custom work.</p>
      </header>

      <LogActivityForm activityTypes={activityTypes} templates={templates} exerciseNames={exerciseNames} />
    </div>
  );
}
