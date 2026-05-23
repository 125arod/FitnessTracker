import { Camera, Ruler, Scale, Shield, TrendingUp, UserCircle } from "lucide-react";
import type { ComponentType } from "react";
import { logWeight, updateProfile } from "@/lib/actions";
import { prisma } from "@/lib/prisma";
import { ResetWorkoutCounterButton } from "@/components/reset-workout-counter-button";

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
        <p className="text-sm font-semibold uppercase tracking-wide text-[#D4C2A1]">Profile</p>
        <h1 className="mt-1 text-3xl font-bold text-[#E6F1EC]">{profile.name}</h1>
        <p className="mt-1 text-sm text-[#9FB3AA]">{profile.bio || "Local profile for training context and progress."}</p>
      </header>

      <section className="grid gap-4 lg:grid-cols-[20rem_1fr]">
        <div className="rounded-xl border border-[#1C2622] bg-[#0B1210] p-5">
          <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-full border border-[#1F7A63] bg-[#121A17] text-[#1F7A63]">
            <UserCircle className="h-28 w-28" />
          </div>
          <div className="mt-4 text-center">
            <h2 className="text-xl font-bold text-[#E6F1EC]">{profile.name}</h2>
            <p className="mt-1 text-sm text-[#9FB3AA]">{profile.identity || "Momentum profile"}</p>
          </div>
          <div className="mt-5 h-3 rounded-full bg-[#121A17]">
            <div className="h-3 rounded-full bg-[#1F7A63]" style={{ width: `${consistency}%` }} />
          </div>
          <p className="mt-2 text-sm text-[#9FB3AA]">{consistency}% consistency progress</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <ProfileCard icon={Ruler} label="Height" value={profile.height || "Not set"} />
          <ProfileCard icon={Scale} label="Current weight" value={latestWeight} />
          <ProfileCard icon={TrendingUp} label="Recent weights" value={formatWeightTrend(weightLogs)} />
          <ProfileCard icon={Shield} label="Training identity" value={profile.identity || "Not set"} />
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <form action={updateProfile} className="rounded-xl border border-[#1C2622] bg-[#0B1210] p-4">
          <h2 className="text-lg font-bold text-[#E6F1EC]">Edit profile</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium text-[#9FB3AA]">
              Name
              <input name="name" className="field" defaultValue={profile.name} required />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[#9FB3AA]">
              Height
              <input name="height" className="field" defaultValue={profile.height} placeholder={"5'10\""} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[#9FB3AA]">
              Weight
              <input name="weight" className="field" defaultValue={profile.weight} placeholder="185 lb" />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[#9FB3AA]">
              Identity
              <input name="identity" className="field" defaultValue={profile.identity} placeholder="Power forward, runner, lifter" />
            </label>
          </div>
          <label className="mt-3 grid gap-1 text-sm font-medium text-[#9FB3AA]">
            Bio
            <textarea name="bio" className="field min-h-24" defaultValue={profile.bio} placeholder="A little context about your training." />
          </label>
          <button type="submit" className="primary-button mt-4">
            Save profile
          </button>
        </form>

        <section className="rounded-xl border border-[#1C2622] bg-[#0B1210] p-4">
          <h2 className="text-lg font-bold text-[#E6F1EC]">Log weight</h2>
          <form action={logWeight} className="mt-4 space-y-3">
            <label className="grid gap-1 text-sm font-medium text-[#9FB3AA]">
              Weight in lbs
              <input name="weightLbs" className="field" inputMode="decimal" placeholder="185" required />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[#9FB3AA]">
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
              <div key={entry.id} className="flex items-center justify-between rounded-md bg-[#121A17] px-3 py-2 text-sm">
                <span className="font-bold text-[#E6F1EC]">{entry.weightLbs} lb</span>
                <span className="text-[#9FB3AA]">{entry.loggedAt.toLocaleDateString()}</span>
              </div>
            ))}
            {weightLogs.length === 0 ? <p className="text-sm text-[#9FB3AA]">No weight entries yet.</p> : null}
          </div>
        </section>
      </section>

      <section className="rounded-xl border border-[#1C2622] bg-[#0B1210] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#E6F1EC]">Progress photos</h2>
            <p className="mt-1 text-sm text-[#9FB3AA]">Placeholder area for future private local photos.</p>
          </div>
          <Camera className="h-5 w-5 text-[#D4C2A1]" />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {["Front", "Side", "Back"].map((label) => (
            <div key={label} className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed border-[#1C2622] bg-[#121A17] text-sm text-[#5F6F68]">
              {label}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-[#1C2622] bg-[#0B1210] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#E6F1EC]">Workout numbering</h2>
            <p className="mt-1 text-sm text-[#9FB3AA]">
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
    <article className="rounded-xl border border-[#1C2622] bg-[#0B1210] p-4">
      <Icon className="h-5 w-5 text-[#1F7A63]" />
      <p className="mt-3 text-sm text-[#9FB3AA]">{label}</p>
      <p className="mt-1 text-lg font-bold text-[#E6F1EC]">{value}</p>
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
