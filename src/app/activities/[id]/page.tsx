import Link from "next/link";
import { notFound } from "next/navigation";
import { startActivity } from "@/lib/actions";
import { ActiveActivityLogger } from "@/components/active-activity-logger";
import { ActivityHistoryEditForm } from "@/components/activity-history-edit-form";
import { compactNumber, formatDateTime, formatDuration } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function ActivityResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { id } = await params;
  const { edit } = await searchParams;
  const activity = await prisma.activity.findUnique({
    where: { id },
    include: { activityType: true },
  });

  if (!activity) {
    notFound();
  }

  const isSport = activity.activityType.category === "SPORT";
  const isEditing = edit === "1";
  const isActive = activity.status === "IN_PROGRESS";
  const isPlanned = activity.status === "PLANNED" || activity.status === "NOT_STARTED";

  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-[var(--accent-secondary)]">Activity results</p>
          <h1 className="mt-1 text-3xl font-bold text-[var(--primary-text)]">{activity.name || activity.activityType.name}</h1>
          <p className="mt-1 text-sm text-[var(--secondary-text)]">
            {activity.activityType.name} - {formatDateTime(activity.occurredAt)} - {activity.activityType.category}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/history" className="secondary-button">
            Back to history
          </Link>
          {isPlanned ? (
            <>
              <Link href={`/activities/${activity.id}${isEditing ? "" : "?edit=1"}`} className={isEditing ? "secondary-button" : "secondary-button"}>
                {isEditing ? "View plan" : "Edit plan"}
              </Link>
              <form action={startActivity}>
                <input type="hidden" name="id" value={activity.id} />
                <button type="submit" className="primary-button">Start Activity</button>
              </form>
            </>
          ) : null}
          {!isPlanned && !isActive ? (
            <Link href={`/activities/${activity.id}${isEditing ? "" : "?edit=1"}`} className={isEditing ? "secondary-button" : "primary-button"}>
              {isEditing ? "View summary" : "Edit results"}
            </Link>
          ) : null}
        </div>
      </header>

      {isActive ? <ActiveActivityLogger activity={activity} /> : null}
      {isEditing && !isActive ? <ActivityHistoryEditForm activity={activity} /> : null}

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--secondary-text)]">Logged {formatDateTime(activity.occurredAt)}</p>
            <h2 className="text-2xl font-bold text-[var(--primary-text)]">{primaryValue(activity)}</h2>
            <p className="text-sm text-[var(--secondary-text)]">{primaryLabel(activity)}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <BannerStat label="Duration" value={formatDuration(activity.durationMinutes)} />
            <BannerStat label="Intensity" value={activity.intensity ?? "Not set"} />
            <BannerStat label="Distance" value={compactNumber(activity.distance)} />
            <BannerStat label="Calories" value={compactNumber(activity.calories)} />
          </div>
        </div>
      </section>

      {isSport ? (
        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-lg font-bold text-[var(--primary-text)]">Sport details</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <BannerStat label="Points" value={compactNumber(activity.sportPoints)} />
            <BannerStat label="Assists" value={compactNumber(activity.sportAssists)} />
            <BannerStat label="Goals" value={compactNumber(activity.sportGoals)} />
            <BannerStat label="Against" value={compactNumber(activity.sportScoreAgainst)} />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--secondary-text)]">
            {activity.sportOpponent ? <InlineStat label="Opponent" value={activity.sportOpponent} /> : null}
            {activity.sportLocation ? <InlineStat label="Location" value={activity.sportLocation} /> : null}
            {activity.sportResult ? <InlineStat label="Result" value={activity.sportResult} /> : null}
            {activity.sportScoreFor !== null ? <InlineStat label="Points for" value={compactNumber(activity.sportScoreFor)} /> : null}
          </div>
        </section>
      ) : null}

      {activity.notes ? (
        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-lg font-bold text-[var(--primary-text)]">Notes</h2>
          <p className="mt-2 text-sm text-[var(--secondary-text)]">{activity.notes}</p>
        </section>
      ) : null}
    </div>
  );
}

function BannerStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] px-3 py-2">
      <p className="font-semibold text-[var(--primary-text)]">{value}</p>
      <p className="text-xs text-[var(--secondary-text)]">{label}</p>
    </div>
  );
}

function InlineStat({ label, value }: { label: string; value: string }) {
  return (
    <span>
      <span className="font-semibold text-[var(--accent-secondary)]">{label}:</span> {value}
    </span>
  );
}

function primaryValue(activity: { sportPoints: number | null; distance: number | null; quantity: number | null; durationMinutes: number | null }) {
  if (activity.sportPoints !== null) {
    return compactNumber(activity.sportPoints);
  }

  if (activity.distance !== null) {
    return compactNumber(activity.distance);
  }

  if (activity.quantity !== null) {
    return compactNumber(activity.quantity);
  }

  return formatDuration(activity.durationMinutes);
}

function primaryLabel(activity: { activityType: { category: string }; sportPoints: number | null; distance: number | null; quantity: number | null }) {
  if (activity.activityType.category === "SPORT" && activity.sportPoints !== null) {
    return "Points";
  }

  if (activity.distance !== null) {
    return "Distance";
  }

  if (activity.quantity !== null) {
    return "Quantity";
  }

  return "Duration";
}
