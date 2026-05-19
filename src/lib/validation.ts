import { z } from "zod";
import { activityCategories } from "@/lib/categories";

const optionalNumber = z.preprocess((value) => {
  if (typeof value !== "string") {
    return value ?? null;
  }

  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }

  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}, z.number().finite().nullable());

const optionalInt = z.preprocess((value) => {
  if (typeof value !== "string") {
    return value ?? null;
  }

  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }

  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}, z.number().int().nullable());

export const activityTypeSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  category: z.enum(activityCategories),
  defaultUnit: z.string().trim().max(24).optional(),
});

export const activitySchema = z.object({
  activityTypeId: z.string().min(1),
  name: z.string().trim().min(1, "Activity name is required").max(120),
  occurredAt: z.string().min(1),
  durationMinutes: optionalInt.pipe(z.number().int().positive().nullable()),
  distance: optionalNumber.pipe(z.number().positive().nullable()),
  quantity: optionalNumber.pipe(z.number().positive().nullable()),
  calories: optionalInt.pipe(z.number().int().nonnegative().nullable()),
  intensity: z.string().trim().max(40).optional(),
  sportOpponent: z.string().trim().max(120).optional(),
  sportLocation: z.string().trim().max(120).optional(),
  sportResult: z.string().trim().max(40).optional(),
  sportScoreFor: optionalInt.pipe(z.number().int().nonnegative().nullable()),
  sportScoreAgainst: optionalInt.pipe(z.number().int().nonnegative().nullable()),
  notes: z.string().trim().max(500).optional(),
});

const workoutSetInputSchema = z.object({
  targetReps: z.number().int().positive().nullable().optional(),
  targetWeight: z.number().positive().nullable().optional(),
  actualReps: z.number().int().nonnegative().nullable(),
  actualWeight: z.number().nonnegative().nullable(),
  quantity: z.number().int().positive().nullable().optional(),
  setRating: z.number().int().min(1).max(3).nullable().optional(),
  failureReached: z.boolean(),
  notes: z.string().trim().max(300).optional(),
});

export const manualWorkoutSchema = z.object({
  activityTypeId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  occurredAt: z.string().min(1),
  durationMinutes: optionalInt.pipe(z.number().int().positive().nullable()),
  calories: optionalInt.pipe(z.number().int().nonnegative().nullable()),
  liftRating: z.number().int().min(1).max(3).nullable(),
  notes: z.string().trim().max(1000).optional(),
  saveAsTemplate: z.boolean(),
  exercises: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        sets: z.array(workoutSetInputSchema).min(1),
      }),
    )
    .min(1),
});

export const templateSchema = z.object({
  name: z.string().trim().min(1, "Template name is required").max(100),
  notes: z.string().trim().max(1000).optional(),
  exercises: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        sets: z
          .array(
            z.object({
              targetReps: z.number().int().positive().nullable(),
              targetWeight: z.number().positive().nullable(),
              quantity: z.number().int().positive().nullable().optional(),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});

export const workoutSessionSchema = z.object({
  sessionId: z.string().min(1),
  notes: z.string().trim().max(1000).optional(),
  durationMinutes: optionalInt.pipe(z.number().int().positive().nullable()),
  calories: optionalInt.pipe(z.number().int().nonnegative().nullable()),
  liftRating: z.number().int().min(1).max(3).nullable(),
  exercises: z.array(
    z.object({
      id: z.string().min(1),
      sets: z.array(
        z.object({
          id: z.string().min(1),
          actualReps: z.number().int().nonnegative().nullable(),
          actualWeight: z.number().nonnegative().nullable(),
          quantity: z.number().int().positive().nullable().optional(),
          setRating: z.number().int().min(1).max(3).nullable().optional(),
          failureReached: z.boolean(),
          notes: z.string().trim().max(300).optional(),
        }),
      ),
    }),
  ),
});

export function calculateTotalWeight(
  exercises: { sets: { actualReps: number | null; actualWeight: number | null; quantity?: number | null }[] }[],
) {
  return exercises.reduce(
    (total, exercise) =>
      total +
      exercise.sets.reduce(
        (setTotal, set) => setTotal + (set.actualReps ?? 0) * (set.actualWeight ?? 0) * (set.quantity ?? 1),
        0,
      ),
    0,
  );
}

export function parseJsonField<T>(formData: FormData, key: string, schema: z.ZodType<T>) {
  const raw = formData.get(key);
  if (typeof raw !== "string") {
    throw new Error(`${key} is required`);
  }

  return schema.parse(JSON.parse(raw));
}
