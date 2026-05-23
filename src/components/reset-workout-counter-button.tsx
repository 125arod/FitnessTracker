"use client";

import { resetWorkoutCounter } from "@/lib/actions";

export function ResetWorkoutCounterButton() {
  return (
    <form action={resetWorkoutCounter}>
      <button
        type="submit"
        className="secondary-button text-red-700"
        onClick={(event) => {
          if (!window.confirm("Are you sure you want to reset your workout number? Future workouts will start back at #1.")) {
            event.preventDefault();
          }
        }}
      >
        Reset workout number
      </button>
    </form>
  );
}
