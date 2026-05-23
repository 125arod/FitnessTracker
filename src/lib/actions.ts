"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  activityHistorySchema,
  activityTypeSchema,
  activityTypeUpdateSchema,
  calculateTotalWeight,
  manualWorkoutSchema,
  parseJsonField,
  plannedActivitySchema,
  profileSchema,
  templateSchema,
  weightLogSchema,
  workoutHistorySchema,
  workoutSessionSchema,
  type WorkoutSessionInput,
} from "@/lib/validation";
import type { ActivityCategory as ActivityCategoryType } from "@/lib/categories";
import { defaultActivityFields, fieldsForCategory } from "@/lib/activity-fields";

const defaultTypes = [
  { name: "Strength training", category: "LIFTING" as ActivityCategoryType, defaultUnit: "sets", orderIndex: 0, logFields: "[]" },
  { name: "Run", category: "ENDURANCE" as ActivityCategoryType, defaultUnit: "miles", orderIndex: 1, logFields: JSON.stringify(defaultActivityFields("ENDURANCE")) },
  { name: "Walk", category: "ENDURANCE" as ActivityCategoryType, defaultUnit: "miles", orderIndex: 2, logFields: JSON.stringify(defaultActivityFields("ENDURANCE")) },
  { name: "Cycling", category: "ENDURANCE" as ActivityCategoryType, defaultUnit: "miles", orderIndex: 3, logFields: JSON.stringify(defaultActivityFields("ENDURANCE")) },
  { name: "Basketball", category: "SPORT" as ActivityCategoryType, defaultUnit: "minutes", orderIndex: 4, logFields: JSON.stringify(defaultActivityFields("SPORT")) },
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

  const fieldDefaultsMigrationId = "activity-type-field-defaults-v1";
  const fieldDefaultsMigration = await prisma.appSetting.findUnique({ where: { id: fieldDefaultsMigrationId } });

  if (!fieldDefaultsMigration) {
    const types = await prisma.activityType.findMany();
    await prisma.$transaction([
      ...types
        .filter((type) => type.category !== "LIFTING" && type.logFields === "[]")
        .map((type) =>
          prisma.activityType.update({
            where: { id: type.id },
            data: { logFields: JSON.stringify(defaultActivityFields(type.category)) },
          }),
        ),
      prisma.appSetting.create({ data: { id: fieldDefaultsMigrationId } }),
    ]);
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
      logFields: JSON.stringify(defaultActivityFields(parsed.category)),
      orderIndex: (maxOrder._max.orderIndex ?? -1) + 1,
    },
  });

  revalidatePath("/activity-types");
  revalidatePath("/log");
}

export async function updateActivityType(formData: FormData) {
  const parsed = activityTypeUpdateSchema.parse({
    id: formData.get("id"),
    name: formData.get("name"),
    category: formData.get("category"),
    defaultUnit: formData.get("defaultUnit"),
    logFields: formData.getAll("logFields"),
  });

  await prisma.activityType.update({
    where: { id: parsed.id },
    data: {
      name: parsed.name,
      category: parsed.category,
      defaultUnit: parsed.defaultUnit || null,
      logFields:
        parsed.category === "LIFTING"
          ? "[]"
          : JSON.stringify(parsed.logFields.filter((field) => fieldsForCategory(parsed.category).some((config) => config.key === field))),
    },
  });

  revalidatePath("/activity-types");
  revalidatePath("/log");
  revalidatePath("/");
  revalidatePath("/history");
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

export async function planActivity(formData: FormData) {
  const parsed = plannedActivitySchema.parse(Object.fromEntries(formData));
  const action = parsed.activityAction === "start" ? "start" : "save";

  const activity = await prisma.activity.create({
    data: {
      activityTypeId: parsed.activityTypeId,
      name: parsed.name,
      occurredAt: new Date(parsed.occurredAt),
      durationMinutes: parsed.durationMinutes,
      distance: parsed.distance,
      quantity: parsed.quantity,
      calories: parsed.calories,
      intensity: parsed.intensity || null,
      status: action === "start" ? "IN_PROGRESS" : "PLANNED",
      autosavedAt: action === "start" ? new Date() : null,
      sportOpponent: parsed.sportOpponent || null,
      sportLocation: parsed.sportLocation || null,
      sportResult: parsed.sportResult || null,
      sportPoints: parsed.sportPoints,
      sportGoals: parsed.sportGoals,
      sportAssists: parsed.sportAssists,
      sportScoreFor: parsed.sportScoreFor,
      sportScoreAgainst: parsed.sportScoreAgainst,
      notes: parsed.notes || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/history");
  redirect(action === "start" ? `/activities/${activity.id}` : "/log?saved=1");
}

export async function startActivity(formData: FormData) {
  const id = String(formData.get("id"));

  await prisma.activity.update({
    where: { id },
    data: { status: "IN_PROGRESS", occurredAt: new Date(), autosavedAt: new Date() },
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath(`/activities/${id}`);
  redirect(`/activities/${id}`);
}

export async function updateActiveActivity(formData: FormData) {
  const parsed = plannedActivitySchema.parse(Object.fromEntries(formData));
  const id = String(formData.get("id"));
  const action = parsed.activityAction === "complete" ? "complete" : "save";

  await prisma.activity.update({
    where: { id },
    data: {
      name: parsed.name,
      occurredAt: new Date(parsed.occurredAt),
      durationMinutes: parsed.durationMinutes,
      distance: parsed.distance,
      quantity: parsed.quantity,
      calories: parsed.calories,
      intensity: parsed.intensity || null,
      status: action === "complete" ? "COMPLETED" : "IN_PROGRESS",
      completedAt: action === "complete" ? new Date() : null,
      autosavedAt: new Date(),
      passed: parsed.passed ?? null,
      sportOpponent: parsed.sportOpponent || null,
      sportLocation: parsed.sportLocation || null,
      sportResult: parsed.sportResult || null,
      sportPoints: parsed.sportPoints,
      sportGoals: parsed.sportGoals,
      sportAssists: parsed.sportAssists,
      sportScoreFor: parsed.sportScoreFor,
      sportScoreAgainst: parsed.sportScoreAgainst,
      notes: parsed.notes || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath(`/activities/${id}`);
  redirect(action === "complete" ? "/history" : `/activities/${id}`);
}

export async function autosaveActivity(formData: FormData) {
  const parsed = plannedActivitySchema.parse(Object.fromEntries(formData));
  const id = String(formData.get("id"));

  await prisma.activity.update({
    where: { id },
    data: {
      name: parsed.name,
      occurredAt: new Date(parsed.occurredAt),
      durationMinutes: parsed.durationMinutes,
      distance: parsed.distance,
      quantity: parsed.quantity,
      calories: parsed.calories,
      intensity: parsed.intensity || null,
      status: "IN_PROGRESS",
      autosavedAt: new Date(),
      passed: parsed.passed ?? null,
      sportOpponent: parsed.sportOpponent || null,
      sportLocation: parsed.sportLocation || null,
      sportResult: parsed.sportResult || null,
      sportPoints: parsed.sportPoints,
      sportGoals: parsed.sportGoals,
      sportAssists: parsed.sportAssists,
      sportScoreFor: parsed.sportScoreFor,
      sportScoreAgainst: parsed.sportScoreAgainst,
      notes: parsed.notes || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath(`/activities/${id}`);
}

export async function deleteActivity(formData: FormData) {
  const id = String(formData.get("id"));

  await prisma.activity.delete({ where: { id } });

  revalidatePath("/");
  revalidatePath("/history");
}

export async function deleteWorkoutSession(formData: FormData) {
  const id = String(formData.get("id"));
  const session = await prisma.workoutSession.findUnique({
    where: { id },
    select: { activityId: true },
  });

  if (!session) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.workoutSession.delete({ where: { id } });

    if (session.activityId) {
      await tx.activity.delete({ where: { id: session.activityId } });
    }
  });

  revalidatePath("/");
  revalidatePath("/history");
}

export async function resetWorkoutCounter() {
  await prisma.appSetting.upsert({
    where: { id: "local" },
    update: { workoutCounterResetAt: new Date() },
    create: { id: "local", workoutCounterResetAt: new Date() },
  });

  revalidatePath("/profile");
  revalidatePath("/history");
}

export async function updateProfile(formData: FormData) {
  const parsed = profileSchema.parse(Object.fromEntries(formData));

  await prisma.userProfile.upsert({
    where: { id: "local" },
    update: parsed,
    create: { id: "local", ...parsed },
  });

  revalidatePath("/profile");
}

export async function logWeight(formData: FormData) {
  const parsed = weightLogSchema.parse(Object.fromEntries(formData));

  await prisma.weightLog.create({
    data: {
      weightLbs: parsed.weightLbs,
      loggedAt: new Date(parsed.loggedAt),
      notes: parsed.notes || null,
    },
  });

  await prisma.userProfile.upsert({
    where: { id: "local" },
    update: { weight: `${parsed.weightLbs} lb` },
    create: {
      id: "local",
      name: "Local Athlete",
      weight: `${parsed.weightLbs} lb`,
      identity: "Balanced: sport, lifting, endurance",
    },
  });

  revalidatePath("/profile");
}

export async function createManualWorkout(formData: FormData) {
  const parsed = parseJsonField(formData, "workout", manualWorkoutSchema);
  const workoutAction = formData.get("workoutAction") === "start" ? "start" : "save";

  const session = await prisma.$transaction(async (tx) => {
    let templateId: string | null = null;

    if (parsed.saveAsTemplate && parsed.exercises.length > 0) {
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
                  targetReps: set.targetReps ?? set.actualReps,
                  targetWeight: set.targetWeight ?? set.actualWeight,
                  quantity: set.quantity ?? 1,
                })),
              },
            })),
          },
        },
      });
      templateId = template.id;
    }

    return tx.workoutSession.create({
      data: {
        templateId,
        name: parsed.name,
        status: workoutAction === "start" ? "IN_PROGRESS" : "PLANNED",
        startedAt: new Date(parsed.occurredAt),
        notes: parsed.notes || null,
        exercises: {
          create: parsed.exercises.map((exercise, exerciseIndex) => ({
            name: exercise.name,
            targetMuscleGroup: exercise.targetMuscleGroup || null,
            notes: exercise.notes || null,
            orderIndex: exerciseIndex,
            sets: {
              create: exercise.sets.map((set, setIndex) => ({
                orderIndex: setIndex,
                targetReps: set.targetReps ?? set.actualReps,
                targetWeight: set.targetWeight ?? set.actualWeight,
                actualReps: null,
                actualWeight: null,
                quantity: set.quantity ?? 1,
                setRating: set.setRating ?? null,
                failureReached: set.failureReached,
                expectedRepsHit: null,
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
  redirect(workoutAction === "start" ? `/sessions/${session.id}` : "/log?saved=1");
}

export async function createTemplate(formData: FormData) {
  const parsed = parseJsonField(formData, "template", templateSchema);

  await createTemplateFromInput(parsed);

  revalidatePath("/templates");
}

export async function saveTemplateAsNew(formData: FormData) {
  const parsed = parseJsonField(formData, "template", templateSchema);

  await createTemplateFromInput(parsed);

  revalidatePath("/templates");
  redirect("/templates");
}

async function createTemplateFromInput(parsed: {
  name: string;
  notes?: string;
  exercises: {
    name: string;
    sets: { targetReps: number | null; targetWeight: number | null; quantity?: number | null }[];
  }[];
}) {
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
      status: "IN_PROGRESS",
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

export async function startWorkoutSession(formData: FormData) {
  const id = String(formData.get("id"));

  await prisma.workoutSession.update({
    where: { id },
    data: { status: "IN_PROGRESS", startedAt: new Date(), autosavedAt: new Date() },
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath(`/sessions/${id}`);
  redirect(`/sessions/${id}`);
}

export async function saveWorkoutSession(formData: FormData) {
  const parsed = parseJsonField(formData, "session", workoutSessionSchema);
  const current = await prisma.workoutSession.findUnique({
    where: { id: parsed.sessionId },
    select: { status: true },
  });
  const nextStatus = current?.status === "PLANNED" || current?.status === "NOT_STARTED" ? "PLANNED" : "IN_PROGRESS";

  await updateWorkoutSessionSets(parsed);

  await prisma.workoutSession.update({
    where: { id: parsed.sessionId },
    data: {
      status: nextStatus,
      name: parsed.name || undefined,
      startedAt: new Date(parsed.startedAt),
      autosavedAt: new Date(),
      notes: parsed.notes || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/log");
  revalidatePath(`/sessions/${parsed.sessionId}`);
  redirect(`/sessions/${parsed.sessionId}?saved=1`);
}

export async function updateCompletedWorkoutSession(formData: FormData) {
  const parsed = parseJsonField(formData, "session", workoutSessionSchema);
  const history = workoutHistorySchema.parse(Object.fromEntries(formData));
  const session = await prisma.workoutSession.findUnique({
    where: { id: parsed.sessionId },
    select: { activityId: true },
  });

  if (!session?.activityId) {
    return;
  }

  const activityId = session.activityId;
  const totalSets = parsed.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.reduce((setSum, set) => setSum + (set.quantity ?? 1), 0),
    0,
  );
  const totalWeight = calculateTotalWeight(parsed.exercises);
  const occurredAt = new Date(history.occurredAt);
  const completedAt = new Date(history.completedAt);
  const durationMinutes = calculateDurationMinutes(occurredAt, completedAt);

  await prisma.$transaction(async (tx) => {
    await updateWorkoutSessionSets(parsed, tx);

    await tx.activity.update({
      where: { id: activityId },
      data: {
        name: history.name,
        occurredAt,
        durationMinutes,
        quantity: totalSets,
        calories: history.calories,
        totalWeight,
        liftRating: history.liftRating,
        intensity: history.intensity || null,
        notes: history.notes || null,
      },
    });

    await tx.workoutSession.update({
      where: { id: parsed.sessionId },
      data: {
        name: history.name,
        startedAt: occurredAt,
        completedAt,
        notes: history.notes || null,
      },
    });
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath(`/sessions/${parsed.sessionId}`);
  redirect(`/sessions/${parsed.sessionId}`);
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
  const startedAt = new Date(parsed.startedAt);
  const completedAt = new Date();
  const durationMinutes = parsed.durationMinutes ?? calculateDurationMinutes(startedAt, completedAt);

  await prisma.$transaction(async (tx) => {
    await updateWorkoutSessionSets(parsed, tx);

    const activity = await tx.activity.create({
      data: {
        activityTypeId: liftingType.id,
        name: "Completed lifting session",
        occurredAt: startedAt,
        durationMinutes,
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
        status: "COMPLETED",
        startedAt,
        completedAt,
        autosavedAt: new Date(),
        notes: parsed.notes || null,
        activityId: activity.id,
      },
    });
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath(`/sessions/${parsed.sessionId}`);
  redirect("/?finished=1");
}

function calculateDurationMinutes(startedAt: Date, completedAt: Date) {
  const elapsedMs = completedAt.getTime() - startedAt.getTime();

  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return null;
  }

  return Math.max(1 / 60, Math.round((elapsedMs / 60000) * 100) / 100);
}

export async function updateActivityHistory(formData: FormData) {
  const parsed = activityHistorySchema.parse(Object.fromEntries(formData));

  await prisma.activity.update({
    where: { id: parsed.id },
    data: {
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
      sportPoints: parsed.sportPoints,
      sportGoals: parsed.sportGoals,
      sportAssists: parsed.sportAssists,
      sportScoreFor: parsed.sportScoreFor,
      sportScoreAgainst: parsed.sportScoreAgainst,
      notes: parsed.notes || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/history");
}

async function updateWorkoutSessionSets(
  parsed: WorkoutSessionInput,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const keptExerciseIds = parsed.exercises.filter((exercise) => !exercise.id.startsWith("new:")).map((exercise) => exercise.id);
  await tx.workoutExercise.deleteMany({
    where: {
      sessionId: parsed.sessionId,
      id: { notIn: keptExerciseIds.length > 0 ? keptExerciseIds : [""] },
    },
  });

  for (const exercise of parsed.exercises) {
    if (exercise.id.startsWith("new:")) {
      await tx.workoutExercise.create({
        data: {
          sessionId: parsed.sessionId,
          name: exercise.name,
          targetMuscleGroup: exercise.targetMuscleGroup || null,
          intensity: exercise.intensity ?? null,
          completedAt: exercise.completedAt ? new Date(exercise.completedAt) : null,
          notes: exercise.notes || null,
          orderIndex: parsed.exercises.indexOf(exercise),
          sets: {
            create: exercise.sets.map((set, setIndex) => ({
              orderIndex: set.orderIndex ?? setIndex,
              actualReps: set.actualReps,
              actualWeight: set.actualWeight,
              targetReps: set.targetReps ?? null,
              targetWeight: set.targetWeight ?? null,
              quantity: set.quantity ?? 1,
              setRating: set.setRating ?? null,
              failureReached: set.failureReached,
              expectedRepsHit:
                set.failureReached
                  ? false
                  : set.targetReps === null || set.targetReps === undefined || set.actualReps === null
                    ? null
                    : set.actualReps >= set.targetReps,
              notes: set.notes || null,
            })),
          },
        },
      });
      continue;
    }

    const keptSetIds = exercise.sets.filter((set) => !set.id.startsWith("new:")).map((set) => set.id);
    await tx.workoutExercise.update({
      where: { id: exercise.id },
      data: {
        name: exercise.name,
        targetMuscleGroup: exercise.targetMuscleGroup || null,
        intensity: exercise.intensity ?? null,
        completedAt: exercise.completedAt ? new Date(exercise.completedAt) : null,
        notes: exercise.notes || null,
      },
    });

    await tx.workoutSet.deleteMany({
      where: {
        exerciseId: exercise.id,
        id: { notIn: keptSetIds.length > 0 ? keptSetIds : [""] },
      },
    });

    for (const set of exercise.sets) {
      if (set.id.startsWith("new:")) {
        await tx.workoutSet.create({
          data: {
            exerciseId: exercise.id,
            orderIndex: set.orderIndex ?? exercise.sets.indexOf(set),
            actualReps: set.actualReps,
            actualWeight: set.actualWeight,
            targetReps: set.targetReps ?? null,
            targetWeight: set.targetWeight ?? null,
            quantity: set.quantity ?? 1,
            setRating: set.setRating ?? null,
            failureReached: set.failureReached,
            expectedRepsHit:
              set.failureReached
                ? false
                : set.targetReps === null || set.targetReps === undefined || set.actualReps === null
                  ? null
                  : set.actualReps >= set.targetReps,
            notes: set.notes || null,
          },
        });
        continue;
      }

      const existing = await tx.workoutSet.findUniqueOrThrow({ where: { id: set.id } });
      await tx.workoutSet.update({
        where: { id: set.id },
        data: {
          orderIndex: set.orderIndex ?? existing.orderIndex,
          actualReps: set.actualReps,
          actualWeight: set.actualWeight,
          targetReps: set.targetReps ?? null,
          targetWeight: set.targetWeight ?? null,
          quantity: set.quantity ?? 1,
          setRating: set.setRating ?? null,
          failureReached: set.failureReached,
          expectedRepsHit:
            set.failureReached
              ? false
              : (set.targetReps ?? existing.targetReps) === null || set.actualReps === null
                ? null
                : set.actualReps >= (set.targetReps ?? existing.targetReps ?? 0),
          notes: set.notes || null,
        },
      });
    }
  }
}

export async function autosaveWorkoutSession(parsed: WorkoutSessionInput) {
  const current = await prisma.workoutSession.findUnique({
    where: { id: parsed.sessionId },
    select: { status: true },
  });
  const nextStatus = current?.status === "PLANNED" || current?.status === "NOT_STARTED" ? "PLANNED" : "IN_PROGRESS";

  await prisma.$transaction(async (tx) => {
    await updateWorkoutSessionSets(parsed, tx);

    await tx.workoutSession.update({
      where: { id: parsed.sessionId },
      data: {
        status: nextStatus,
        name: parsed.name || undefined,
        startedAt: new Date(parsed.startedAt),
        autosavedAt: new Date(),
        notes: parsed.notes || null,
      },
    });
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath(`/sessions/${parsed.sessionId}`);
}
