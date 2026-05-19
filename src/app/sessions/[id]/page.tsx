import { notFound } from "next/navigation";
import { compactNumber, formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { SessionLogger } from "@/components/session-logger";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await prisma.workoutSession.findUnique({
    where: { id },
    include: {
      activity: true,
      exercises: {
        orderBy: { orderIndex: "asc" },
        include: { sets: { orderBy: { orderIndex: "asc" } } },
      },
    },
  });

  if (!session) {
    notFound();
  }

  const loggedSets = session.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.reduce((setSum, set) => setSum + set.quantity, 0),
    0,
  );
  const hitSets = session.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.expectedRepsHit === true).length,
    0,
  );
  const missedSets = session.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.expectedRepsHit === false).length,
    0,
  );

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold">{session.name}</h1>
        <p className="mt-1 text-sm text-zinc-500">Started {formatDateTime(session.startedAt)}</p>
      </header>

      {session.completedAt ? (
        <div className="space-y-3">
          <div className="rounded-lg border border-zinc-200 bg-zinc-950 p-4 text-white">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-medium text-zinc-300">Completed {formatDateTime(session.completedAt)}</p>
                <h2 className="text-2xl font-bold">{compactNumber(session.activity?.totalWeight, " lb")}</h2>
                <p className="text-sm text-zinc-300">Total weight</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
                <BannerStat label="Lift time" value={compactNumber(session.activity?.durationMinutes, " min")} />
                <BannerStat label="Rating" value={session.activity?.liftRating ? `${session.activity.liftRating}/3` : "Not set"} />
                <BannerStat label="Sets" value={loggedSets.toString()} />
                <BannerStat label="Hit" value={hitSets.toString()} />
                <BannerStat label="Missed" value={missedSets.toString()} />
              </div>
            </div>
          </div>
          {session.exercises.map((exercise) => (
            <section key={exercise.id} className="rounded-lg border border-zinc-200 bg-white p-4">
              <h2 className="text-lg font-semibold">{exercise.name}</h2>
              <div className="mt-3 space-y-2">
                {exercise.sets.map((set) => (
                  <div key={set.id} className="grid grid-cols-2 gap-2 rounded-md bg-zinc-50 p-3 text-sm sm:grid-cols-5">
                    <p>
                      <span className="block text-xs text-zinc-500">Target</span>
                      {set.targetReps ?? "-"} reps {set.targetWeight ? `@ ${set.targetWeight}` : ""}
                    </p>
                    <p>
                      <span className="block text-xs text-zinc-500">Actual</span>
                      {set.actualReps ?? "-"} reps {set.actualWeight ? `@ ${set.actualWeight}` : ""}
                      {set.quantity > 1 ? ` x ${set.quantity}` : ""}
                    </p>
                    <p>
                      <span className="block text-xs text-zinc-500">Expected reps</span>
                      {set.expectedRepsHit === null ? "Not scored" : set.expectedRepsHit ? "Hit" : "Missed"}
                    </p>
                    <p>
                      <span className="block text-xs text-zinc-500">Failure</span>
                      {set.failureReached ? "Yes" : "No"}
                    </p>
                    <p>
                      <span className="block text-xs text-zinc-500">Next time</span>
                      {set.setRating === 1
                        ? "Fail"
                        : set.setRating === 2
                          ? "Heavy, pushing"
                          : set.setRating === 3
                            ? "Good work/form"
                            : "Not rated"}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <SessionLogger session={session} />
      )}
    </div>
  );
}

function BannerStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-white/10 px-3 py-2">
      <p className="font-semibold">{value}</p>
      <p className="text-xs text-zinc-300">{label}</p>
    </div>
  );
}
