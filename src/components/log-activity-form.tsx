"use client";

import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { createManualWorkout, planActivity, startTemplateSession } from "@/lib/actions";
import { resolveActivityFields, type ActivityFieldKey } from "@/lib/activity-fields";
import { DateTimePicker } from "@/components/date-time-picker";
import { ExerciseNameCombobox } from "@/components/exercise-name-combobox";

type ActivityTypeOption = {
  id: string;
  name: string;
  category: string;
  defaultUnit: string | null;
  logFields: string;
};

type TemplateOption = {
  id: string;
  name: string;
  notes: string | null;
  exercises: {
    name: string;
    orderIndex: number;
    sets: { targetReps: number | null; targetWeight: number | null; quantity: number }[];
  }[];
};

type SavedWorkoutOption = {
  id: string;
  name: string;
  status: string;
  updatedAt: Date;
  exercises: { sets: { id: string }[] }[];
};

type SavedActivityOption = {
  id: string;
  name: string;
  status: string;
  updatedAt: Date;
  activityType: { name: string; category: string };
};

type WorkoutSet = {
  targetReps: string;
  targetWeight: string;
  quantity: string;
  notes: string;
};

type WorkoutExercise = {
  name: string;
  targetMuscleGroup: string;
  plannedReps: string;
  notes: string;
  sets: WorkoutSet[];
};

type LiftingActionType = "startOver" | "applyTemplate" | "save" | "saveAs";
type LiftingLogHandle = {
  runAction: (action: LiftingActionType) => void;
};

const emptySet = (): WorkoutSet => ({
  targetReps: "",
  targetWeight: "",
  quantity: "1",
  notes: "",
});

function todayAtNoon() {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function LogActivityForm({
  activityTypes,
  templates,
  exerciseNames,
  savedWorkouts,
  savedActivities,
}: {
  activityTypes: ActivityTypeOption[];
  templates: TemplateOption[];
  exerciseNames: string[];
  savedWorkouts: SavedWorkoutOption[];
  savedActivities: SavedActivityOption[];
}) {
  const [activityTypeId, setActivityTypeId] = useState(activityTypes[0]?.id ?? "");
  const [isActionOpen, setIsActionOpen] = useState(false);
  const liftingLogRef = useRef<LiftingLogHandle>(null);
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
      <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="grid gap-1 text-sm font-medium text-zinc-700">
          Activity type
          <select
            value={activityTypeId}
            onChange={(event) => {
              setActivityTypeId(event.target.value);
              setIsActionOpen(false);
            }}
            className="field"
          >
            {activityTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name} - {type.category}
              </option>
            ))}
          </select>
        </label>
        {selectedType.category === "LIFTING" ? (
          <div className="relative">
            <button type="button" className="primary-button w-full sm:w-auto" onClick={() => setIsActionOpen((open) => !open)}>
              Action
            </button>
            {isActionOpen ? (
              <div className="absolute right-0 z-30 mt-2 w-56 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 shadow-xl">
                {[
                  ["startOver", "Start over"],
                  ["applyTemplate", "Apply template"],
                  ["save", "Save"],
                  ["saveAs", "Save As"],
                ].map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    className="block w-full rounded-md px-3 py-2 text-left text-sm font-semibold text-[var(--primary-text)] hover:bg-[var(--elevated-surface)]"
                    onClick={() => {
                      liftingLogRef.current?.runAction(type as LiftingActionType);
                      setIsActionOpen(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {selectedType.category === "LIFTING" ? (
        <LiftingLog
          ref={liftingLogRef}
          activityType={selectedType}
          templates={templates}
          exerciseNames={exerciseNames}
          savedWorkouts={savedWorkouts}
          savedActivities={savedActivities}
        />
      ) : (
        <StandardLog activityType={selectedType} />
      )}
    </div>
  );
}

function StandardLog({ activityType }: { activityType: ActivityTypeOption }) {
  const [occurredAt, setOccurredAt] = useState(todayAtNoon);
  const enabledFields = resolveActivityFields(activityType.category, activityType.logFields);
  const hasField = (field: ActivityFieldKey) => enabledFields.includes(field);
  const hasSportDetails =
    hasField("sportOpponent") ||
    hasField("sportLocation") ||
    hasField("sportGoals") ||
    hasField("sportAssists") ||
    hasField("sportPoints") ||
    hasField("sportScoreFor") ||
    hasField("sportScoreAgainst");

  return (
    <form action={planActivity} onKeyDown={preventImplicitEnterSubmit} className="space-y-4 rounded-lg border border-zinc-200 bg-white p-4">
      <input type="hidden" name="activityTypeId" value={activityType.id} />
      <p className="text-sm font-semibold text-zinc-500">Plan {activityType.category.toLowerCase()} activity</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium text-zinc-700">
          Activity name
          <input name="name" className="field" placeholder="Game vs Grizzlies, tempo run, evening walk" required />
        </label>
        <DateTimePicker name="occurredAt" value={occurredAt} onChange={setOccurredAt} required />
        {hasField("durationMinutes") ? (
          <input name="durationMinutes" inputMode="decimal" className="field" placeholder="Duration, 12 or 12:30" />
        ) : null}
        {hasField("calories") ? <input name="calories" inputMode="numeric" className="field" placeholder="Calories optional" /> : null}
      </div>

      {activityType.category === "ENDURANCE" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {hasField("distance") ? <input name="distance" inputMode="decimal" className="field" placeholder="Expected distance" /> : null}
          {hasField("intensity") ? <IntensitySelect label="Expected intensity" /> : null}
        </div>
      ) : null}

      {activityType.category === "SPORT" ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {hasField("intensity") ? <IntensitySelect label="Intensity" /> : null}
          </div>
          {hasSportDetails ? (
            <details className="rounded-lg border border-[var(--border)] bg-[var(--elevated-surface)] p-3">
              <summary className="cursor-pointer text-sm font-bold text-[var(--accent-secondary)]">Add more details</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {hasField("sportOpponent") ? <input name="sportOpponent" className="field" placeholder="Opponent" /> : null}
                {hasField("sportLocation") ? <input name="sportLocation" className="field" placeholder="Location" /> : null}
                {hasField("sportGoals") ? <input name="sportGoals" inputMode="numeric" className="field" placeholder="Goals" /> : null}
                {hasField("sportAssists") ? <input name="sportAssists" inputMode="numeric" className="field" placeholder="Assists" /> : null}
                {hasField("sportPoints") ? <input name="sportPoints" inputMode="numeric" className="field" placeholder="Points" /> : null}
                {hasField("sportScoreFor") ? <input name="sportScoreFor" inputMode="numeric" className="field" placeholder="Points for" /> : null}
                {hasField("sportScoreAgainst") ? <input name="sportScoreAgainst" inputMode="numeric" className="field" placeholder="Points against" /> : null}
              </div>
            </details>
          ) : null}
        </div>
      ) : null}

      {activityType.category === "CUSTOM" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {hasField("quantity") ? <input name="quantity" inputMode="decimal" className="field" placeholder={activityType.defaultUnit ?? "Quantity"} /> : null}
          {hasField("distance") ? <input name="distance" inputMode="decimal" className="field" placeholder="Distance optional" /> : null}
        </div>
      ) : null}

      {hasField("notes") ? (
        <label className="grid gap-1 text-sm font-medium text-zinc-700">
          Notes
          <textarea name="notes" className="field min-h-28" placeholder="How did it go?" />
        </label>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" name="activityAction" value="save" className="secondary-button">
          Save for Later
        </button>
        <button type="submit" name="activityAction" value="start" className="primary-button">
          Start Activity
        </button>
      </div>
    </form>
  );
}

function IntensitySelect({ label }: { label: string }) {
  return (
    <select name="intensity" className="field" defaultValue="">
      <option value="">{label}</option>
      <option value="Easy">Easy</option>
      <option value="Moderate">Moderate</option>
      <option value="Hard">Hard</option>
      <option value="Max effort">Max effort</option>
    </select>
  );
}

const LiftingLog = forwardRef<LiftingLogHandle, {
  activityType: ActivityTypeOption;
  templates: TemplateOption[];
  exerciseNames: string[];
  savedWorkouts: SavedWorkoutOption[];
  savedActivities: SavedActivityOption[];
}>(function LiftingLog({ activityType, templates, exerciseNames, savedWorkouts, savedActivities }, ref) {
  const payloadRef = useRef<HTMLInputElement>(null);
  const saveAsOverrideRef = useRef<string | null>(null);
  const [name, setName] = useState("");
  const [occurredAt, setOccurredAt] = useState(todayAtNoon);
  const [durationMinutes, setDurationMinutes] = useState("");
  const [calories, setCalories] = useState("");
  const [notes, setNotes] = useState("");
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isSaveAsOpen, setIsSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState("");
  const [expandedExerciseIndex, setExpandedExerciseIndex] = useState<number | null>(null);
  const [exercises, setExercises] = useState<WorkoutExercise[]>([
    { name: "", targetMuscleGroup: "", plannedReps: "", notes: "", sets: [emptySet()] },
  ]);

  const payload = useMemo(
    () => ({
      activityTypeId: activityType.id,
      name,
      occurredAt,
      durationMinutes,
      calories,
      liftRating: null,
      notes,
      saveAsTemplate,
      exercises: exercises
        .filter((exercise) => exercise.name.trim())
        .map((exercise) => ({
          name: exercise.name,
          targetMuscleGroup: exercise.targetMuscleGroup,
          notes: exercise.notes,
          sets: exercise.sets.map((set) => ({
            targetReps: numberOrNull(set.targetReps),
            targetWeight: numberOrNull(set.targetWeight),
            actualReps: null,
            actualWeight: null,
            quantity: numberOrNull(set.quantity) ?? 1,
            setRating: null,
            failureReached: false,
            notes: set.notes,
          })),
        })),
    }),
    [activityType.id, calories, durationMinutes, exercises, name, notes, occurredAt, saveAsTemplate],
  );

  function preparePayload(event: React.FormEvent<HTMLFormElement>) {
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;

    if (submitter?.name !== "workoutAction") {
      event.preventDefault();
      return;
    }

    if (payloadRef.current) {
      const fallbackName = payload.exercises[0]?.name || "Saved lifting workout";
      const submittedName = saveAsOverrideRef.current ?? payload.name.trim();
      payloadRef.current.value = JSON.stringify({
        ...payload,
        name: submittedName || fallbackName,
      });
    }

    saveAsOverrideRef.current = null;
  }

  function updateExercise(index: number, value: string) {
    setExercises((items) => items.map((item, i) => (i === index ? { ...item, name: value } : item)));
  }

  function updateExerciseField(index: number, key: "targetMuscleGroup" | "notes", value: string) {
    setExercises((items) => updateExerciseFieldValue(items, index, key, value));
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

  function startOver() {
    setName("");
    setOccurredAt(todayAtNoon());
    setDurationMinutes("");
    setCalories("");
    setNotes("");
    setSaveAsTemplate(false);
    setSaveAsName("");
    setExpandedExerciseIndex(null);
    setExercises([{ name: "", targetMuscleGroup: "", plannedReps: "", notes: "", sets: [emptySet()] }]);
  }

  function applyTemplate(template: TemplateOption) {
    setName(template.name);
    setNotes(template.notes ?? "");
    setExercises(
      template.exercises.map((exercise) => ({
        name: exercise.name,
        targetMuscleGroup: "",
        plannedReps: exercise.sets[0]?.targetReps?.toString() ?? "",
        notes: "",
        sets: exercise.sets.map((set) => ({
          targetReps: set.targetReps?.toString() ?? "",
          targetWeight: set.targetWeight?.toString() ?? "",
          quantity: set.quantity?.toString() ?? "1",
          notes: "",
        })),
      })),
    );
    setExpandedExerciseIndex(null);
    setIsTemplateModalOpen(false);
  }

  function resizeExerciseSets(exerciseIndex: number, value: string) {
    const count = value.trim() === "" ? 0 : Math.max(1, Math.min(20, Number(value) || 1));
    setExercises((items) =>
      items.map((exercise, index) => {
        if (index !== exerciseIndex) {
          return exercise;
        }

        if (exercise.sets.length === count) {
          return exercise;
        }

        return {
          ...exercise,
          sets:
            exercise.sets.length > count
              ? exercise.sets.slice(0, count)
              : [
                  ...exercise.sets,
                  ...Array.from({ length: count - exercise.sets.length }, () => ({
                    ...emptySet(),
                    targetReps: exercise.plannedReps,
                  })),
                ],
        };
      }),
    );
  }

  function ensureExerciseHasSet(exerciseIndex: number) {
    setExercises((items) =>
      items.map((exercise, index) =>
        index === exerciseIndex && exercise.sets.length === 0
          ? { ...exercise, sets: [{ ...emptySet(), targetReps: exercise.plannedReps }] }
          : exercise,
      ),
    );
  }

  function updatePlannedReps(exerciseIndex: number, value: string) {
    setExercises((items) => updateExercisePlannedReps(items, exerciseIndex, value));
  }

  function toggleExercise(exerciseIndex: number) {
    setExpandedExerciseIndex((current) => (current === exerciseIndex ? null : exerciseIndex));
  }

  function saveAs() {
    const trimmed = saveAsName.trim();

    if (!trimmed) {
      return;
    }

    saveAsOverrideRef.current = trimmed;
    setName(trimmed);
    setIsSaveAsOpen(false);
    window.setTimeout(() => {
      const button = document.querySelector<HTMLButtonElement>("[data-save-workout-button='true']");
      button?.click();
    }, 0);
  }

  useImperativeHandle(ref, () => ({
    runAction(action) {
      if (action === "startOver") {
        startOver();
      } else if (action === "applyTemplate") {
        setIsTemplateModalOpen(true);
      } else if (action === "save") {
        const button = document.querySelector<HTMLButtonElement>("[data-save-workout-button='true']");
        button?.click();
      } else if (action === "saveAs") {
        setIsSaveAsOpen(true);
      }
    },
  }));

  return (
    <div className="space-y-4">
      <form
        action={createManualWorkout}
        onSubmit={preparePayload}
        onKeyDown={preventImplicitEnterSubmit}
        className="space-y-4"
      >
        <input ref={payloadRef} type="hidden" name="workout" />

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-3">
            <p className="text-sm font-bold uppercase tracking-wide text-[var(--accent-secondary)]">Workout plan</p>
          </div>
          <div className="grid gap-3">
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Workout name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="field"
                placeholder="Upper body, legs, full body"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <DateTimePicker value={occurredAt} onChange={setOccurredAt} label="Date & Time" required />
              <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                Duration
                <input
                  value={durationMinutes}
                  onChange={(event) => setDurationMinutes(event.target.value)}
                  className="field"
                  inputMode="decimal"
                  placeholder="12 or 12:30"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                Calories optional
                <input
                  value={calories}
                  onChange={(event) => setCalories(event.target.value)}
                  className="field"
                  inputMode="numeric"
                  placeholder="Optional"
                />
              </label>
            </div>
          </div>
        </section>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {exercises.map((exercise, exerciseIndex) => (
            <section
              key={exerciseIndex}
              className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 ${
                expandedExerciseIndex === exerciseIndex ? "md:col-span-2 xl:col-span-3" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button type="button" className="min-h-12 flex-1 text-left" onClick={() => toggleExercise(exerciseIndex)}>
                  <span className="block text-base font-bold text-[var(--primary-text)]">
                    {exercise.name.trim() || `Exercise ${exerciseIndex + 1}`}
                  </span>
                  <span className="mt-1 block text-sm text-[var(--secondary-text)]">
                    {exercise.sets.length} planned sets
                    {exercise.targetMuscleGroup ? ` - ${exercise.targetMuscleGroup}` : ""}
                  </span>
                </button>
                <button
                  type="button"
                  title="Remove exercise"
                  onClick={() => setExercises((items) => items.filter((_, i) => i !== exerciseIndex))}
                  className="icon-button self-end"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {expandedExerciseIndex === exerciseIndex ? (
                <div className="mt-3 space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <ExerciseNameCombobox
                      value={exercise.name}
                      onChange={(value) => updateExercise(exerciseIndex, value)}
                      exerciseNames={exerciseNames}
                      placeholder="Bench press, squat, curls"
                    />
                    <label className="grid gap-1 text-sm font-medium text-zinc-700">
                      Target muscle group
                      <input
                        value={exercise.targetMuscleGroup}
                        onChange={(event) => updateExerciseField(exerciseIndex, "targetMuscleGroup", event.target.value)}
                        className="field"
                        placeholder="Chest, legs, back"
                      />
                    </label>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                      Planned sets
                      <input
                        value={exercise.sets.length || ""}
                        onChange={(event) => resizeExerciseSets(exerciseIndex, event.target.value)}
                        onBlur={() => ensureExerciseHasSet(exerciseIndex)}
                        className="field"
                        inputMode="numeric"
                      />
                    </label>
                    <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                      Planned reps
                      <input
                        value={exercise.plannedReps}
                        onChange={(event) => updatePlannedReps(exerciseIndex, event.target.value)}
                        className="field"
                        inputMode="numeric"
                        placeholder="Expected reps"
                      />
                    </label>
                  </div>
                  <div className="space-y-2">
                    {exercise.sets.map((set, setIndex) => (
                      <div key={setIndex} className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-[var(--accent-secondary)]">Set {setIndex + 1}</p>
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
                            className="set-delete-button"
                          >
                            X
                          </button>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-[110px_1fr]">
                          <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                            <p className="text-[11px] font-bold uppercase text-[var(--muted-text)]">Expected</p>
                            <p className="text-sm font-bold text-[var(--primary-text)]">{set.targetReps || "Not set"} reps</p>
                          </div>
                          <input
                            value={set.targetWeight}
                            onChange={(event) => updateSet(exerciseIndex, setIndex, "targetWeight", event.target.value)}
                            className="field"
                            inputMode="decimal"
                            placeholder="Target weight"
                          />
                        </div>
                        <input
                          value={set.notes}
                          onChange={(event) => updateSet(exerciseIndex, setIndex, "notes", event.target.value)}
                          className="field mt-2"
                          placeholder="Set notes"
                        />
                      </div>
                    ))}
                  </div>
                  <input
                    value={exercise.notes}
                    onChange={(event) => updateExerciseField(exerciseIndex, "notes", event.target.value)}
                    className="field"
                    placeholder="Exercise notes"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="secondary-button" onClick={() => toggleExercise(exerciseIndex)}>
                      Save Exercise Draft
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExercises((items) =>
                          items.map((item, i) =>
                            i === exerciseIndex
                              ? { ...item, sets: [...item.sets, { ...emptySet(), targetReps: item.plannedReps }] }
                              : item,
                          ),
                        )
                      }
                      className="secondary-button"
                    >
                      <Plus className="h-4 w-4" /> Add set
                    </button>
                  </div>
                </div>
              ) : null}
            </section>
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
            onClick={() => {
              setExercises((items) => [...items, { name: "", targetMuscleGroup: "", plannedReps: "", notes: "", sets: [emptySet()] }]);
              setExpandedExerciseIndex(null);
            }}
            className="secondary-button"
          >
            <Plus className="h-4 w-4" /> Add exercise
          </button>
          <button type="submit" name="workoutAction" value="start" className="primary-button">
            Start Workout Now
          </button>
          <button type="submit" name="workoutAction" value="save" className="secondary-button" data-save-workout-button="true" formNoValidate>
            Save for later
          </button>
        </div>

        {isTemplateModalOpen ? (
          <div className="fixed inset-0 z-50 grid place-items-end bg-black/60 p-3 sm:place-items-center">
            <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[var(--primary-text)]">Apply template</h2>
                  <p className="mt-1 text-sm text-[var(--secondary-text)]">Choose a lifting template to fill this draft.</p>
                </div>
                <button type="button" className="secondary-button" onClick={() => setIsTemplateModalOpen(false)}>
                  Cancel
                </button>
              </div>
              <div className="mt-4 grid gap-2">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => applyTemplate(template)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--elevated-surface)] p-3 text-left hover:border-[var(--accent)]"
                  >
                    <span className="block font-semibold text-[var(--primary-text)]">{template.name}</span>
                    <span className="mt-1 block text-sm text-[var(--secondary-text)]">
                      {template.exercises.length} exercises
                      {template.notes ? ` - ${template.notes}` : ""}
                    </span>
                  </button>
                ))}
                {templates.length === 0 ? <p className="text-sm text-[var(--secondary-text)]">No templates yet.</p> : null}
              </div>
            </div>
          </div>
        ) : null}

        {isSaveAsOpen ? (
          <div className="fixed inset-0 z-50 grid place-items-end bg-black/60 p-3 sm:place-items-center">
            <div className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="text-lg font-bold text-[var(--primary-text)]">Save As</h2>
              <p className="mt-1 text-sm text-[var(--secondary-text)]">Name this pending workout before saving it for later.</p>
              <label className="mt-4 grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                Workout name
                <input
                  value={saveAsName}
                  onChange={(event) => setSaveAsName(event.target.value)}
                  className="field"
                  placeholder="Workout name"
                  autoFocus
                />
              </label>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="primary-button" onClick={saveAs}>
                  Save
                </button>
                <button type="button" className="secondary-button" onClick={() => setIsSaveAsOpen(false)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </form>

      <section className="rounded-lg border border-zinc-200 bg-white p-4">
        <details>
          <summary className="min-h-12 cursor-pointer rounded-md px-1 py-2 text-lg font-semibold marker:text-zinc-500">
            Start from template
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {templates.map((template) => (
              <form key={template.id} action={startTemplateSession} className="rounded-md bg-zinc-50 p-3">
                <input type="hidden" name="templateId" value={template.id} />
                <p className="font-semibold">{template.name}</p>
                {template.notes ? <p className="mt-1 text-sm text-zinc-500">{template.notes}</p> : null}
                <button className="secondary-button mt-3" type="submit">
                  Start Workout Now
                </button>
              </form>
            ))}
            {templates.length === 0 ? <p className="text-sm text-zinc-500">No templates yet.</p> : null}
          </div>
        </details>
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white p-4">
        <details>
          <summary className="min-h-12 cursor-pointer rounded-md px-1 py-2 text-lg font-semibold marker:text-zinc-500">
            Pending plans
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {savedWorkouts.map((workout) => (
              <div key={workout.id} className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] p-3">
                <p className="font-semibold text-[var(--primary-text)]">{workout.name}</p>
                <p className="mt-1 text-sm text-[var(--secondary-text)]">
                  {workout.exercises.length} exercises planned - {workout.status === "IN_PROGRESS" ? "In progress" : "Pending"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/sessions/${workout.id}?edit=1`} className="secondary-button">
                    Edit plan
                  </Link>
                  <Link href={`/sessions/${workout.id}`} className="primary-button">
                    Start
                  </Link>
                </div>
              </div>
            ))}
            {savedActivities.map((activity) => (
              <div key={activity.id} className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] p-3">
                <p className="font-semibold text-[var(--primary-text)]">{activity.name || activity.activityType.name}</p>
                <p className="mt-1 text-sm text-[var(--secondary-text)]">
                  {activity.activityType.name} - {activity.activityType.category} - Pending
                </p>
                <Link href={`/activities/${activity.id}`} className="primary-button mt-3">
                  Start
                </Link>
              </div>
            ))}
            {savedWorkouts.length === 0 && savedActivities.length === 0 ? (
              <p className="text-sm text-zinc-500">No pending plans yet.</p>
            ) : null}
          </div>
        </details>
      </section>
    </div>
  );
});

function preventImplicitEnterSubmit(event: React.KeyboardEvent<HTMLFormElement>) {
  const target = event.target as HTMLElement;

  if (event.key === "Enter" && target.tagName !== "TEXTAREA") {
    event.preventDefault();
  }
}

function updateExerciseFieldValue<T extends keyof WorkoutExercise>(
  exercises: WorkoutExercise[],
  index: number,
  key: T,
  value: WorkoutExercise[T],
) {
  return exercises.map((item, i) => (i === index ? { ...item, [key]: value } : item));
}

function updateExercisePlannedReps(exercises: WorkoutExercise[], index: number, value: string) {
  return exercises.map((item, i) =>
    i === index
      ? {
          ...item,
          plannedReps: value,
          sets: item.sets.map((set) => ({ ...set, targetReps: value })),
        }
      : item,
  );
}

function numberOrNull(value: string) {
  const trimmed = value.trim();
  const number = Number(trimmed);
  return trimmed === "" || !Number.isFinite(number) ? null : number;
}
