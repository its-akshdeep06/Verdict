export interface EventScheduleDates {
  registrationOpensAt: string;
  registrationClosesAt: string;
  teamFormationClosesAt: string;
  eventStartsAt: string;
  eventEndsAt: string;
  submissionOpensAt: string;
  submissionClosesAt: string;
  judgingStartsAt: string;
  judgingClosesAt: string;
  resultsAnnouncementAt: string;
}

export type WindowState = "before" | "open" | "closed";

function toMs(iso: string): number {
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) {
    throw new Error(`Invalid schedule timestamp: ${iso}`);
  }
  return ms;
}

export function getWindowState(
  now: Date,
  startIso: string,
  endIso: string
): WindowState {
  const t = now.getTime();
  if (t < toMs(startIso)) return "before";
  if (t > toMs(endIso)) return "closed";
  return "open";
}

export function isRegistrationOpen(schedule: EventScheduleDates, now = new Date()): boolean {
  return getWindowState(now, schedule.registrationOpensAt, schedule.registrationClosesAt) === "open";
}

export function isTeamFormationOpen(schedule: EventScheduleDates, now = new Date()): boolean {
  return now.getTime() <= toMs(schedule.teamFormationClosesAt);
}

export function isSubmissionOpen(
  schedule: EventScheduleDates,
  now = new Date(),
  reopenedDeadlineAt?: string | null
): boolean {
  if (reopenedDeadlineAt) {
    return now.getTime() <= toMs(reopenedDeadlineAt);
  }
  return getWindowState(now, schedule.submissionOpensAt, schedule.submissionClosesAt) === "open";
}

export function getJudgingWindowState(
  schedule: EventScheduleDates,
  now = new Date(),
  assignmentExtensionDeadlineAt?: string | null
): WindowState {
  const t = now.getTime();
  if (t < toMs(schedule.judgingStartsAt)) return "before";
  const effectiveEnd = assignmentExtensionDeadlineAt
    ? Math.max(toMs(schedule.judgingClosesAt), toMs(assignmentExtensionDeadlineAt))
    : toMs(schedule.judgingClosesAt);
  if (t > effectiveEnd) return "closed";
  return "open";
}

export function isAnnouncementTimeReached(
  schedule: EventScheduleDates,
  now = new Date()
): boolean {
  return now.getTime() >= toMs(schedule.resultsAnnouncementAt);
}

export function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export interface ScheduleDiffEntry {
  field: keyof EventScheduleDates;
  previousValue: string;
  newValue: string;
}

export function diffSchedule(
  previous: EventScheduleDates,
  next: Partial<EventScheduleDates>
): ScheduleDiffEntry[] {
  const diffs: ScheduleDiffEntry[] = [];
  (Object.keys(next) as Array<keyof EventScheduleDates>).forEach((field) => {
    const newVal = next[field];
    if (typeof newVal !== "string") return;
    const prevVal = previous[field];
    if (new Date(prevVal).getTime() !== new Date(newVal).getTime()) {
      diffs.push({
        field,
        previousValue: prevVal,
        newValue: newVal,
      });
    }
  });
  return diffs;
}
