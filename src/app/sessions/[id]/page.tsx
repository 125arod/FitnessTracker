import Link from "next/link";
import { notFound } from "next/navigation";
import { startWorkoutSession } from "@/lib/actions";
import { compactNumber, formatDateTime, formatDuration } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { CompletedWorkoutResultsEditor } from "@/components/completed-workout-results-editor";
import { SessionLogger } from "@/components/session-logger";

export default async function SessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; edit?: string }>;
}) {
  const { id } = await params;
  const { saved, edit } = await searchParams;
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
  const passedSets = session.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.expectedRepsHit === true).length,
    0,
  );
  const failedSets = session.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.expectedRepsHit === false).length,
    0,
  );

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold text-[var(--primary-text)]">{session.name}</h1>
        <p className="mt-1 text-sm text-[var(--secondary-text)]">
          {session.status === "PLANNED" || session.status === "NOT_STARTED" ? "Saved" : "Started"} {formatDateTime(session.startedAt)}
        </p>
      </header>

      {session.completedAt ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Link href="/history" className="secondary-button">
              Back to history
            </Link>
            {session.activity ? (
              <Link href={`/sessions/${session.id}${edit === "1" ? "" : "?edit=1"}`} className={edit === "1" ? "secondary-button" : "primary-button"}>
                {edit === "1" ? "View summary" : "Edit results"}
              </Link>
            ) : null}
          </div>
          {session.activity && edit === "1" ? <CompletedWorkoutResultsEditor session={session} /> : null}
          {edit === "1" ? null : (
          <>
          <div className="rounded-lg border border-zinc-200 bg-zinc-950 p-4 text-white">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-medium text-zinc-300">Completed {formatDateTime(session.completedAt)}</p>
                <h2 className="text-2xl font-bold">{compactNumber(session.activity?.totalWeight, " lb")}</h2>
                <p className="text-sm text-zinc-300">Total weight</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-6">
                <BannerStat label="Lift time" value={formatDuration(session.activity?.durationMinutes)} />
                <BannerStat label="Intensity" value={session.activity?.intensity ?? "Not set"} />
                <BannerStat label="Rating" value={session.activity?.liftRating ? `${session.activity.liftRating}/3` : "Not set"} />
                <BannerStat label="Sets" value={loggedSets.toString()} />
                <BannerStat label="Passed" value={passedSets.toString()} />
                <BannerStat label="Failed" value={failedSets.toString()} />
              </div>
            </div>
          </div>
          {session.exercises.map((exercise) => (
            <section key={exercise.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="text-lg font-semibold text-[var(--primary-text)]">{exercise.name}</h2>
              <div className="mt-3 space-y-2">
                {exercise.sets.map((set) => (
                  <div
                    key={set.id}
                    className="grid grid-cols-2 gap-2 rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] p-3 text-sm sm:grid-cols-5"
                  >
                    <ResultCell label="Set" value={`Set ${set.orderIndex + 1}`} />
                    <ResultCell label="Logged" value={set.quantity > 1 ? `${set.quantity} sets` : "1 set"} />
                    <ResultCell label="Target" value={formatLiftValue(set.targetReps, set.targetWeight)} />
                    <ResultCell label="Actual" value={formatLiftValue(set.actualReps, set.actualWeight)} />
                    <ResultCell label="Next time" value={formatSetRating(set.setRating)} />
                    {set.expectedRepsHit !== null || set.failureReached ? (
                      <ResultCell label="Outcome" value={set.expectedRepsHit ? "Passed" : set.failureReached ? "Failed" : "Logged"} />
                    ) : null}
                    {set.notes ? <ResultCell label="Notes" value={set.notes} /> : null}
                  </div>
                ))}
              </div>
            </section>
          ))}
          </>
          )}
        </div>
      ) : session.status === "PLANNED" || session.status === "NOT_STARTED" ? (
        edit === "1" ? (
          <SessionLogger session={session} initialEditing planningOnly />
        ) : (
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <p className="text-sm font-semibold text-zinc-500">Saved for later</p>
            <h2 className="mt-1 text-xl font-bold">Planned and ready.</h2>
            <p className="mt-2 text-sm text-zinc-500">
              Start this workout to move it into your in-progress list and log sets as you go, or edit the plan first.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/sessions/${session.id}?edit=1`} className="secondary-button">
                Edit plan
              </Link>
              <form action={startWorkoutSession}>
                <input type="hidden" name="id" value={session.id} />
                <button type="submit" className="primary-button">
                  Start Workout Now
                </button>
              </form>
            </div>
          </div>
        )
      ) : (
        <>
          {saved === "1" ? (
            <div className="rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-4">
              <p className="text-lg font-bold text-[var(--primary-text)]">Workout saved</p>
              <p className="mt-1 text-sm text-[var(--secondary-text)]">Your in-progress workout is saved. Continue home?</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href="/" className="primary-button">
                  Continue home
                </Link>
                <Link href={`/sessions/${session.id}?edit=1`} className="secondary-button">
                  Keep editing
                </Link>
              </div>
            </div>
          ) : null}
          <SessionLogger session={session} initialEditing={edit === "1"} />
        </>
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

function ResultCell({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="block text-xs text-[var(--secondary-text)]">{label}</span>
      <span className="font-semibold text-[var(--primary-text)]">{value}</span>
    </p>
  );
}

function formatLiftValue(reps: number | null, weight: number | null) {
  if (reps !== null && weight !== null) {
    return `${reps} reps @ ${weight}`;
  }

  if (reps !== null) {
    return `${reps} reps`;
  }

  if (weight !== null) {
    return `${weight} lb`;
  }

  return "Not entered";
}

function formatSetRating(rating: number | null) {
  if (rating === 1) {
    return "Failed target";
  }

  if (rating === 2) {
    return "Heavy, pushing";
  }

  if (rating === 3) {
    return "Good work/form";
  }

  return "Not rated";
}
