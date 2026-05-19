"use client";

import { completeWorkoutSession } from "@/lib/actions";
import { SubmitButton } from "@/components/submit-button";
import { useRef, useState } from "react";

type Session = {
  id: string;
  notes: string | null;
  exercises: {
    id: string;
    name: string;
    sets: {
      id: string;
      orderIndex: number;
      targetReps: number | null;
      targetWeight: number | null;
      actualReps: number | null;
      actualWeight: number | null;
      quantity: number;
      failureReached: boolean;
      setRating: number | null;
      notes: string | null;
    }[];
  }[];
};

export function SessionLogger({ session }: { session: Session }) {
  const payloadRef = useRef<HTMLInputElement>(null);
  const [liftRating, setLiftRating] = useState("");
  const [exercises, setExercises] = useState(session.exercises);
  const [setStatus, setSetStatus] = useState<Record<string, "hit" | "miss">>({});
  const [setFlash, setSetFlash] = useState<Record<string, "hit" | "miss" | undefined>>({});

  function chooseSetStatus(setId: string, status: "hit" | "miss") {
    setSetStatus((items) => ({ ...items, [setId]: status }));
    setSetFlash((items) => ({ ...items, [setId]: status }));
    window.setTimeout(() => {
      setSetFlash((items) => ({ ...items, [setId]: undefined }));
    }, 700);
  }

  function preparePayload(event: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const payload = {
      sessionId: session.id,
      notes: String(data.get("notes") ?? ""),
      durationMinutes: String(data.get("durationMinutes") ?? ""),
      calories: String(data.get("calories") ?? ""),
      liftRating: liftRating ? Number(liftRating) : null,
      exercises: exercises.map((exercise) => ({
        id: exercise.id,
        sets: exercise.sets.map((set) => ({
          id: set.id,
          actualReps:
            setStatus[set.id] === "hit"
              ? set.targetReps
              : numberOrNull(data.get(`reps:${exercise.id}:${set.id}`)),
          actualWeight:
            setStatus[set.id] === "hit"
              ? set.targetWeight
              : numberOrNull(data.get(`weight:${exercise.id}:${set.id}`)),
          quantity: numberOrNull(data.get(`quantity:${exercise.id}:${set.id}`)) ?? 1,
          setRating: numberOrNull(data.get(`rating:${exercise.id}:${set.id}`)),
          failureReached: setStatus[set.id] === "miss",
          notes: String(data.get(`notes:${exercise.id}:${set.id}`) ?? ""),
        })),
      })),
    };

    if (payloadRef.current) {
      payloadRef.current.value = JSON.stringify(payload);
    }
  }

  return (
    <form action={completeWorkoutSession} onSubmit={preparePayload} className="space-y-4">
      <input ref={payloadRef} type="hidden" name="session" />
      {exercises.map((exercise) => (
        <section key={exercise.id} className="rounded-lg border border-zinc-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-zinc-950">{exercise.name}</h2>
          <div className="mt-3 space-y-2">
            {exercise.sets.map((set) => (
              <div
                key={set.id}
                className="grid grid-cols-[2rem_1fr] gap-2 rounded-md bg-zinc-50 p-2 sm:grid-cols-[2rem_1fr_auto_auto_1fr_1fr_auto]"
              >
                <span className="pt-3 text-sm font-semibold text-zinc-500">{set.orderIndex + 1}</span>
                <div className="text-xs text-zinc-500">
                  Target
                  <div className="text-sm font-semibold text-zinc-800">
                    {set.targetReps ?? "-"} reps {set.targetWeight ? `@ ${set.targetWeight}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => chooseSetStatus(set.id, "hit")}
                  className={`secondary-button transition-colors duration-700 ${
                    setFlash[set.id] === "hit"
                      ? "hit-flash"
                      : setStatus[set.id] === "hit"
                        ? "hit-selected"
                        : ""
                  }`}
                >
                  Hit
                </button>
                <button
                  type="button"
                  onClick={() => chooseSetStatus(set.id, "miss")}
                  className={`secondary-button transition-colors duration-700 ${
                    setFlash[set.id] === "miss"
                      ? "miss-flash"
                      : setStatus[set.id] === "miss"
                        ? "miss-selected"
                        : ""
                  }`}
                >
                  Miss
                </button>
                <input
                  name={`quantity:${exercise.id}:${set.id}`}
                  className="field"
                  inputMode="numeric"
                  placeholder="Qty"
                  defaultValue={set.quantity ?? 1}
                />
                <select name={`rating:${exercise.id}:${set.id}`} className="field" defaultValue={set.setRating ?? ""}>
                  <option value="">Set rating</option>
                  <option value="1">1 - lighter</option>
                  <option value="2">2 - hold</option>
                  <option value="3">3 - heavier</option>
                </select>
                <button
                  type="button"
                  title="Remove set"
                  onClick={() =>
                    setExercises((items) =>
                      items.map((item) =>
                        item.id === exercise.id
                          ? { ...item, sets: item.sets.filter((itemSet) => itemSet.id !== set.id) }
                          : item,
                      ),
                    )
                  }
                  className="icon-button"
                >
                  X
                </button>
                {setStatus[set.id] === "miss" ? (
                  <div className="col-span-full grid gap-2 sm:grid-cols-3">
                    <input
                      name={`reps:${exercise.id}:${set.id}`}
                      className="field"
                      inputMode="numeric"
                      placeholder="Actual reps"
                      defaultValue={set.actualReps ?? ""}
                    />
                    <input
                      name={`weight:${exercise.id}:${set.id}`}
                      className="field"
                      inputMode="decimal"
                      placeholder="Actual weight"
                      defaultValue={set.actualWeight ?? ""}
                    />
                    <input
                      name={`notes:${exercise.id}:${set.id}`}
                      className="field"
                      placeholder="Miss notes"
                      defaultValue={set.notes ?? ""}
                    />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ))}
      <div className="rounded-lg border border-zinc-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <input name="durationMinutes" className="field" inputMode="numeric" placeholder="Minutes" />
          <input name="calories" className="field" inputMode="numeric" placeholder="Calories optional" />
          <select value={liftRating} onChange={(event) => setLiftRating(event.target.value)} className="field">
            <option value="">Lift rating</option>
            <option value="1">1 star</option>
            <option value="2">2 stars</option>
            <option value="3">3 stars</option>
          </select>
          <input name="notes" className="field" placeholder="Session notes" defaultValue={session.notes ?? ""} />
        </div>
        <div className="mt-4">
          <SubmitButton>Complete workout</SubmitButton>
        </div>
      </div>
    </form>
  );
}

function numberOrNull(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
