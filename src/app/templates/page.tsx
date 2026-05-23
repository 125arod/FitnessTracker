import Link from "next/link";
import { deleteTemplate, startTemplateSession } from "@/lib/actions";
import { getExerciseNames } from "@/lib/exercises";
import { prisma } from "@/lib/prisma";
import { TemplateBuilder } from "@/components/template-builder";

export default async function TemplatesPage() {
  const [templates, exerciseNames] = await Promise.all([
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
  ]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold">Workout templates</h1>
        <p className="mt-1 text-sm text-zinc-500">Plan lifting workouts, then start a session with editable copied sets.</p>
      </header>

      <TemplateBuilder exerciseNames={exerciseNames} />

      <section className="grid gap-3 lg:grid-cols-2">
        {templates.map((template) => (
          <article key={template.id} className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{template.name}</h2>
                {template.notes ? <p className="mt-1 text-sm text-zinc-500">{template.notes}</p> : null}
                <p className="mt-2 text-sm text-zinc-500">
                  {template.exercises.length} exercises -{" "}
                  {template.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0)} planned sets
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <form action={startTemplateSession}>
                  <input type="hidden" name="templateId" value={template.id} />
                  <button className="secondary-button" type="submit">
                    Start Workout Now
                  </button>
                </form>
                <Link href={`/templates/${template.id}/edit`} className="secondary-button">
                  Edit
                </Link>
                <form action={deleteTemplate}>
                  <input type="hidden" name="id" value={template.id} />
                  <button className="secondary-button text-red-700" type="submit">
                    Delete
                  </button>
                </form>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {template.exercises.map((exercise) => (
                <div key={exercise.id} className="rounded-md bg-zinc-50 p-3">
                  <p className="font-semibold">{exercise.name}</p>
                  <p className="text-sm text-zinc-500">
                    {exercise.sets
                      .map(
                        (set) =>
                          `${set.targetReps ?? "-"}${set.targetWeight ? ` @ ${set.targetWeight}` : ""}${
                            set.quantity > 1 ? ` x ${set.quantity}` : ""
                          }`,
                      )
                      .join(", ")}
                  </p>
                </div>
              ))}
            </div>
          </article>
        ))}
        {templates.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
            No lifting templates yet.
          </div>
        ) : null}
      </section>
    </div>
  );
}
