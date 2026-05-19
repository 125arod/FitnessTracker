"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { createTemplate, updateTemplate } from "@/lib/actions";
import { SubmitButton } from "@/components/submit-button";

type PlannedSet = {
  targetReps: string;
  targetWeight: string;
  quantity: string;
};

type Exercise = {
  name: string;
  sets: PlannedSet[];
};

const emptySet = (): PlannedSet => ({ targetReps: "", targetWeight: "", quantity: "1" });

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
  const [exercises, setExercises] = useState<Exercise[]>(
    initialExercises ?? [{ name: "", sets: [emptySet(), emptySet(), emptySet()] }],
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

  function updateExercise(index: number, value: string) {
    setExercises((items) => items.map((item, i) => (i === index ? { ...item, name: value } : item)));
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

  return (
    <form action={templateId ? updateTemplate : createTemplate} className="space-y-4 rounded-lg border border-zinc-200 bg-white p-4">
      {templateId ? <input type="hidden" name="id" value={templateId} /> : null}
      <input type="hidden" name="template" value={JSON.stringify(payload)} />
      <datalist id="exercise-name-options">
        {exerciseNames.map((exerciseName) => (
          <option key={exerciseName} value={exerciseName} />
        ))}
      </datalist>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium text-zinc-700">
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="field"
            placeholder="Upper body A"
            required
          />
        </label>
        <label className="grid gap-1 text-sm font-medium text-zinc-700">
          Notes
          <input
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className="field"
            placeholder="Bench focus"
          />
        </label>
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
                <div key={setIndex} className="rounded-md bg-zinc-50 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-zinc-500">Set {setIndex + 1}</span>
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
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      value={set.targetReps}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, "targetReps", event.target.value)}
                      className="field"
                      inputMode="numeric"
                      placeholder="Reps"
                    />
                    <input
                      value={set.targetWeight}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, "targetWeight", event.target.value)}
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
                  </div>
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

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setExercises((items) => [...items, { name: "", sets: [emptySet(), emptySet(), emptySet()] }])}
          className="secondary-button"
        >
          <Plus className="h-4 w-4" /> Add exercise
        </button>
        <SubmitButton>{templateId ? "Update template" : "Create template"}</SubmitButton>
      </div>
    </form>
  );
}
