export const activityCategories = ["SPORT", "LIFTING", "ENDURANCE", "CUSTOM"] as const;

export type ActivityCategory = (typeof activityCategories)[number];
