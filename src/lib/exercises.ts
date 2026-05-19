import { prisma } from "@/lib/prisma";

export async function getExerciseNames() {
  const [workoutExercises, templateExercises] = await Promise.all([
    prisma.workoutExercise.findMany({ select: { name: true }, distinct: ["name"], orderBy: { name: "asc" } }),
    prisma.templateExercise.findMany({ select: { name: true }, distinct: ["name"], orderBy: { name: "asc" } }),
  ]);

  return Array.from(new Set([...workoutExercises, ...templateExercises].map((exercise) => exercise.name)))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}
