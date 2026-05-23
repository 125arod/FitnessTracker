export type ActivityFieldKey =
  | "durationMinutes"
  | "calories"
  | "distance"
  | "quantity"
  | "intensity"
  | "notes"
  | "sportOpponent"
  | "sportLocation"
  | "sportGoals"
  | "sportAssists"
  | "sportPoints"
  | "sportScoreFor"
  | "sportScoreAgainst";

export type ActivityFieldConfig = {
  key: ActivityFieldKey;
  label: string;
  category: "SPORT" | "ENDURANCE" | "CUSTOM";
};

export const configurableActivityFields: ActivityFieldConfig[] = [
  { key: "durationMinutes", label: "Duration", category: "SPORT" },
  { key: "calories", label: "Calories", category: "SPORT" },
  { key: "intensity", label: "Intensity", category: "SPORT" },
  { key: "notes", label: "Notes", category: "SPORT" },
  { key: "sportOpponent", label: "Opponent", category: "SPORT" },
  { key: "sportLocation", label: "Location", category: "SPORT" },
  { key: "sportGoals", label: "Goals", category: "SPORT" },
  { key: "sportAssists", label: "Assists", category: "SPORT" },
  { key: "sportPoints", label: "Points", category: "SPORT" },
  { key: "sportScoreFor", label: "Points for", category: "SPORT" },
  { key: "sportScoreAgainst", label: "Points against", category: "SPORT" },
  { key: "durationMinutes", label: "Duration", category: "ENDURANCE" },
  { key: "calories", label: "Calories", category: "ENDURANCE" },
  { key: "distance", label: "Distance", category: "ENDURANCE" },
  { key: "intensity", label: "Intensity", category: "ENDURANCE" },
  { key: "notes", label: "Notes", category: "ENDURANCE" },
  { key: "durationMinutes", label: "Duration", category: "CUSTOM" },
  { key: "calories", label: "Calories", category: "CUSTOM" },
  { key: "quantity", label: "Quantity", category: "CUSTOM" },
  { key: "distance", label: "Distance", category: "CUSTOM" },
  { key: "notes", label: "Notes", category: "CUSTOM" },
];

const defaultFieldsByCategory: Record<string, ActivityFieldKey[]> = {
  SPORT: ["durationMinutes", "calories", "intensity", "notes", "sportOpponent", "sportGoals", "sportAssists", "sportScoreAgainst"],
  ENDURANCE: ["durationMinutes", "calories", "distance", "intensity", "notes"],
  CUSTOM: ["durationMinutes", "calories", "quantity", "distance", "notes"],
};

export function fieldsForCategory(category: string) {
  return configurableActivityFields.filter((field) => field.category === category);
}

export function defaultActivityFields(category: string) {
  return defaultFieldsByCategory[category] ?? [];
}

export function resolveActivityFields(category: string, rawFields: string | null | undefined): ActivityFieldKey[] {
  const allowed = new Set(fieldsForCategory(category).map((field) => field.key));

  try {
    const parsed = rawFields ? JSON.parse(rawFields) : null;
    if (Array.isArray(parsed)) {
      return parsed.filter((field): field is ActivityFieldKey => typeof field === "string" && allowed.has(field as ActivityFieldKey));
    }
  } catch {
    return defaultActivityFields(category);
  }

  return defaultActivityFields(category);
}
