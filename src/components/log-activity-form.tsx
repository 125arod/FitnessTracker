"use client";

import { Plus, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { createManualWorkout, logActivity, startTemplateSession } from "@/lib/actions";
import { SubmitButton } from "@/components/submit-button";

type ActivityTypeOption = {
  id: string;
  name: string;
  category: string;
  defaultUnit: string | null;
};

type TemplateOption = {
  id: string;
  name: string;
  notes: string | null;
};

type WorkoutSet = {
  actualReps: string;
  actualWeight: string;
  quantity: string;
  setRating: string;
  failureReached: boolean;
  notes: string;
};

type WorkoutExercise = {
  name: string;
  sets: WorkoutSet[];
};

const emptySet = (): WorkoutSet => ({
  actualReps: "",
  actualWeight: "",
  quantity: "1",
  setRating: "",
  failureReached: false,
  notes: "",
});

export function LogActivityForm({
  activityTypes,
  templates,
  exerciseNames,
}: {
  activityTypes: ActivityTypeOption[];
  templates: TemplateOption[];
  exerciseNames: string[];
}) {
  const [activityTypeId, setActivityTypeId] = useState(activityTypes[0]?.id ?? "");
  const selectedType = activityTypes.find((type) => type.id === activityTypeId);

  if (!selectedType) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
        Add an activity type before logging.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <label className="grid gap-1 text-sm font-medium text-zinc-700">
        Activity type
        <select value={activityTypeId} onChange={(event) => setActivityTypeId(event.target.value)} className="field">
          {activityTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name} - {type.category}
            </option>
          ))}
        </select>
      </label>

      {selectedType.category === "LIFTING" ? (
        <LiftingLog activityType={selectedType} templates={templates} exerciseNames={exerciseNames} />
      ) : (
        <StandardLog activityType={selectedType} />
      )}
    </div>
  );
}

function StandardLog({ activityType }: { activityType: ActivityTypeOption }) {
  return (
    <form action={logActivity} className="space-y-4 rounded-lg border border-zinc-200 bg-white p-4">
      <input type="hidden" name="activityTypeId" value={activityType.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium text-zinc-700">
          Activity name
          <input name="name" className="field" placeholder="Game vs Grizzlies, tempo run, evening walk" required />
        </label>
        <label className="grid gap-1 text-sm font-medium text-zinc-700">
          Date and time
          <input name="occurredAt" type="datetime-local" className="field" required />
        </label>
      </div>

      {activityType.category === "ENDURANCE" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="distance" inputMode="decimal" className="field" placeholder="Distance" />
          <input name="durationMinutes" inputMode="numeric" className="field" placeholder="Time in minutes" />
          <select name="intensity" className="field" defaultValue="">
            <option value="">Intensity</option>
            <option value="Easy">Easy</option>
            <option value="Moderate">Moderate</option>
            <option value="Hard">Hard</option>
            <option value="Max effort">Max effort</option>
          </select>
          <input name="calories" inputMode="numeric" className="field" placeholder="Calories optional" />
        </div>
      ) : null}

      {activityType.category === "SPORT" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="durationMinutes" inputMode="numeric" className="field" placeholder="Minutes" />
          <input name="calories" inputMode="numeric" className="field" placeholder="Calories optional" />
          <input name="sportOpponent" className="field" placeholder="Opponent" />
          <input name="sportLocation" className="field" placeholder="Location" />
          <input name="sportResult" className="field" placeholder="Result" />
          <div className="grid grid-cols-2 gap-2">
            <input name="sportScoreFor" inputMode="numeric" className="field" placeholder="Score for" />
            <input name="sportScoreAgainst" inputMode="numeric" className="field" placeholder="Against" />
          </div>
        </div>
      ) : null}

      {activityType.category === "CUSTOM" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="durationMinutes" inputMode="numeric" className="field" placeholder="Minutes" />
          <input name="quantity" inputMode="decimal" className="field" placeholder={activityType.defaultUnit ?? "Quantity"} />
          <input name="distance" inputMode="decimal" className="field" placeholder="Distance optional" />
          <input name="calories" inputMode="numeric" className="field" placeholder="Calories optional" />
        </div>
      ) : null}

      <label className="grid gap-1 text-sm font-medium text-zinc-700">
        Notes
        <textarea name="notes" className="field min-h-28" placeholder="How did it go?" />
      </label>
      <SubmitButton>Save activity</SubmitButton>
    </form>
  );
}

function LiftingLog({
  activityType,
  templates,
  exerciseNames,
}: {
  activityType: ActivityTypeOption;
  templates: TemplateOption[];
  exerciseNames: string[];
}) {
  const payloadRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [occurredAt, setOccurredAt] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [calories, setCalories] = useState("");
  const [liftRating, setLiftRating] = useState("");
  const [notes, setNotes] = useState("");
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(true);
  const [exercises, setExercises] = useState<WorkoutExercise[]>([
    { name: "", sets: [emptySet(), emptySet(), emptySet()] },
  ]);

  const payload = useMemo(
    () => ({
      activityTypeId: activityType.id,
      name,
      occurredAt,
      durationMinutes,
      calories,
      liftRating: liftRating ? Number(liftRating) : null,
      notes,
      saveAsTemplate,
      exercises: exercises
        .filter((exercise) => exercise.name.trim())
        .map((exercise) => ({
          name: exercise.name,
          sets: exercise.sets.map((set) => ({
            targetReps: null,
            targetWeight: null,
            actualReps: numberOrNull(set.actualReps),
            actualWeight: numberOrNull(set.actualWeight),
            quantity: numberOrNull(set.quantity) ?? 1,
            setRating: set.setRating ? Number(set.setRating) : null,
            failureReached: set.failureReached,
            notes: set.notes,
          })),
        })),
    }),
    [activityType.id, calories, durationMinutes, exercises, liftRating, name, notes, occurredAt, saveAsTemplate],
  );

  function preparePayload() {
    if (payloadRef.current) {
      payloadRef.current.value = JSON.stringify(payload);
    }
  }

  function updateExercise(index: number, value: string) {
    setExercises((items) => items.map((item, i) => (i === index ? { ...item, name: value } : item)));
  }

  function updateSet(exerciseIndex: number, setIndex: number, key: keyof WorkoutSet, value: string | boolean) {
    setExercises((items) =>
      items.map((exercise, i) =>
        i === exerciseIndex
          ? {
              ...exercise,
              sets: exercise.sets.map((set, j) => (j === setIndex ? { ...set, [key]: value } : set)),
            }
          : exercise,
      ),
    );
  }

  return (
    <div className="space-y-4">
      <datalist id="exercise-name-options">
        {exerciseNames.map((exerciseName) => (
          <option key={exerciseName} value={exerciseName} />
        ))}
      </datalist>
      <section className="rounded-lg border border-zinc-200 bg-white p-4">
        <button
          type="button"
          onClick={() => setTemplatesOpen((value) => !value)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="text-lg font-semibold">Start from template</span>
          <span className="text-sm font-semibold text-zinc-500">{templatesOpen ? "Hide" : "Show"}</span>
        </button>
        {templatesOpen ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {templates.map((template) => (
              <form key={template.id} action={startTemplateSession} className="rounded-md bg-zinc-50 p-3">
                <input type="hidden" name="templateId" value={template.id} />
                <p className="font-semibold">{template.name}</p>
                {template.notes ? <p className="mt-1 text-sm text-zinc-500">{template.notes}</p> : null}
                <button className="secondary-button mt-3" type="submit">
                  Start
                </button>
              </form>
            ))}
            {templates.length === 0 ? <p className="text-sm text-zinc-500">No templates yet.</p> : null}
          </div>
        ) : null}
      </section>

      <form action={createManualWorkout} onSubmit={preparePayload} className="space-y-4 rounded-lg border border-zinc-200 bg-white p-4">
        <input ref={payloadRef} type="hidden" name="workout" />
        <div className="grid gap-3 sm:grid-cols-2">
          <input value={name} onChange={(event) => setName(event.target.value)} className="field" placeholder="Workout name" required />
          <input
            value={occurredAt}
            onChange={(event) => setOccurredAt(event.target.value)}
            type="datetime-local"
            className="field"
            required
          />
          <input value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} className="field" placeholder="Minutes" />
          <input value={calories} onChange={(event) => setCalories(event.target.value)} className="field" placeholder="Calories optional" />
          <select value={liftRating} onChange={(event) => setLiftRating(event.target.value)} className="field">
            <option value="">Lift rating</option>
            <option value="1">1 star</option>
            <option value="2">2 stars</option>
            <option value="3">3 stars</option>
          </select>
        </div>

        <div className="space-y-3">
          {exercises.map((exercise, exerciseIndex) => (
            <div key={exerciseIndex} className="rounded-md border border-zinc-200 p-3">
              <div className="mb-3 flex gap-2">
                <input
                  value={exercise.name}
                  onChange={(event) => updateExercise(exerciseIndex, event.target.value)}
                  className="field"
                  placeholder="Exercise name"
                  list="exercise-name-options"
                  required
                />
                <button
                  type="button"
                  title="Remove exercise"
                  onClick={() => setExercises((items) => items.filter((_, i) => i !== exerciseIndex))}
                  className="icon-button"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2">
                {exercise.sets.map((set, setIndex) => (
                  <div key={setIndex} className="grid grid-cols-[2rem_1fr_1fr_1fr_1fr_auto_auto] items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-500">{setIndex + 1}</span>
                    <input
                      value={set.actualReps}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, "actualReps", event.target.value)}
                      className="field"
                      inputMode="numeric"
                      placeholder="Reps"
                    />
                    <input
                      value={set.actualWeight}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, "actualWeight", event.target.value)}
                      className="field"
                      inputMode="decimal"
                      placeholder="Weight"
                    />
                    <input
                      value={set.quantity}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, "quantity", event.target.value)}
                      className="field"
                      inputMode="numeric"
                      placeholder="Qty"
                    />
                    <select
                      value={set.setRating}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, "setRating", event.target.value)}
                      className="field"
                    >
                      <option value="">Set rating</option>
                      <option value="1">1 - lighter</option>
                      <option value="2">2 - hold</option>
                      <option value="3">3 - heavier</option>
                    </select>
                    <label className="flex items-center gap-2 text-sm font-medium text-zinc-700">
                      <input
                        type="checkbox"
                        checked={set.failureReached}
                        onChange={(event) => updateSet(exerciseIndex, setIndex, "failureReached", event.target.checked)}
                      />
                      Fail
                    </label>
                    <button
                      type="button"
                      title="Remove set"
                      onClick={() =>
                        setExercises((items) =>
                          items.map((item, i) =>
                            i === exerciseIndex
                              ? { ...item, sets: item.sets.filter((_, j) => j !== setIndex) }
                              : item,
                          ),
                        )
                      }
                      className="icon-button"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <input
                      value={set.notes}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, "notes", event.target.value)}
                      className="field col-span-full"
                      placeholder="Set notes"
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setExercises((items) =>
                    items.map((item, i) =>
                      i === exerciseIndex ? { ...item, sets: [...item.sets, emptySet()] } : item,
                    ),
                  )
                }
                className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-zinc-700"
              >
                <Plus className="h-4 w-4" /> Add set
              </button>
            </div>
          ))}
        </div>

        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="field min-h-24"
          placeholder="Workout notes"
        />
        <label className="flex items-center gap-2 text-sm font-medium text-zinc-700">
          <input type="checkbox" checked={saveAsTemplate} onChange={(event) => setSaveAsTemplate(event.target.checked)} />
          Save this workout as a template
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setExercises((items) => [...items, { name: "", sets: [emptySet(), emptySet(), emptySet()] }])}
            className="secondary-button"
          >
            <Plus className="h-4 w-4" /> Add exercise
          </button>
          <SubmitButton>Save workout</SubmitButton>
        </div>
      </form>
    </div>
  );
}

function numberOrNull(value: string) {
  const trimmed = value.trim();
  const number = Number(trimmed);
  return trimmed === "" || !Number.isFinite(number) ? null : number;
}
