import type {
  AiringScheduleItem,
  AnimeMedia,
  BroadcastState,
  ClassifiedScheduleItem,
  TimezoneMode,
  WeekDayKey,
} from '../types/anime';

export const WEEK_DAYS: { key: WeekDayKey; short: string; label: string }[] = [
  { key: 'monday', short: 'MON', label: 'Monday' },
  { key: 'tuesday', short: 'TUE', label: 'Tuesday' },
  { key: 'wednesday', short: 'WED', label: 'Wednesday' },
  { key: 'thursday', short: 'THU', label: 'Thursday' },
  { key: 'friday', short: 'FRI', label: 'Friday' },
  { key: 'saturday', short: 'SAT', label: 'Saturday' },
  { key: 'sunday', short: 'SUN', label: 'Sunday' },
];

const JST_OFFSET_MINUTES = 9 * 60; // UTC+9 (Japan has no DST)
const LIVE_EPISODE_WINDOW_SECONDS = 25 * 60; // 25 min broadcast slot

function getOffsetMinutes(now: Date, mode: TimezoneMode): number {
  if (mode === 'JST') {
    return JST_OFFSET_MINUTES;
  }
  // Date.getTimezoneOffset() returns minutes behind UTC (e.g., -330 for IST UTC+5:30)
  return -now.getTimezoneOffset();
}

/**
 * Converts a UTC unix timestamp (seconds) into shifted Date components in the target timezone.
 */
function toZonedUtcDate(unixSeconds: number, mode: TimezoneMode, refDate = new Date()): Date {
  const offsetMs = getOffsetMinutes(refDate, mode) * 60 * 1000;
  return new Date(unixSeconds * 1000 + offsetMs);
}

export function getDayKeyForTimestamp(
  unixSeconds: number,
  mode: TimezoneMode,
  refDate = new Date()
): WeekDayKey {
  const zoned = toZonedUtcDate(unixSeconds, mode, refDate);
  const utcDay = zoned.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const index = utcDay === 0 ? 6 : utcDay - 1;
  return WEEK_DAYS[index].key;
}

export function getTodayDayKey(mode: TimezoneMode, now = new Date()): WeekDayKey {
  return getDayKeyForTimestamp(Math.floor(now.getTime() / 1000), mode, now);
}

/**
 * Returns Unix timestamps (seconds) for Monday 00:00:00 through Sunday 23:59:59
 * in the selected timezone, shifted by weekOffset (0 = current week, 1 = next week, -1 = last week).
 */
export function getWeekBoundsUnix(
  mode: TimezoneMode,
  weekOffset = 0,
  now = new Date()
): { startUnix: number; endUnix: number; dayDates: Record<WeekDayKey, string> } {
  const offsetMinutes = getOffsetMinutes(now, mode);
  const offsetMs = offsetMinutes * 60 * 1000;

  const shiftedNow = new Date(now.getTime() + offsetMs);
  const utcDay = shiftedNow.getUTCDay(); // 0=Sun..6=Sat
  const diffSinceMonday = utcDay === 0 ? 6 : utcDay - 1;

  const mondayShiftedMs =
    Date.UTC(
      shiftedNow.getUTCFullYear(),
      shiftedNow.getUTCMonth(),
      shiftedNow.getUTCDate() - diffSinceMonday + weekOffset * 7,
      0,
      0,
      0,
      0
    );

  const startUnix = Math.floor((mondayShiftedMs - offsetMs) / 1000);
  const endUnix = startUnix + 7 * 86400 - 1;

  const dayDates = {} as Record<WeekDayKey, string>;
  WEEK_DAYS.forEach((d, idx) => {
    const dayShifted = new Date(mondayShiftedMs + idx * 86400 * 1000);
    const month = dayShifted.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    const dayNum = String(dayShifted.getUTCDate()).padStart(2, '0');
    dayDates[d.key] = `${month} ${dayNum}`;
  });

  return { startUnix, endUnix, dayDates };
}

export function formatBroadcastClock(
  unixSeconds: number,
  mode: TimezoneMode,
  refDate = new Date()
): string {
  const zoned = toZonedUtcDate(unixSeconds, mode, refDate);
  const hh = String(zoned.getUTCHours()).padStart(2, '0');
  const mm = String(zoned.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function classifyBroadcastState(airingAt: number, nowUnix: number): BroadcastState {
  const delta = airingAt - nowUnix;
  if (delta > 0) return 'upcoming';
  if (delta >= -LIVE_EPISODE_WINDOW_SECONDS) return 'live';
  return 'aired';
}

export function formatRelativeCountdown(secondsDelta: number): string {
  if (secondsDelta > 0) {
    const days = Math.floor(secondsDelta / 86400);
    const hours = Math.floor((secondsDelta % 86400) / 3600);
    const mins = Math.floor((secondsDelta % 3600) / 60);
    const secs = Math.floor(secondsDelta % 60);

    if (days > 0) {
      return `IN ${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
    }
    if (hours > 0) {
      return `IN ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
    }
    return `IN ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }

  const elapsed = Math.abs(secondsDelta);
  if (elapsed <= LIVE_EPISODE_WINDOW_SECONDS) {
    const minsInto = Math.max(1, Math.floor(elapsed / 60));
    return `ON AIR • ${minsInto}m IN`;
  }

  const hoursAgo = Math.floor(elapsed / 3600);
  const daysAgo = Math.floor(hoursAgo / 24);
  if (daysAgo > 0) {
    return `AIRED ${daysAgo}d AGO`;
  }
  if (hoursAgo > 0) {
    return `AIRED ${hoursAgo}h AGO`;
  }
  return `AIRED ${Math.max(1, Math.floor(elapsed / 60))}m AGO`;
}

export function groupScheduleByWeekDay(
  items: AiringScheduleItem[],
  mode: TimezoneMode,
  now = new Date()
): Record<WeekDayKey, ClassifiedScheduleItem[]> {
  const nowUnix = Math.floor(now.getTime() / 1000);
  const grouped: Record<WeekDayKey, ClassifiedScheduleItem[]> = {
    monday: [],
    tuesday: [],
    wednesday: [],
    thursday: [],
    friday: [],
    saturday: [],
    sunday: [],
  };

  const seenIds = new Set<string>();

  for (const item of items) {
    const dedupeKey = `${item.media.id}-${item.episode}-${item.airingAt}`;
    if (seenIds.has(dedupeKey)) continue;
    seenIds.add(dedupeKey);

    const dayKey = getDayKeyForTimestamp(item.airingAt, mode, now);
    const secondsDelta = item.airingAt - nowUnix;
    const state = classifyBroadcastState(item.airingAt, nowUnix);
    const formattedTime = formatBroadcastClock(item.airingAt, mode, now);

    grouped[dayKey].push({
      ...item,
      dayKey,
      state,
      formattedTime,
      secondsDelta,
    });
  }

  for (const key of Object.keys(grouped) as WeekDayKey[]) {
    grouped[key].sort((a, b) => a.airingAt - b.airingAt);
  }

  return grouped;
}

export function getDisplayTitle(media: AnimeMedia): string {
  return media.title.english || media.title.romaji || media.title.native || 'Untitled Anime';
}

export function stripHtmlTags(raw: string | null | undefined): string {
  if (!raw) return 'No synopsis available yet for this broadcast.';
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}
