// 시간표 데이터와 시간 계산. 화면(DOM)과 브라우저 저장소를 직접 다루지 않는다.

export interface TimeRange {
  start: string;
  end: string;
}

export interface ScheduleItem extends TimeRange {
  name: string;
  merged?: boolean;
  dayRanges?: Record<string, TimeRange>;
}

export interface ActiveSchedule extends ScheduleItem {
  type: "schedule" | "break";
}

export type CellSource = "default" | "neis" | "local";

export interface TimetableCell {
  subject: string;
  source: CellSource;
  room: string;
  teacher: string;
}

export interface CellInfo {
  room?: string;
  teacher?: string;
}

const EMPTY_CELL: Readonly<TimetableCell> = Object.freeze({
  subject: "",
  source: "default",
  room: "",
  teacher: ""
});

// 저장 데이터와 같은 `교시_요일번호` 형식을 쓴다. 요일번호는 월요일이 0이다.
export function getCellKey(period: string, dayIndex: number): string {
  return `${period}_${dayIndex}`;
}

export function createTimetableStore() {
  let cells = new Map<string, TimetableCell>();

  return {
    get(period: string, dayIndex: number): Readonly<TimetableCell> {
      return cells.get(getCellKey(period, dayIndex)) || EMPTY_CELL;
    },
    set(period: string, dayIndex: number, patch: Partial<TimetableCell>): Readonly<TimetableCell> {
      const next = { ...this.get(period, dayIndex), ...patch };
      cells.set(getCellKey(period, dayIndex), next);
      return next;
    },
    renamePeriod(from: string, to: string): void {
      for (let dayIndex = 0; dayIndex < 5; dayIndex += 1) {
        const previous = cells.get(getCellKey(from, dayIndex));
        cells.delete(getCellKey(from, dayIndex));
        if (previous) cells.set(getCellKey(to, dayIndex), previous);
        else cells.delete(getCellKey(to, dayIndex));
      }
    },
    snapshot(): Map<string, TimetableCell> {
      return new Map(cells);
    }
  };
}

export type TimetableStore = ReturnType<typeof createTimetableStore>;
type CellReader = Pick<TimetableStore, "get">;

export function hasAnySubject(ranges: ScheduleItem[], timetable: CellReader): boolean {
  return ranges.some((item) => [0, 1, 2, 3, 4].some((dayIndex) => (
    Boolean(timetable.get(item.name, dayIndex).subject)
  )));
}

// 직접 입력한 정보, NEIS 정보, 과목 공통 정보 순으로 고른다.
export function resolveCellInfo(
  cell: Readonly<TimetableCell>,
  saved: CellInfo,
  classrooms: Record<string, string>,
  teachers: Record<string, string>
): Required<CellInfo> {
  const fromNeis = cell.source === "neis";
  return {
    room: saved.room || (fromNeis ? cell.room : "") || classrooms[cell.subject] || "",
    teacher: saved.teacher || (fromNeis ? cell.teacher : "") || teachers[cell.subject] || ""
  };
}

export function parseTimeRange(input: string): TimeRange | null {
  if (!input) return null;
  const match = input.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const [, h1, m1, h2, m2] = match.map(Number);
  if (h1 > 23 || m1 > 59 || h2 > 23 || m2 > 59) return null;
  if (h2 * 60 + m2 <= h1 * 60 + m1) return null;
  const pad = (value: number) => String(value).padStart(2, "0");
  return { start: `${pad(h1)}:${pad(m1)}`, end: `${pad(h2)}:${pad(m2)}` };
}

export function toMinutes(timeText: string): number {
  const [hour, minute] = timeText.split(":").map(Number);
  return hour * 60 + minute;
}

export function format12Hour(timeText: string): string {
  const [hourText, minute] = timeText.split(":");
  const hour = Number(hourText);
  return `${hour < 12 ? "오전" : "오후"} ${hour % 12 === 0 ? 12 : hour % 12}:${minute}`;
}

export function formatRelativeDuration(diffMinutes: number, suffix: string): string {
  const rawSeconds = diffMinutes * 60;
  const nearestSecond = Math.round(rawSeconds);
  // Snap floating-point noise at whole-second boundaries without discarding real milliseconds.
  const totalSeconds = Math.max(0, Math.abs(rawSeconds - nearestSecond) < 1e-7
    ? nearestSecond
    : Math.ceil(rawSeconds));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const parts: string[] = [];

  if (days > 0) parts.push(`${days}일`);
  if (hours > 0) parts.push(`${hours}시간`);
  if (minutes > 0) parts.push(`${minutes}분`);
  parts.push(`${String(totalSeconds % 60).padStart(2, "0")}초`);

  return `${parts.join(" ")} ${suffix}`;
}

export function formatScheduleDuration(item: Partial<TimeRange> | null): string {
  if (!item?.start || !item?.end) return "";
  const durationMinutes = Math.max(0, Math.round(toMinutes(item.end) - toMinutes(item.start)));
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;

  if (hours > 0 && minutes > 0) return `${hours}시간 ${minutes}분`;
  if (hours > 0) return `${hours}시간`;
  return `${minutes}분`;
}

export function formatRemainingTime(diffMinutes: number): string {
  return diffMinutes <= 0 ? "곧 종료" : formatRelativeDuration(diffMinutes, "남음");
}

export function formatBeforeSchoolTime(diffMinutes: number): string {
  return diffMinutes <= 0 ? "곧 시작" : formatRelativeDuration(diffMinutes, "전");
}

export function getScheduleItemForDay(
  item: ScheduleItem | null | undefined,
  dayOfWeek: number
): ScheduleItem | null {
  if (!item) return null;
  const override = item.dayRanges?.[String(dayOfWeek)];
  if (!override || !parseTimeRange(`${override.start} - ${override.end}`)) return { ...item };
  return { ...item, start: override.start, end: override.end };
}

export function getScheduleRangesForDay(ranges: ScheduleItem[], dayOfWeek: number): ScheduleItem[] {
  return ranges
    .map((item) => getScheduleItemForDay(item, dayOfWeek)!)
    .sort((a, b) => a.start.localeCompare(b.start));
}

function getNextSchoolStartDiffMinutes(ranges: ScheduleItem[], now: Date): number | null {
  for (let offset = 1; offset <= 7; offset += 1) {
    const nextDate = new Date(now);
    nextDate.setDate(now.getDate() + offset);

    const day = nextDate.getDay();
    if (!(day >= 1 && day <= 5)) continue;
    const dayStartMinutes = toMinutes(getScheduleRangesForDay(ranges, day)[0].start);
    nextDate.setHours(Math.floor(dayStartMinutes / 60), dayStartMinutes % 60, 0, 0);

    const diffMinutes = (nextDate.getTime() - now.getTime()) / 60000;
    if (diffMinutes > 0) return diffMinutes;
  }
  return null;
}

export function formatNextSchoolStart(
  ranges: ScheduleItem[],
  now: Date,
  currentMinutes: number,
  dayOfWeek: number
): string {
  const dayStartMinutes = toMinutes(getScheduleRangesForDay(ranges, dayOfWeek)[0].start);
  if (dayOfWeek >= 1 && dayOfWeek <= 5 && currentMinutes < dayStartMinutes) {
    return formatBeforeSchoolTime(dayStartMinutes - currentMinutes);
  }
  const diff = getNextSchoolStartDiffMinutes(ranges, now);
  return diff !== null ? formatRelativeDuration(diff, "전") : "일과 시간 아님";
}

export function getCurrentSchedule(
  ranges: ScheduleItem[],
  minutesNow: number,
  dayOfWeek: number
): ActiveSchedule | null {
  const daySchedule = getScheduleRangesForDay(ranges, dayOfWeek);
  const current = daySchedule.find((item) => (
    minutesNow >= toMinutes(item.start) && minutesNow < toMinutes(item.end)
  ));
  if (current) return { ...current, type: "schedule" };

  for (let i = 0; i < daySchedule.length - 1; i += 1) {
    const { end } = daySchedule[i];
    const { start } = daySchedule[i + 1];
    if (minutesNow >= toMinutes(end) && minutesNow < toMinutes(start)) {
      return { name: "쉬는시간", start: end, end: start, type: "break" };
    }
  }
  return null;
}

export function getNextScheduleAfter(
  ranges: ScheduleItem[],
  minutesNow: number,
  dayOfWeek: number
): ActiveSchedule | null {
  const next = getScheduleRangesForDay(ranges, dayOfWeek)
    .find((item) => minutesNow < toMinutes(item.start));
  return next ? { ...next, type: "schedule" } : null;
}

export function getScheduleProgress(item: TimeRange, minutesNow: number): number {
  const end = toMinutes(item.end);
  const duration = end - toMinutes(item.start);
  if (duration <= 1) return 0;

  const remainingWholeMinutes = Math.max(1, Math.min(duration, Math.ceil(end - minutesNow)));
  const progress = ((duration - remainingWholeMinutes) / (duration - 1)) * 100;
  return Math.max(0, Math.min(100, progress));
}

export function getDayScheduleEnd(
  ranges: ScheduleItem[],
  timetable: CellReader,
  dayOfWeek: number
): string | null {
  if (!(dayOfWeek >= 1 && dayOfWeek <= 5)) return null;
  let latestEnd: string | null = null;

  ranges.forEach((item) => {
    // Dinner alone does not extend a day with no after-school lesson.
    const counts = item.merged
      ? item.name !== "석식"
      : Boolean(timetable.get(item.name, dayOfWeek - 1).subject);
    if (!counts) return;
    const { end } = getScheduleItemForDay(item, dayOfWeek)!;
    if (!latestEnd || end > latestEnd) latestEnd = end;
  });
  return latestEnd;
}

export function getCurrentSubjectAndRoom(
  ranges: ScheduleItem[],
  timetable: CellReader,
  current: ActiveSchedule | null,
  dayOfWeek: number,
  resolveRoom: (period: string, dayIndex: number) => string
): { subject: string; room: string } {
  if (!current) return { subject: "일과 시간 아님", room: "일과 시간 아님" };

  if (current.type === "break") {
    const nextItem = getNextScheduleAfter(ranges, toMinutes(current.start), dayOfWeek);
    const next = nextItem && !nextItem.merged
      ? getCurrentSubjectAndRoom(ranges, timetable, nextItem, dayOfWeek, resolveRoom)
      : null;
    return { subject: "쉬는시간", room: next?.subject ? next.room : "미지정" };
  }

  if (current.merged) return { subject: current.name, room: "공통 일정" };
  if (!(dayOfWeek >= 1 && dayOfWeek <= 5)) return { subject: "", room: "일과 시간 아님" };

  const { subject } = timetable.get(current.name, dayOfWeek - 1);
  if (!subject) return { subject: "", room: "일과 시간 아님" };
  return { subject, room: resolveRoom(current.name, dayOfWeek - 1) || "미지정" };
}
