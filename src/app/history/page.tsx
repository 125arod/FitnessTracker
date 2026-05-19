import Link from "next/link";
import { deleteActivity } from "@/lib/actions";
import { compactNumber, formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function HistoryPage() {
  const activities = await prisma.activity.findMany({
    orderBy: { occurredAt: "desc" },
    include: { activityType: true, workoutSession: true },
    take: 100,
  });

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold">Activity history</h1>
        <p className="mt-1 text-sm text-zinc-500">The latest 100 logged activities and completed lifting sessions.</p>
      </header>

      <div className="space-y-3">
        {activities.map((activity) => (
          <article key={activity.id} className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-lg font-semibold">{activity.name || activity.activityType.name}</p>
                <p className="text-sm text-zinc-500">
                  {activity.activityType.name} · {formatDateTime(activity.occurredAt)} · {activity.activityType.category}
                </p>
              </div>
              <form action={deleteActivity}>
                <input type="hidden" name="id" value={activity.id} />
                <button type="submit" className="secondary-button text-red-700">
                  Delete
                </button>
              </form>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
              {activity.durationMinutes !== null ? <Mini label="Min" value={compactNumber(activity.durationMinutes)} /> : null}
              {activity.quantity !== null ? <Mini label="Qty" value={compactNumber(activity.quantity)} /> : null}
              {activity.calories !== null ? <Mini label="Cal" value={compactNumber(activity.calories)} /> : null}
              {activity.totalWeight !== null ? <Mini label="Weight" value={compactNumber(activity.totalWeight, " lb")} /> : null}
              {activity.distance !== null ? <Mini label="Distance" value={compactNumber(activity.distance)} /> : null}
              {activity.intensity ? <Mini label="Intensity" value={activity.intensity} /> : null}
              {activity.liftRating !== null ? <Mini label="Lift" value={`${activity.liftRating}/3 stars`} /> : null}
            </div>

            {activity.activityType.category === "SPORT" &&
            (activity.sportOpponent ||
              activity.sportLocation ||
              activity.sportResult ||
              activity.sportScoreFor !== null ||
              activity.sportScoreAgainst !== null) ? (
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
                {activity.sportOpponent ? <Mini label="Opponent" value={activity.sportOpponent} /> : null}
                {activity.sportLocation ? <Mini label="Location" value={activity.sportLocation} /> : null}
                {activity.sportResult ? <Mini label="Result" value={activity.sportResult} /> : null}
                {activity.sportScoreFor !== null || activity.sportScoreAgainst !== null ? (
                  <Mini label="Score" value={`${activity.sportScoreFor ?? "-"}-${activity.sportScoreAgainst ?? "-"}`} />
                ) : null}
              </div>
            ) : null}

            {activity.notes ? <p className="mt-3 text-sm text-zinc-700">{activity.notes}</p> : null}
            {activity.workoutSession ? (
              <Link href={`/sessions/${activity.workoutSession.id}`} className="mt-3 inline-block text-sm font-semibold text-zinc-700">
                View workout results
              </Link>
            ) : null}
          </article>
        ))}
        {activities.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
            Nothing logged yet.
          </div>
        ) : null}
      </div>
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
