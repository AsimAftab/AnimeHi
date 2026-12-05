export type WeekDayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type TimezoneMode = 'LOCAL' | 'JST';

export type ApiProviderName = 'ANILIST' | 'JIKAN' | 'SNAPSHOT';

export type BroadcastState = 'aired' | 'live' | 'upcoming';

export interface AnimeTitle {
  romaji: string;
  english: string | null;
  native: string | null;
}

export interface AnimeTrailer {
  id: string;
  site: 'youtube' | 'dailymotion' | string;
}

export interface OfficialExternalLink {
  id: number;
  url: string;
  site: string;
  type?: string | null;
  color?: string | null;
}

export interface OfficialStreamingEpisode {
  title: string;
  thumbnail?: string | null;
  url: string;
  site: string;
}

export interface RelatedTrailerItem {
  label: string;
  trailer: AnimeTrailer;
}

export interface NextAiringInfo {
  airingAt: number; // Unix timestamp in seconds
  timeUntilAiring: number; // Seconds
  episode: number;
}

export interface AnimeMedia {
  id: number;
  idMal?: number | null;
  title: AnimeTitle;
  description: string;
  coverImage: {
    extraLarge: string;
    large: string;
    color?: string | null;
  };
  bannerImage?: string | null;
  format?: string | null;
  status?: string | null;
  episodes?: number | null;
  duration?: number | null;
  season?: string | null;
  seasonYear?: number | null;
  averageScore?: number | null;
  popularity?: number | null;
  genres: string[];
  studios: string[];
  trailer?: AnimeTrailer | null;
  relatedTrailers?: RelatedTrailerItem[];
  externalLinks?: OfficialExternalLink[];
  streamingEpisodes?: OfficialStreamingEpisode[];
  nextAiringEpisode?: NextAiringInfo | null;
  isAdult?: boolean;
}

export interface AiringScheduleItem {
  id: string;
  airingAt: number; // Unix seconds
  episode: number;
  media: AnimeMedia;
}

export interface ClassifiedScheduleItem extends AiringScheduleItem {
  dayKey: WeekDayKey;
  state: BroadcastState;
  formattedTime: string;
  secondsDelta: number; // positive = until airing, negative = elapsed since airing
}

export type StreamProtocol = 'hls' | 'mp4' | 'embed';

export type ServerHealthState = 'checking' | 'online' | 'degraded' | 'offline' | 'standby';

export interface StreamServer {
  id: string;
  code: string; // e.g., SRV-01
  name: string; // e.g., Alpha Edge CDN
  region: string; // e.g., APAC / Global
  protocol: StreamProtocol;
  qualityLabel: string; // e.g., 1080p Adaptive HLS
  url: string;
  audioType: 'SUB' | 'RAW' | 'DUB' | 'PV' | 'TEST';
  isCustom?: boolean;
  isDiagnostic?: boolean;
  notes?: string;
}

export interface CustomServerConfig {
  id: string;
  name: string;
  region: string;
  protocol: StreamProtocol;
  audioType: 'SUB' | 'RAW' | 'DUB';
  /**
   * Supports placeholders: {anilistId}, {malId}, {slug}, {episode}
   * Or can be locked to a specific animeId if targetAnimeId is set.
   */
  urlTemplate: string;
  targetAnimeId?: number | null;
  enabled: boolean;
}

export interface ServerProbeResult {
  serverId: string;
  state: ServerHealthState;
  latencyMs: number | null;
  checkedAt: number;
  reason?: string;
}

export interface FailoverLogEntry {
  id: string;
  timestamp: number;
  fromServerCode: string;
  fromServerName: string;
  toServerCode: string;
  toServerName: string;
  reason: string;
}

export interface WatchedEpisodeRecord {
  animeId: number;
  animeTitle: string;
  coverImage: string;
  episode: number;
  progressSeconds: number;
  updatedAt: number;
  lastServerId?: string;
}
