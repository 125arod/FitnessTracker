"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  activitySchema,
  activityTypeSchema,
  calculateTotalWeight,
  manualWorkoutSchema,
  parseJsonField,
  templateSchema,
  workoutSessionSchema,
} from "@/lib/validation";
import type { ActivityCategory as ActivityCategoryType } from "@/lib/categories";

const defaultTypes = [
  { name: "Strength training", category: "LIFTING" as ActivityCategoryType, defaultUnit: "sets", orderIndex: 0 },
  { name: "Run", category: "ENDURANCE" as ActivityCategoryType, defaultUnit: "miles", orderIndex: 1 },
  { name: "Walk", category: "ENDURANCE" as ActivityCategoryType, defaultUnit: "miles", orderIndex: 2 },
  { name: "Cycling", category: "ENDURANCE" as ActivityCategoryType, defaultUnit: "miles", orderIndex: 3 },
  { name: "Basketball", category: "SPORT" as ActivityCategoryType, defaultUnit: "minutes", orderIndex: 4 },
];

export async function ensureDefaultActivityTypes() {
  const count = await prisma.activityType.count();

  if (count === 0) {
    await prisma.activityType.createMany({ data: defaultTypes });
  } else {
    const types = await prisma.activityType.findMany({ orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }] });
    const orderValues = new Set(types.map((type) => type.orderIndex));
    if (types.length > 1 && orderValues.size === 1) {
      await Promise.all(
        types.map((type, index) => prisma.activityType.update({ where: { id: type.id }, data: { orderIndex: index } })),
      );
    }
  }
}

export async function createActivityType(formData: FormData) {
  const parsed = activityTypeSchema.parse(Object.fromEntries(formData));
  const maxOrder = await prisma.activityType.aggregate({ _max: { orderIndex: true } });

  await prisma.activityType.create({
    data: {
      name: parsed.name,
      category: parsed.category,
      defaultUnit: parsed.defaultUnit || null,
      orderIndex: (maxOrder._max.orderIndex ?? -1) + 1,
    },
  });

  revalidatePath("/activity-types");
  revalidatePath("/log");
}

export async function moveActivityType(formData: FormData) {
  const id = String(formData.get("id"));
  const direction = String(formData.get("direction"));
  const types = await prisma.activityType.findMany({ orderBy: [{ orderIndex: "asc" }, { name: "asc" }] });
  const currentIndex = types.findIndex((type) => type.id === id);
  const swapIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

  if (currentIndex < 0 || swapIndex < 0 || swapIndex >= types.length) {
    return;
  }

  const current = types[currentIndex];
  const swap = types[swapIndex];

  await prisma.$transaction([
    prisma.activityType.update({ where: { id: current.id }, data: { orderIndex: swap.orderIndex } }),
    prisma.activityType.update({ where: { id: swap.id }, data: { orderIndex: current.orderIndex } }),
  ]);

  revalidatePath("/activity-types");
  revalidatePath("/log");
}

export async function toggleActivityType(formData: FormData) {
  const id = String(formData.get("id"));
  const isActive = formData.get("isActive") === "true";

  await prisma.activityType.update({
    where: { id },
    data: { isActive },
  });

  revalidatePath("/activity-types");
  revalidatePath("/log");
}

export async function deleteActivityType(formData: FormData) {
  const id = String(formData.get("id"));
  const activityCount = await prisma.activity.count({ where: { activityTypeId: id } });

  if (activityCount === 0) {
    await prisma.activityType.delete({ where: { id } });
  } else {
    await prisma.activityType.update({
      where: { id },
      data: { isActive: false },
    });
  }

  revalidatePath("/activity-types");
  revalidatePath("/log");
}

export async function logActivity(formData: FormData) {
  const parsed = activitySchema.parse(Object.fromEntries(formData));

  await prisma.activity.create({
    data: {
      activityTypeId: parsed.activityTypeId,
      name: parsed.name,
      occurredAt: new Date(parsed.occurredAt),
      durationMinutes: parsed.durationMinutes,
      distance: parsed.distance,
      quantity: parsed.quantity,
      calories: parsed.calories,
      intensity: parsed.intensity || null,
      sportOpponent: parsed.sportOpponent || null,
      sportLocation: parsed.sportLocation || null,
      sportResult: parsed.sportResult || null,
      sportScoreFor: parsed.sportScoreFor,
      sportScoreAgainst: parsed.sportScoreAgainst,
      notes: parsed.notes || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/history");
  redirect("/history");
}

export async function deleteActivity(formData: FormData) {
  const id = String(formData.get("id"));

  await prisma.activity.delete({ where: { id } });

  revalidatePath("/");
  revalidatePath("/history");
}

export async function createManualWorkout(formData: FormData) {
  const parsed = parseJsonField(formData, "workout", manualWorkoutSchema);
  const totalSets = parsed.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.reduce((setSum, set) => setSum + (set.quantity ?? 1), 0),
    0,
  );
  const totalWeight = calculateTotalWeight(parsed.exercises);

  const session = await prisma.$transaction(async (tx) => {
    let templateId: string | null = null;

    if (parsed.saveAsTemplate) {
      const template = await tx.workoutTemplate.create({
        data: {
          name: parsed.name,
          notes: parsed.notes || null,
          exercises: {
            create: parsed.exercises.map((exercise, exerciseIndex) => ({
              name: exercise.name,
              orderIndex: exerciseIndex,
              sets: {
                create: exercise.sets.map((set, setIndex) => ({
                  orderIndex: setIndex,
                  targetReps: set.actualReps,
                  targetWeight: set.actualWeight,
                  quantity: set.quantity ?? 1,
                })),
              },
            })),
          },
        },
      });
      templateId = template.id;
    }

    const activity = await tx.activity.create({
      data: {
        activityTypeId: parsed.activityTypeId,
        name: parsed.name,
        occurredAt: new Date(parsed.occurredAt),
        durationMinutes: parsed.durationMinutes,
        quantity: totalSets,
        calories: parsed.calories,
        totalWeight,
        liftRating: parsed.liftRating,
        notes: parsed.notes || null,
      },
    });

    return tx.workoutSession.create({
      data: {
        templateId,
        activityId: activity.id,
        name: parsed.name,
        startedAt: new Date(parsed.occurredAt),
        completedAt: new Date(),
        notes: parsed.notes || null,
        exercises: {
          create: parsed.exercises.map((exercise, exerciseIndex) => ({
            name: exercise.name,
            orderIndex: exerciseIndex,
            sets: {
              create: exercise.sets.map((set, setIndex) => ({
                orderIndex: setIndex,
                targetReps: set.targetReps ?? null,
                targetWeight: set.targetWeight ?? null,
                actualReps: set.actualReps,
                actualWeight: set.actualWeight,
                quantity: set.quantity ?? 1,
                setRating: set.setRating ?? null,
                failureReached: set.failureReached,
                expectedRepsHit:
                  set.targetReps === null || set.targetReps === undefined || set.actualReps === null
                    ? null
                    : set.actualReps >= set.targetReps,
                notes: set.notes || null,
              })),
            },
          })),
        },
      },
    });
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/templates");
  redirect(`/sessions/${session.id}`);
}

export async function createTemplate(formData: FormData) {
  const parsed = parseJsonField(formData, "template", templateSchema);

  await prisma.workoutTemplate.create({
    data: {
      name: parsed.name,
      notes: parsed.notes || null,
      exercises: {
        create: parsed.exercises.map((exercise, exerciseIndex) => ({
          name: exercise.name,
          orderIndex: exerciseIndex,
          sets: {
            create: exercise.sets.map((set, setIndex) => ({
              orderIndex: setIndex,
              targetReps: set.targetReps,
              targetWeight: set.targetWeight,
              quantity: set.quantity ?? 1,
            })),
          },
        })),
      },
    },
  });

  revalidatePath("/templates");
}

export async function updateTemplate(formData: FormData) {
  const id = String(formData.get("id"));
  const parsed = parseJsonField(formData, "template", templateSchema);

  await prisma.$transaction(async (tx) => {
    await tx.templateExercise.deleteMany({ where: { templateId: id } });
    await tx.workoutTemplate.update({
      where: { id },
      data: {
        name: parsed.name,
        notes: parsed.notes || null,
        exercises: {
          create: parsed.exercises.map((exercise, exerciseIndex) => ({
            name: exercise.name,
            orderIndex: exerciseIndex,
            sets: {
              create: exercise.sets.map((set, setIndex) => ({
                orderIndex: setIndex,
                targetReps: set.targetReps,
                targetWeight: set.targetWeight,
                quantity: set.quantity ?? 1,
              })),
            },
          })),
        },
      },
    });
  });

  revalidatePath("/templates");
  revalidatePath(`/templates/${id}/edit`);
  redirect("/templates");
}

export async function deleteTemplate(formData: FormData) {
  const id = String(formData.get("id"));

  await prisma.workoutTemplate.delete({ where: { id } });

  revalidatePath("/templates");
}

export async function startTemplateSession(formData: FormData) {
  const templateId = String(formData.get("templateId"));
  const template = await prisma.workoutTemplate.findUniqueOrThrow({
    where: { id: templateId },
    include: {
      exercises: {
        orderBy: { orderIndex: "asc" },
        include: { sets: { orderBy: { orderIndex: "asc" } } },
      },
    },
  });

  const session = await prisma.workoutSession.create({
    data: {
      templateId: template.id,
      name: template.name,
      notes: template.notes,
      exercises: {
        create: template.exercises.map((exercise) => ({
          name: exercise.name,
          orderIndex: exercise.orderIndex,
          sets: {
            create: exercise.sets.map((set) => ({
              orderIndex: set.orderIndex,
              targetReps: set.targetReps,
              targetWeight: set.targetWeight,
              quantity: set.quantity,
            })),
          },
        })),
      },
    },
  });

  redirect(`/sessions/${session.id}`);
}

export async function completeWorkoutSession(formData: FormData) {
  const parsed = parseJsonField(formData, "session", workoutSessionSchema);
  const liftingType = await prisma.activityType.upsert({
    where: { name: "Strength training" },
    update: { isActive: true },
    create: {
      name: "Strength training",
      category: "LIFTING",
      defaultUnit: "sets",
    },
  });

  const totalSets = parsed.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.reduce((setSum, set) => setSum + (set.quantity ?? 1), 0),
    0,
  );
  const totalWeight = calculateTotalWeight(parsed.exercises);

  await prisma.$transaction(async (tx) => {
    for (const exercise of parsed.exercises) {
      const keptSetIds = exercise.sets.map((set) => set.id);
      await tx.workoutSet.deleteMany({
        where: {
          exerciseId: exercise.id,
          id: { notIn: keptSetIds.length > 0 ? keptSetIds : [""] },
        },
      });

      for (const set of exercise.sets) {
        const existing = await tx.workoutSet.findUniqueOrThrow({ where: { id: set.id } });
        await tx.workoutSet.update({
          where: { id: set.id },
          data: {
            actualReps: set.actualReps,
            actualWeight: set.actualWeight,
            quantity: set.quantity ?? 1,
            setRating: set.setRating ?? null,
            failureReached: set.failureReached,
            expectedRepsHit:
              set.failureReached
                ? false
                : existing.targetReps === null || set.actualReps === null
                ? null
                : set.actualReps >= existing.targetReps,
            notes: set.notes || null,
          },
        });
      }
    }

    const activity = await tx.activity.create({
      data: {
        activityTypeId: liftingType.id,
        name: "Completed lifting session",
        occurredAt: new Date(),
        durationMinutes: parsed.durationMinutes,
        quantity: totalSets,
        calories: parsed.calories,
        totalWeight,
        liftRating: parsed.liftRating,
        notes: `Workout: ${parsed.notes || "completed lifting session"}`,
      },
    });

    await tx.workoutSession.update({
      where: { id: parsed.sessionId },
      data: {
        completedAt: new Date(),
        notes: parsed.notes || null,
        activityId: activity.id,
      },
    });
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath(`/sessions/${parsed.sessionId}`);
  redirect("/history");
}
