"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { createTemplate, saveTemplateAsNew, updateTemplate } from "@/lib/actions";
import { ExerciseNameCombobox } from "@/components/exercise-name-combobox";

type PlannedSet = {
  targetReps: string;
  targetWeight: string;
  quantity: string;
};

type Exercise = {
  name: string;
  plannedReps: string;
  sets: PlannedSet[];
};

const emptySet = (targetReps = ""): PlannedSet => ({ targetReps, targetWeight: "", quantity: "1" });

export function TemplateBuilder({
  templateId,
  initialName = "",
  initialNotes = "",
  initialExercises,
  exerciseNames = [],
}: {
  templateId?: string;
  initialName?: string;
  initialNotes?: string;
  initialExercises?: Exercise[];
  exerciseNames?: string[];
}) {
  const [name, setName] = useState(initialName);
  const [notes, setNotes] = useState(initialNotes);
  const [expandedExerciseIndex, setExpandedExerciseIndex] = useState<number | null>(null);
  const [isSaveAsOpen, setIsSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState(initialName ? `${initialName} copy` : "");
  const [exercises, setExercises] = useState<Exercise[]>(
    initialExercises?.length
      ? initialExercises.map((exercise) => ({
          ...exercise,
          plannedReps: exercise.plannedReps || exercise.sets[0]?.targetReps || "",
        }))
      : [{ name: "", plannedReps: "", sets: [emptySet()] }],
  );

  const payload = {
    name,
    notes,
    exercises: exercises
      .filter((exercise) => exercise.name.trim())
      .map((exercise) => ({
        name: exercise.name,
        sets: exercise.sets.map((set) => ({
          targetReps: set.targetReps ? Number(set.targetReps) : null,
          targetWeight: set.targetWeight ? Number(set.targetWeight) : null,
          quantity: set.quantity ? Number(set.quantity) : 1,
        })),
      })),
  };
  const saveAsPayload = {
    ...payload,
    name: saveAsName.trim(),
  };

  function updateExercise(index: number, value: string) {
    setExercises((items) => items.map((item, i) => (i === index ? { ...item, name: value } : item)));
  }

  function updatePlannedReps(exerciseIndex: number, value: string) {
    setExercises((items) =>
      items.map((exercise, index) =>
        index === exerciseIndex
          ? {
              ...exercise,
              plannedReps: value,
              sets: exercise.sets.map((set) => ({ ...set, targetReps: value })),
            }
          : exercise,
      ),
    );
  }

  function updateSet(exerciseIndex: number, setIndex: number, key: keyof PlannedSet, value: string) {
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

  function resizeExerciseSets(exerciseIndex: number, value: string) {
    const count = value.trim() === "" ? 0 : Math.max(1, Math.min(20, Number(value) || 1));
    setExercises((items) =>
      items.map((exercise, index) => {
        if (index !== exerciseIndex) return exercise;
        if (exercise.sets.length === count) return exercise;

        return {
          ...exercise,
          sets:
            exercise.sets.length > count
              ? exercise.sets.slice(0, count)
              : [
                  ...exercise.sets,
                  ...Array.from({ length: count - exercise.sets.length }, () => emptySet(exercise.plannedReps)),
                ],
        };
      }),
    );
  }

  function ensureExerciseHasSet(exerciseIndex: number) {
    setExercises((items) =>
      items.map((exercise, index) =>
        index === exerciseIndex && exercise.sets.length === 0
          ? { ...exercise, sets: [emptySet(exercise.plannedReps)] }
          : exercise,
      ),
    );
  }

  function addExercise() {
    setExercises((items) => [...items, { name: "", plannedReps: "", sets: [emptySet()] }]);
    setExpandedExerciseIndex(null);
  }

  function removeExercise(exerciseIndex: number) {
    setExercises((items) => items.filter((_, index) => index !== exerciseIndex));
    setExpandedExerciseIndex(null);
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="mb-3">
          <p className="text-sm font-bold uppercase tracking-wide text-[var(--accent-secondary)]">Template plan</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
            Template name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="field"
              placeholder="Upper body A"
              required
            />
          </label>
          <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
            Notes
            <input value={notes} onChange={(event) => setNotes(event.target.value)} className="field" placeholder="Bench focus" />
          </label>
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {exercises.map((exercise, exerciseIndex) => {
          const isExpanded = expandedExerciseIndex === exerciseIndex;

          return (
            <section
              key={exerciseIndex}
              className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 ${
                isExpanded ? "md:col-span-2 xl:col-span-3" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button type="button" className="min-h-12 flex-1 text-left" onClick={() => setExpandedExerciseIndex(isExpanded ? null : exerciseIndex)}>
                  <span className="block text-base font-bold text-[var(--primary-text)]">
                    {exercise.name.trim() || `Exercise ${exerciseIndex + 1}`}
                  </span>
                  <span className="mt-1 block text-sm text-[var(--secondary-text)]">
                    {exercise.sets.length} planned sets
                    {exercise.plannedReps ? ` - ${exercise.plannedReps} reps` : ""}
                  </span>
                </button>
                <button type="button" title="Remove exercise" onClick={() => removeExercise(exerciseIndex)} className="icon-button self-start">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {isExpanded ? (
                <div className="mt-3 space-y-3">
                  <ExerciseNameCombobox
                    value={exercise.name}
                    onChange={(value) => updateExercise(exerciseIndex, value)}
                    exerciseNames={exerciseNames}
                    placeholder="Exercise name"
                  />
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
                                  i === exerciseIndex ? { ...item, sets: item.sets.filter((_, j) => j !== setIndex) } : item,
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
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExercises((items) =>
                          items.map((item, i) =>
                            i === exerciseIndex ? { ...item, sets: [...item.sets, emptySet(item.plannedReps)] } : item,
                          ),
                        )
                      }
                      className="secondary-button"
                    >
                      <Plus className="h-4 w-4" /> Add set
                    </button>
                    <button type="button" className="secondary-button" onClick={() => setExpandedExerciseIndex(null)}>
                      Save Exercise Draft
                    </button>
                  </div>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <button type="button" onClick={addExercise} className="secondary-button">
          <Plus className="h-4 w-4" /> Add exercise
        </button>
        <form action={templateId ? updateTemplate : createTemplate}>
          {templateId ? <input type="hidden" name="id" value={templateId} /> : null}
          <input type="hidden" name="template" value={JSON.stringify(payload)} />
          <button type="submit" className="primary-button">
            {templateId ? "Update template" : "Create template"}
          </button>
        </form>
        {templateId ? (
          <button type="button" className="secondary-button" onClick={() => setIsSaveAsOpen(true)}>
            Save template as new
          </button>
        ) : null}
      </div>

      {isSaveAsOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/60 p-3 sm:place-items-center">
          <div className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--primary-text)]">Save template as new</h2>
                <p className="mt-1 text-sm text-[var(--secondary-text)]">Create a separate template from your current edits.</p>
              </div>
              <button type="button" className="secondary-button" onClick={() => setIsSaveAsOpen(false)}>
                Cancel
              </button>
            </div>
            <form action={saveTemplateAsNew} className="mt-4 space-y-4">
              <input type="hidden" name="template" value={JSON.stringify(saveAsPayload)} />
              <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                New template name
                <input
                  value={saveAsName}
                  onChange={(event) => setSaveAsName(event.target.value)}
                  className="field"
                  placeholder="Upper body A copy"
                  required
                />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className="secondary-button" onClick={() => setIsSaveAsOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  Save new template
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
