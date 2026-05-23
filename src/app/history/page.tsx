import Link from "next/link";
import { deleteActivity, deleteWorkoutSession } from "@/lib/actions";
import { compactNumber, formatDateTime, formatDuration } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function HistoryPage() {
  const [activities, workouts, settings] = await Promise.all([
    prisma.activity.findMany({
      where: { workoutSession: null },
      orderBy: { occurredAt: "desc" },
      include: { activityType: true },
      take: 100,
    }),
    prisma.workoutSession.findMany({
      orderBy: [{ completedAt: "desc" }, { updatedAt: "desc" }],
      include: { activity: true, exercises: { include: { sets: true } } },
      take: 100,
    }),
    prisma.appSetting.findUnique({ where: { id: "local" } }),
  ]);

  const resetAt = settings?.workoutCounterResetAt ?? null;
  const allItems = [
    ...workouts.map((workout) => ({
      kind: "workout" as const,
      id: workout.id,
      date: workout.completedAt ?? workout.updatedAt,
      workout,
    })),
    ...activities.map((activity) => ({
      kind: "activity" as const,
      id: activity.id,
      date: activity.occurredAt,
      activity,
    })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 100);
  const activeItems = allItems.filter((item) =>
    item.kind === "workout" ? !item.workout.completedAt : item.activity.status !== "COMPLETED",
  );
  const historyItems = allItems.filter((item) =>
    item.kind === "workout" ? Boolean(item.workout.completedAt) : item.activity.status === "COMPLETED",
  );
  const entryNumbers = numberCompletedEntries(historyItems, resetAt);

  const completedWorkouts = workouts.filter((workout) => workout.completedAt);
  const minutes =
    activities.reduce((sum, activity) => sum + (activity.durationMinutes ?? 0), 0) +
    completedWorkouts.reduce((sum, workout) => sum + (workout.activity?.durationMinutes ?? 0), 0);
  const weight = completedWorkouts.reduce((sum, workout) => sum + (workout.activity?.totalWeight ?? 0), 0);
  const distance = activities.reduce((sum, activity) => sum + (activity.distance ?? 0), 0);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold">Activity history</h1>
        <p className="mt-1 text-sm text-zinc-500">Workouts and activity logs in one timeline.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-4">
        <Summary label="Entries" value={historyItems.length.toString()} />
        <Summary label="Active" value={activeItems.length.toString()} />
        <Summary label="Duration" value={formatDuration(minutes)} />
        <Summary label="Weight" value={compactNumber(weight, " lb")} />
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <select className="field" defaultValue="">
            <option value="">All categories</option>
            <option value="WORKOUT">Workout</option>
            <option value="SPORT">Sport</option>
            <option value="ENDURANCE">Endurance</option>
            <option value="CUSTOM">Custom</option>
          </select>
          <input className="field" placeholder="Date range" />
          <div className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] px-3 py-2 text-sm text-[var(--secondary-text)]">
            {compactNumber(distance)} total distance
          </div>
        </div>
      </section>

      <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" open>
        <summary className="cursor-pointer list-none">
          <SectionHeader title="Active workouts" count={activeItems.length} helper="Pending and in-progress activities ready to start or resume." />
        </summary>
        <div className="mt-4 space-y-3">
          {activeItems.map((item) =>
            item.kind === "workout" ? (
              <WorkoutCard key={`workout-${item.id}`} workout={item.workout} number={entryNumbers.get(`workout:${item.id}`)} />
            ) : (
              <ActivityCard key={`activity-${item.id}`} activity={item.activity} number={entryNumbers.get(`activity:${item.id}`)} />
            ),
          )}
          {activeItems.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--secondary-text)]">
              No active or saved activities.
            </div>
          ) : null}
        </div>
      </details>

      <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" open>
        <summary className="cursor-pointer list-none">
          <SectionHeader title="History" count={historyItems.length} helper="Completed workouts and activity results." />
        </summary>
        <div className="mt-4 space-y-3">
          {historyItems.map((item) =>
            item.kind === "workout" ? (
              <WorkoutCard key={`workout-${item.id}`} workout={item.workout} number={entryNumbers.get(`workout:${item.id}`)} />
            ) : (
              <ActivityCard key={`activity-${item.id}`} activity={item.activity} number={entryNumbers.get(`activity:${item.id}`)} />
            ),
          )}
          {historyItems.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--secondary-text)]">
              Nothing completed yet.
            </div>
          ) : null}
        </div>
      </details>
    </div>
  );
}

function SectionHeader({ title, count, helper }: { title: string; count: number; helper: string }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-xl font-bold text-[var(--primary-text)]">{title}</h2>
        <p className="text-sm text-[var(--secondary-text)]">{helper}</p>
      </div>
      <span className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] px-3 py-1 text-sm font-bold text-[var(--accent-secondary)]">
        {count}
      </span>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4">
      <p className="text-sm text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-black text-zinc-950">{value}</p>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-zinc-50 px-3 py-2">
      <p className="font-semibold text-zinc-950">{value}</p>
      <p className="text-xs text-zinc-500">{label}</p>
    </div>
  );
}

type ActivityCardProps = {
  activity: {
    id: string;
    name: string;
    occurredAt: Date;
    durationMinutes: number | null;
    quantity: number | null;
    calories: number | null;
    distance: number | null;
    intensity: string | null;
    sportOpponent: string | null;
    sportLocation: string | null;
    sportResult: string | null;
    sportPoints: number | null;
    sportGoals: number | null;
    sportAssists: number | null;
    sportScoreFor: number | null;
    sportScoreAgainst: number | null;
    notes: string | null;
    status: string;
    activityType: { name: string; category: string };
  };
  number?: number;
};

function ActivityCard({ activity, number }: ActivityCardProps) {
  return (
    <article className="rounded-lg border border-zinc-200 bg-white p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-lg font-semibold">
            {number ? `#${number}: ` : ""}
            {activity.name || activity.activityType.name}
          </p>
          <p className="text-sm text-zinc-500">
            {activity.activityType.name} - {formatDateTime(activity.occurredAt)} - {activity.activityType.category} - {statusLabel(activity.status)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {activity.status !== "COMPLETED" ? (
            <Link href={`/activities/${activity.id}?edit=1`} className="secondary-button">
              Edit plan
            </Link>
          ) : null}
          <Link href={`/activities/${activity.id}`} className={activity.status === "COMPLETED" ? "secondary-button" : "primary-button"}>
            {activity.status === "IN_PROGRESS" ? "Resume" : activity.status === "COMPLETED" ? "View results" : "Start"}
          </Link>
          <form action={deleteActivity}>
            <input type="hidden" name="id" value={activity.id} />
            <button type="submit" className="secondary-button text-red-700">
              Delete
            </button>
          </form>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
        {activity.durationMinutes !== null ? <Mini label="Duration" value={formatDuration(activity.durationMinutes)} /> : null}
        {activity.quantity !== null ? <Mini label="Qty" value={compactNumber(activity.quantity)} /> : null}
        {activity.calories !== null ? <Mini label="Cal" value={compactNumber(activity.calories)} /> : null}
        {activity.distance !== null ? <Mini label="Distance" value={compactNumber(activity.distance)} /> : null}
        {activity.intensity ? <Mini label="Intensity" value={activity.intensity} /> : null}
      </div>

      {activity.activityType.category === "SPORT" &&
      (activity.sportOpponent ||
        activity.sportLocation ||
        activity.sportResult ||
        activity.sportPoints !== null ||
        activity.sportGoals !== null ||
        activity.sportAssists !== null ||
        activity.sportScoreFor !== null ||
        activity.sportScoreAgainst !== null) ? (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-500">
          {activity.sportPoints !== null ? <InlineStat label="Points" value={compactNumber(activity.sportPoints)} /> : null}
          {activity.sportGoals !== null ? <InlineStat label="Goals" value={compactNumber(activity.sportGoals)} /> : null}
          {activity.sportAssists !== null ? <InlineStat label="Assists" value={compactNumber(activity.sportAssists)} /> : null}
          {activity.sportOpponent ? <InlineStat label="Opponent" value={activity.sportOpponent} /> : null}
          {activity.sportLocation ? <InlineStat label="Location" value={activity.sportLocation} /> : null}
          {activity.sportResult ? <InlineStat label="Result" value={activity.sportResult} /> : null}
          {activity.sportScoreAgainst !== null ? <InlineStat label="Points against" value={compactNumber(activity.sportScoreAgainst)} /> : null}
        </div>
      ) : null}

      {activity.notes ? <p className="mt-3 text-sm text-zinc-700">{activity.notes}</p> : null}
    </article>
  );
}

function InlineStat({ label, value }: { label: string; value: string }) {
  return (
    <span>
      <span className="font-semibold text-zinc-700">{label}:</span> {value}
    </span>
  );
}

function statusLabel(status: string) {
  if (status === "IN_PROGRESS") return "In progress";
  if (status === "COMPLETED") return "Completed";
  return "Saved for later";
}

type WorkoutCardProps = {
  workout: {
    id: string;
    name: string;
    status: string;
    startedAt: Date;
    completedAt: Date | null;
    activity?: { totalWeight: number | null; durationMinutes: number | null; liftRating: number | null } | null;
    exercises: { sets: { quantity: number }[] }[];
  };
  number?: number;
};

function WorkoutCard({ workout, number }: WorkoutCardProps) {
  const setCount = workout.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.reduce((setSum, set) => setSum + set.quantity, 0),
    0,
  );
  const completed = Boolean(workout.completedAt);

  return (
    <article className="rounded-lg border border-zinc-200 bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-lg font-semibold">
            {number ? `#${number}: ` : ""}
            {workout.name}
          </p>
          <p className="text-sm text-zinc-500">
            {completed
              ? `Completed ${workout.completedAt ? formatDateTime(workout.completedAt) : ""}`
              : workout.status === "IN_PROGRESS"
                ? `In progress - last saved ${formatDateTime(workout.startedAt)}`
                : `Saved for later - planned ${formatDateTime(workout.startedAt)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!completed && workout.status !== "IN_PROGRESS" ? (
            <Link href={`/sessions/${workout.id}?edit=1`} className="secondary-button">
              Edit plan
            </Link>
          ) : null}
          <Link href={`/sessions/${workout.id}`} className={completed ? "secondary-button" : "primary-button"}>
            {completed ? "View results" : workout.status === "IN_PROGRESS" ? "Resume" : "Start"}
          </Link>
          <form action={deleteWorkoutSession}>
            <input type="hidden" name="id" value={workout.id} />
            <button type="submit" className="secondary-button text-red-700">
              Delete
            </button>
          </form>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
        <Mini label="Sets" value={setCount.toString()} />
        {completed ? <Mini label="Weight" value={compactNumber(workout.activity?.totalWeight, " lb")} /> : null}
        {completed ? <Mini label="Duration" value={formatDuration(workout.activity?.durationMinutes)} /> : null}
        {completed ? (
          <Mini label="Rating" value={workout.activity?.liftRating ? `${workout.activity.liftRating}/3 stars` : "Not set"} />
        ) : null}
      </div>
    </article>
  );
}

type HistoryItem =
  | { kind: "workout"; id: string; date: Date; workout: { completedAt: Date | null } }
  | { kind: "activity"; id: string; date: Date };

function numberCompletedEntries(items: HistoryItem[], resetAt: Date | null) {
  const numbers = new Map<string, number>();
  const numbered = items
    .filter((item) => item.kind === "activity" || item.workout.completedAt)
    .filter((item) => !resetAt || item.date >= resetAt)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  numbered.forEach((item, index) => numbers.set(`${item.kind}:${item.id}`, index + 1));
  return numbers;
}
