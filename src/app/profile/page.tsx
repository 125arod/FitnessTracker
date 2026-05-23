import { Camera, Ruler, Scale, Shield, TrendingUp, UserCircle } from "lucide-react";
import type { ComponentType } from "react";
import { logWeight, updateProfile } from "@/lib/actions";
import { prisma } from "@/lib/prisma";
import { ResetWorkoutCounterButton } from "@/components/reset-workout-counter-button";
import { ThemeToggle } from "@/components/theme-toggle";

const defaultProfile = {
  name: "Local Athlete",
  height: "",
  weight: "",
  bio: "",
  identity: "Balanced: sport, lifting, endurance",
};

export default async function ProfilePage() {
  const [settings, savedProfile, weightLogs] = await Promise.all([
    prisma.appSetting.findUnique({ where: { id: "local" } }),
    prisma.userProfile.findUnique({ where: { id: "local" } }),
    prisma.weightLog.findMany({ orderBy: { loggedAt: "desc" }, take: 8 }),
  ]);
  const profile = savedProfile ?? defaultProfile;
  const latestWeight = weightLogs[0]?.weightLbs ? `${weightLogs[0].weightLbs} lb` : profile.weight || "Not set";
  const consistency = 68;

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-[var(--accent-secondary)]">Profile</p>
        <h1 className="mt-1 text-3xl font-bold text-[var(--primary-text)]">{profile.name}</h1>
        <p className="mt-1 text-sm text-[var(--secondary-text)]">{profile.bio || "Local profile for training context and progress."}</p>
      </header>

      <section className="grid gap-4 lg:grid-cols-[20rem_1fr]">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--elevated-surface)] text-[var(--accent)]">
            <UserCircle className="h-28 w-28" />
          </div>
          <div className="mt-4 text-center">
            <h2 className="text-xl font-bold text-[var(--primary-text)]">{profile.name}</h2>
            <p className="mt-1 text-sm text-[var(--secondary-text)]">{profile.identity || "Momentum profile"}</p>
          </div>
          <div className="mt-5 h-3 rounded-full bg-[var(--elevated-surface)]">
            <div className="h-3 rounded-full bg-[var(--accent)]" style={{ width: `${consistency}%` }} />
          </div>
          <p className="mt-2 text-sm text-[var(--secondary-text)]">{consistency}% consistency progress</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <ProfileCard icon={Ruler} label="Height" value={profile.height || "Not set"} />
          <ProfileCard icon={Scale} label="Current weight" value={latestWeight} />
          <ProfileCard icon={TrendingUp} label="Recent weights" value={formatWeightTrend(weightLogs)} />
          <ProfileCard icon={Shield} label="Training identity" value={profile.identity || "Not set"} />
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <form action={updateProfile} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-lg font-bold text-[var(--primary-text)]">Edit profile</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Name
              <input name="name" className="field" defaultValue={profile.name} required />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Height
              <input name="height" className="field" defaultValue={profile.height} placeholder={"5'10\""} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Weight
              <input name="weight" className="field" defaultValue={profile.weight} placeholder="185 lb" />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Identity
              <input name="identity" className="field" defaultValue={profile.identity} placeholder="Power forward, runner, lifter" />
            </label>
          </div>
          <label className="mt-3 grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
            Bio
            <textarea name="bio" className="field min-h-24" defaultValue={profile.bio} placeholder="A little context about your training." />
          </label>
          <button type="submit" className="primary-button mt-4">
            Save profile
          </button>
        </form>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-lg font-bold text-[var(--primary-text)]">Log weight</h2>
          <form action={logWeight} className="mt-4 space-y-3">
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Weight in lbs
              <input name="weightLbs" className="field" inputMode="decimal" placeholder="185" required />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Date
              <input name="loggedAt" type="date" className="field" defaultValue={today()} required />
            </label>
            <input name="notes" className="field" placeholder="Notes optional" />
            <button type="submit" className="primary-button w-full">
              Log weight
            </button>
          </form>

          <div className="mt-4 space-y-2">
            {weightLogs.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between rounded-md bg-[var(--elevated-surface)] px-3 py-2 text-sm">
                <span className="font-bold text-[var(--primary-text)]">{entry.weightLbs} lb</span>
                <span className="text-[var(--secondary-text)]">{entry.loggedAt.toLocaleDateString()}</span>
              </div>
            ))}
            {weightLogs.length === 0 ? <p className="text-sm text-[var(--secondary-text)]">No weight entries yet.</p> : null}
          </div>
        </section>
      </section>

      <ThemeToggle />

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--primary-text)]">Progress photos</h2>
            <p className="mt-1 text-sm text-[var(--secondary-text)]">Placeholder area for future private local photos.</p>
          </div>
          <Camera className="h-5 w-5 text-[var(--accent-secondary)]" />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {["Front", "Side", "Back"].map((label) => (
            <div key={label} className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--elevated-surface)] text-sm text-[var(--muted-text)]">
              {label}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[var(--primary-text)]">Workout numbering</h2>
            <p className="mt-1 text-sm text-[var(--secondary-text)]">
              {settings?.workoutCounterResetAt
                ? `Reset on ${settings.workoutCounterResetAt.toLocaleDateString()}`
                : "Workout numbers count from your first saved workout."}
            </p>
          </div>
          <ResetWorkoutCounterButton />
        </div>
      </section>
    </div>
  );
}

function ProfileCard({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <Icon className="h-5 w-5 text-[var(--accent)]" />
      <p className="mt-3 text-sm text-[var(--secondary-text)]">{label}</p>
      <p className="mt-1 text-lg font-bold text-[var(--primary-text)]">{value}</p>
    </article>
  );
}

function formatWeightTrend(weightLogs: { weightLbs: number }[]) {
  if (weightLogs.length === 0) {
    return "Not set";
  }

  return weightLogs
    .slice(0, 5)
    .map((entry) => entry.weightLbs.toString())
    .join(" / ");
}

function today() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}
