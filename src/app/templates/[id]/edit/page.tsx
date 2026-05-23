import Link from "next/link";
import { notFound } from "next/navigation";
import { getExerciseNames } from "@/lib/exercises";
import { prisma } from "@/lib/prisma";
import { TemplateBuilder } from "@/components/template-builder";

export default async function EditTemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [template, exerciseNames] = await Promise.all([
    prisma.workoutTemplate.findUnique({
      where: { id },
      include: {
        exercises: {
          orderBy: { orderIndex: "asc" },
          include: { sets: { orderBy: { orderIndex: "asc" } } },
        },
      },
    }),
    getExerciseNames(),
  ]);

  if (!template) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Edit template</h1>
          <p className="mt-1 text-sm text-zinc-500">{template.name}</p>
        </div>
        <Link href="/templates" className="secondary-button">
          Back
        </Link>
      </header>

      <TemplateBuilder
        templateId={template.id}
        initialName={template.name}
        initialNotes={template.notes ?? ""}
        initialExercises={template.exercises.map((exercise) => ({
          name: exercise.name,
          plannedReps: exercise.sets[0]?.targetReps?.toString() ?? "",
          sets: exercise.sets.map((set) => ({
            targetReps: set.targetReps?.toString() ?? "",
            targetWeight: set.targetWeight?.toString() ?? "",
            quantity: set.quantity.toString(),
          })),
        }))}
        exerciseNames={exerciseNames}
      />
    </div>
  );
}
