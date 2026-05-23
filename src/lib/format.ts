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

export function formatDuration(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "Not set";
  }

  const totalSeconds = Math.round(value * 60);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }

  if (seconds === 0) {
    return `${totalMinutes} min`;
  }

  if (totalMinutes === 0) {
    return `${seconds}s`;
  }

  return `${totalMinutes}m ${seconds}s`;
}
