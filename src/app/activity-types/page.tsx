import {
  createActivityType,
  deleteActivityType,
  ensureDefaultActivityTypes,
  moveActivityType,
  toggleActivityType,
  updateActivityType,
} from "@/lib/actions";
import { fieldsForCategory, resolveActivityFields } from "@/lib/activity-fields";
import { activityCategories } from "@/lib/categories";
import { prisma } from "@/lib/prisma";
import { SubmitButton } from "@/components/submit-button";

export default async function ActivityTypesPage() {
  await ensureDefaultActivityTypes();

  const types = await prisma.activityType.findMany({
    orderBy: [{ orderIndex: "asc" }, { name: "asc" }],
  });

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold">Activity types</h1>
        <p className="mt-1 text-sm text-zinc-500">Keep the taxonomy flexible while the app stays local and simple.</p>
      </header>

      <form action={createActivityType} className="grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 sm:grid-cols-4">
        <input name="name" className="field sm:col-span-2" placeholder="Pickleball, Ruck, Yoga" required />
        <select name="category" className="field">
          {activityCategories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <input name="defaultUnit" className="field" placeholder="Default unit" />
        <div className="sm:col-span-4">
          <SubmitButton>Add type</SubmitButton>
        </div>
      </form>

      <div className="grid gap-3 sm:grid-cols-2">
        {types.map((type, index) => (
          <article key={type.id} className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{type.name}</h2>
                <p className="text-sm text-zinc-500">
                  {type.category}
                  {type.defaultUnit ? ` - ${type.defaultUnit}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <form action={moveActivityType}>
                  <input type="hidden" name="id" value={type.id} />
                  <input type="hidden" name="direction" value="up" />
                  <button type="submit" className="secondary-button" disabled={index === 0}>
                    Up
                  </button>
                </form>
                <form action={moveActivityType}>
                  <input type="hidden" name="id" value={type.id} />
                  <input type="hidden" name="direction" value="down" />
                  <button type="submit" className="secondary-button" disabled={index === types.length - 1}>
                    Down
                  </button>
                </form>
                <form action={toggleActivityType}>
                  <input type="hidden" name="id" value={type.id} />
                  <input type="hidden" name="isActive" value={(!type.isActive).toString()} />
                  <button type="submit" className="secondary-button">
                    {type.isActive ? "Active" : "Inactive"}
                  </button>
                </form>
                <form action={deleteActivityType}>
                  <input type="hidden" name="id" value={type.id} />
                  <button type="submit" className="secondary-button text-red-700">
                    Delete
                  </button>
                </form>
              </div>
            </div>

            <details className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--elevated-surface)] p-3">
              <summary className="cursor-pointer text-sm font-bold text-[var(--accent-secondary)]">Edit type</summary>
              <form action={updateActivityType} className="mt-3 space-y-4">
                <input type="hidden" name="id" value={type.id} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                    Name
                    <input name="name" className="field" defaultValue={type.name} required />
                  </label>
                  <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                    Category
                    <select name="category" className="field" defaultValue={type.category}>
                      {activityCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                    Default unit
                    <input name="defaultUnit" className="field" defaultValue={type.defaultUnit ?? ""} placeholder="miles, minutes" />
                  </label>
                </div>

                {type.category === "SPORT" || type.category === "ENDURANCE" || type.category === "CUSTOM" ? (
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-bold text-[var(--primary-text)]">Fields shown on Log Activity</legend>
                    <p className="text-xs text-[var(--muted-text)]">Activity name and date/time stay visible for every activity.</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {fieldsForCategory(type.category).map((field) => {
                        const selectedFields = resolveActivityFields(type.category, type.logFields);
                        return (
                          <label
                            key={`${type.id}-${field.key}`}
                            className="flex min-h-11 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-[var(--secondary-text)]"
                          >
                            <input
                              type="checkbox"
                              name="logFields"
                              value={field.key}
                              defaultChecked={selectedFields.includes(field.key)}
                              className="h-4 w-4 accent-[var(--accent)]"
                            />
                            {field.label}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ) : (
                  <p className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 text-sm text-[var(--secondary-text)]">
                    Lifting field setup uses the workout planner and will be handled separately.
                  </p>
                )}

                <SubmitButton>Save changes</SubmitButton>
              </form>
            </details>
          </article>
        ))}
      </div>
    </div>
  );
}
