const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
};

export function formatSnapshotDate(generatedAt?: string): string {
  if (!generatedAt) return "";

  const date = new Date(generatedAt);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-US", DATE_FORMAT).format(date);
}
