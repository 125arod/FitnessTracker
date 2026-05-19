export function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

export function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(value);
}

export function compactNumber(value: number | null | undefined, suffix = "") {
  if (value === null || value === undefined) {
    return "Not set";
  }

  return `${Number.isInteger(value) ? value : value.toFixed(1)}${suffix}`;
}
