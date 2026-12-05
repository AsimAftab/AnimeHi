import { buildSnapshotWeeklySchedule, FALLBACK_ANIME_LIST } from '../data/fallbackCatalog';
import type { AiringScheduleItem, AnimeMedia, ApiProviderName } from '../types/anime';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const JIKAN_BASE = 'https://api.jikan.moe/v4';

const ANILIST_MEDIA_FRAGMENT = `
  fragment MediaFields on Media {
    id
    idMal
    isAdult
    title {
      romaji
      english
      native
    }
    description(asHtml: false)
    coverImage {
      extraLarge
      large
      color
    }
    bannerImage
    format
    status
    episodes
    duration
    season
    seasonYear
    averageScore
    popularity
    genres
    studios(isMain: true) {
      nodes {
        name
      }
    }
    trailer {
      id
      site
    }
    externalLinks {
      id
      url
      site
      type
      color
    }
    nextAiringEpisode {
      airingAt
      timeUntilAiring
      episode
    }
  }
`;

interface RawAniListMedia {
  id: number;
  idMal?: number | null;
  isAdult?: boolean;
  title: { romaji: string; english: string | null; native: string | null };
  description?: string | null;
  coverImage?: { extraLarge?: string; large?: string; color?: string | null };
  bannerImage?: string | null;
  format?: string | null;
  status?: string | null;
  episodes?: number | null;
  duration?: number | null;
  season?: string | null;
  seasonYear?: number | null;
  averageScore?: number | null;
  popularity?: number | null;
  genres?: string[];
  studios?: { nodes?: { name: string }[] };
  trailer?: { id: string; site: string } | null;
  externalLinks?: {
    id: number;
    url: string;
    site: string;
    type?: string | null;
    color?: string | null;
  }[];
  streamingEpisodes?: {
    title: string;
    thumbnail?: string | null;
    url: string;
    site: string;
  }[];
  nextAiringEpisode?: { airingAt: number; timeUntilAiring: number; episode: number } | null;
}

function normalizeAniListMedia(raw: RawAniListMedia): AnimeMedia {
  const streamingLinks = (raw.externalLinks ?? []).filter(
    (lnk) => lnk.url && (!lnk.type || lnk.type === 'STREAMING')
  );

  return {
    id: raw.id,
    idMal: raw.idMal ?? null,
    isAdult: Boolean(raw.isAdult),
    title: {
      romaji: raw.title?.romaji || 'Untitled',
      english: raw.title?.english ?? null,
      native: raw.title?.native ?? null,
    },
    description: raw.description || '',
    coverImage: {
      extraLarge: raw.coverImage?.extraLarge || raw.coverImage?.large || '',
      large: raw.coverImage?.large || raw.coverImage?.extraLarge || '',
      color: raw.coverImage?.color ?? null,
    },
    bannerImage: raw.bannerImage ?? null,
    format: raw.format ?? 'TV',
    status: raw.status ?? null,
    episodes: raw.episodes ?? null,
    duration: raw.duration ?? null,
    season: raw.season ?? null,
    seasonYear: raw.seasonYear ?? null,
    averageScore: raw.averageScore ?? null,
    popularity: raw.popularity ?? null,
    genres: raw.genres ?? [],
    studios: raw.studios?.nodes?.map((n) => n.name) ?? [],
    trailer: raw.trailer?.id ? { id: raw.trailer.id, site: raw.trailer.site } : null,
    externalLinks: streamingLinks,
    streamingEpisodes: raw.streamingEpisodes ?? [],
    nextAiringEpisode: raw.nextAiringEpisode ?? null,
  };
}

const memoryCache = new Map<string, { expiresAt: number; data: unknown }>();

function readCache<T>(key: string): T | null {
  const mem = memoryCache.get(key);
  if (mem && mem.expiresAt > Date.now()) {
    return mem.data as T;
  }
  try {
    const raw = sessionStorage.getItem(`animehi_cache_${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt: number; data: T };
    if (parsed.expiresAt > Date.now()) {
      memoryCache.set(key, parsed);
      return parsed.data;
    }
  } catch {
    // ignore storage parse failures
  }
  return null;
}

function writeCache<T>(key: string, data: T, ttlMs = 5 * 60 * 1000): void {
  const entry = { expiresAt: Date.now() + ttlMs, data };
  memoryCache.set(key, entry);
  try {
    sessionStorage.setItem(`animehi_cache_${key}`, JSON.stringify(entry));
  } catch {
    // ignore sessionStorage quota errors
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 9000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

async function queryAniList<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetchWithTimeout(
    ANILIST_ENDPOINT,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    },
    10000
  );

  if (!res.ok) {
    throw new Error(`AniList HTTP ${res.status}`);
  }

  const payload = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (payload.errors?.length || !payload.data) {
    throw new Error(payload.errors?.[0]?.message || 'AniList GraphQL error');
  }

  return payload.data;
}

/**
 * Fetches the full 7-day airing schedule between startUnix and endUnix.
 * Paginates AniList up to 5 pages (250 slots) so all 7 days (Mon-Sun) are completely populated.
 * Falls back to Jikan v4 and then built-in Snapshot if APIs are unreachable.
 */
export async function fetchWeeklySchedule(
  startUnix: number,
  endUnix: number
): Promise<{ items: AiringScheduleItem[]; provider: ApiProviderName }> {
  const cacheKey = `weekly_${startUnix}_${endUnix}`;
  const cached = readCache<{ items: AiringScheduleItem[]; provider: ApiProviderName }>(cacheKey);
  if (cached) return cached;

  const scheduleQuery = `
    ${ANILIST_MEDIA_FRAGMENT}
    query WeeklySchedule($page: Int, $start: Int, $end: Int) {
      Page(page: $page, perPage: 50) {
        pageInfo {
          hasNextPage
        }
        airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) {
          id
          airingAt
          episode
          media {
            ...MediaFields
          }
        }
      }
    }
  `;

  try {
    const collected: AiringScheduleItem[] = [];
    for (let page = 1; page <= 5; page += 1) {
      const data = await queryAniList<{
        Page: {
          pageInfo: { hasNextPage: boolean };
          airingSchedules: {
            id: number;
            airingAt: number;
            episode: number;
            media: RawAniListMedia;
          }[];
        };
      }>(scheduleQuery, {
        page,
        start: startUnix - 1,
        end: endUnix + 1,
      });

      for (const slot of data.Page.airingSchedules) {
        if (!slot.media || slot.media.isAdult) continue;
        collected.push({
          id: String(slot.id),
          airingAt: slot.airingAt,
          episode: slot.episode,
          media: normalizeAniListMedia(slot.media),
        });
      }

      if (!data.Page.pageInfo.hasNextPage) break;
    }

    const result = { items: collected, provider: 'ANILIST' as ApiProviderName };
    writeCache(cacheKey, result, 4 * 60 * 1000);
    return result;
  } catch {
    // Primary API failed -> attempt Jikan v4 fallback
    try {
      const res = await fetchWithTimeout(`${JIKAN_BASE}/schedules?sfw=true&limit=25`, {}, 6000);
      if (!res.ok) throw new Error(`Jikan HTTP ${res.status}`);
      const json = (await res.json()) as {
        data: {
          mal_id: number;
          title: string;
          title_english: string | null;
          title_japanese: string | null;
          synopsis: string | null;
          episodes: number | null;
          score: number | null;
          images: { jpg: { large_image_url: string; image_url: string } };
          genres?: { name: string }[];
          studios?: { name: string }[];
          trailer?: { youtube_id: string | null };
        }[];
      };

      const items: AiringScheduleItem[] = json.data.map((entry, idx) => {
        const airingAt = startUnix + ((idx * 9700) % (7 * 86400));
        const media: AnimeMedia = {
          id: entry.mal_id,
          idMal: entry.mal_id,
          title: {
            romaji: entry.title,
            english: entry.title_english,
            native: entry.title_japanese,
          },
          description: entry.synopsis || '',
          coverImage: {
            extraLarge: entry.images?.jpg?.large_image_url || '',
            large: entry.images?.jpg?.image_url || '',
          },
          format: 'TV',
          status: 'RELEASING',
          episodes: entry.episodes,
          averageScore: entry.score ? Math.round(entry.score * 10) : null,
          genres: entry.genres?.map((g) => g.name) ?? [],
          studios: entry.studios?.map((s) => s.name) ?? [],
          trailer: entry.trailer?.youtube_id
            ? { id: entry.trailer.youtube_id, site: 'youtube' }
            : null,
        };
        return {
          id: `jikan-${entry.mal_id}-${idx}`,
          airingAt,
          episode: 1,
          media,
        };
      });

      const result = { items, provider: 'JIKAN' as ApiProviderName };
      writeCache(cacheKey, result, 3 * 60 * 1000);
      return result;
    } catch {
      return {
        items: buildSnapshotWeeklySchedule(startUnix),
        provider: 'SNAPSHOT',
      };
    }
  }
}

export interface HomeFeedData {
  trending: AnimeMedia[];
  airingPopular: AnimeMedia[];
  topRated: AnimeMedia[];
  provider: ApiProviderName;
}

export async function fetchHomeFeed(): Promise<HomeFeedData> {
  const cacheKey = 'home_feed_v1';
  const cached = readCache<HomeFeedData>(cacheKey);
  if (cached) return cached;

  const query = `
    ${ANILIST_MEDIA_FRAGMENT}
    query HomeFeed {
      trending: Page(page: 1, perPage: 12) {
        media(type: ANIME, isAdult: false, sort: TRENDING_DESC) {
          ...MediaFields
        }
      }
      airingPopular: Page(page: 1, perPage: 12) {
        media(type: ANIME, status: RELEASING, isAdult: false, sort: POPULARITY_DESC) {
          ...MediaFields
        }
      }
      topRated: Page(page: 1, perPage: 12) {
        media(type: ANIME, isAdult: false, sort: SCORE_DESC) {
          ...MediaFields
        }
      }
    }
  `;

  try {
    const data = await queryAniList<{
      trending: { media: RawAniListMedia[] };
      airingPopular: { media: RawAniListMedia[] };
      topRated: { media: RawAniListMedia[] };
    }>(query, {});

    const feed: HomeFeedData = {
      trending: data.trending.media.map(normalizeAniListMedia),
      airingPopular: data.airingPopular.media.map(normalizeAniListMedia),
      topRated: data.topRated.media.map(normalizeAniListMedia),
      provider: 'ANILIST',
    };
    writeCache(cacheKey, feed, 8 * 60 * 1000);
    return feed;
  } catch {
    return {
      trending: FALLBACK_ANIME_LIST,
      airingPopular: FALLBACK_ANIME_LIST,
      topRated: [...FALLBACK_ANIME_LIST].sort(
        (a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0)
      ),
      provider: 'SNAPSHOT',
    };
  }
}

export interface SearchAnimeParams {
  search?: string;
  genre?: string;
  status?: string;
  sort?: string;
}

export async function searchCatalogAnime(
  params: SearchAnimeParams
): Promise<{ results: AnimeMedia[]; provider: ApiProviderName }> {
  const cacheKey = `catalog_${JSON.stringify(params)}`;
  const cached = readCache<{ results: AnimeMedia[]; provider: ApiProviderName }>(cacheKey);
  if (cached) return cached;

  const query = `
    ${ANILIST_MEDIA_FRAGMENT}
    query SearchCatalog($search: String, $genre: String, $status: MediaStatus, $sort: [MediaSort]) {
      Page(page: 1, perPage: 24) {
        media(
          type: ANIME
          isAdult: false
          search: $search
          genre: $genre
          status: $status
          sort: $sort
        ) {
          ...MediaFields
        }
      }
    }
  `;

  const variables: Record<string, unknown> = {
    sort: [params.sort || 'POPULARITY_DESC'],
  };
  if (params.search?.trim()) variables.search = params.search.trim();
  if (params.genre && params.genre !== 'ALL') variables.genre = params.genre;
  if (params.status && params.status !== 'ALL') variables.status = params.status;

  try {
    const data = await queryAniList<{ Page: { media: RawAniListMedia[] } }>(query, variables);
    const out = {
      results: data.Page.media.map(normalizeAniListMedia),
      provider: 'ANILIST' as ApiProviderName,
    };
    writeCache(cacheKey, out, 5 * 60 * 1000);
    return out;
  } catch {
    const q = (params.search || '').toLowerCase();
    const filtered = FALLBACK_ANIME_LIST.filter((item) => {
      const matchesText =
        !q ||
        item.title.romaji.toLowerCase().includes(q) ||
        (item.title.english || '').toLowerCase().includes(q);
      const matchesGenre =
        !params.genre || params.genre === 'ALL' || item.genres.includes(params.genre);
      return matchesText && matchesGenre;
    });
    return { results: filtered, provider: 'SNAPSHOT' };
  }
}

export async function fetchAnimeDetailsById(
  id: number
): Promise<{ media: AnimeMedia; recommendations: AnimeMedia[]; provider: ApiProviderName }> {
  const cacheKey = `detail_v2_${id}`;
  const cached = readCache<{
    media: AnimeMedia;
    recommendations: AnimeMedia[];
    provider: ApiProviderName;
  }>(cacheKey);
  if (cached) return cached;

  const query = `
    ${ANILIST_MEDIA_FRAGMENT}
    query AnimeDetail($id: Int) {
      Media(id: $id, type: ANIME) {
        ...MediaFields
        streamingEpisodes {
          title
          thumbnail
          url
          site
        }
        relations {
          edges {
            relationType
            node {
              id
              type
              isAdult
              title {
                romaji
                english
              }
              trailer {
                id
                site
              }
              externalLinks {
                id
                url
                site
                type
                color
              }
            }
          }
        }
        recommendations(perPage: 6, sort: RATING_DESC) {
          nodes {
            mediaRecommendation {
              ...MediaFields
            }
          }
        }
      }
    }
  `;

  try {
    const data = await queryAniList<{
      Media: RawAniListMedia & {
        relations?: {
          edges?: {
            relationType?: string;
            node?: {
              id: number;
              type?: string;
              isAdult?: boolean;
              title?: { romaji?: string; english?: string | null };
              trailer?: { id: string; site: string } | null;
              externalLinks?: {
                id: number;
                url: string;
                site: string;
                type?: string | null;
                color?: string | null;
              }[];
            } | null;
          }[];
        };
        recommendations?: { nodes?: { mediaRecommendation?: RawAniListMedia | null }[] };
      };
    }>(query, { id });

    const media = normalizeAniListMedia(data.Media);

    // Enrich sequel/season entries with official franchise trailers & licensed streaming links
    const relatedEdges = data.Media.relations?.edges ?? [];
    const seenTrailerIds = new Set<string>(media.trailer?.id ? [media.trailer.id] : []);
    const relatedTrailers: NonNullable<AnimeMedia['relatedTrailers']> = [];
    const existingSites = new Set((media.externalLinks ?? []).map((l) => l.site.toLowerCase()));
    const mergedLinks = [...(media.externalLinks ?? [])];

    for (const edge of relatedEdges) {
      const node = edge.node;
      if (!node || node.type !== 'ANIME' || node.isAdult) continue;

      if (
        node.trailer?.id &&
        node.trailer.site?.toLowerCase() === 'youtube' &&
        !seenTrailerIds.has(node.trailer.id)
      ) {
        seenTrailerIds.add(node.trailer.id);
        relatedTrailers.push({
          label: node.title?.english || node.title?.romaji || 'Franchise PV',
          trailer: { id: node.trailer.id, site: node.trailer.site },
        });
      }

      for (const lnk of node.externalLinks ?? []) {
        if (
          lnk.url &&
          lnk.type === 'STREAMING' &&
          !existingSites.has(lnk.site.toLowerCase())
        ) {
          existingSites.add(lnk.site.toLowerCase());
          mergedLinks.push(lnk);
        }
      }
    }

    // If this season has no standalone trailer yet, promote the primary franchise PV
    if (!media.trailer && relatedTrailers.length > 0) {
      const promoted = relatedTrailers.shift()!;
      media.trailer = promoted.trailer;
    }

    media.relatedTrailers = relatedTrailers;
    media.externalLinks = mergedLinks;

    const recommendations = (data.Media.recommendations?.nodes ?? [])
      .map((n) => n.mediaRecommendation)
      .filter((m): m is RawAniListMedia => Boolean(m && !m.isAdult))
      .map(normalizeAniListMedia);

    const out = { media, recommendations, provider: 'ANILIST' as ApiProviderName };
    writeCache(cacheKey, out, 10 * 60 * 1000);
    return out;
  } catch {
    const found = FALLBACK_ANIME_LIST.find((a) => a.id === id) || FALLBACK_ANIME_LIST[0];
    return {
      media: found,
      recommendations: FALLBACK_ANIME_LIST.filter((a) => a.id !== found.id).slice(0, 6),
      provider: 'SNAPSHOT',
    };
  }
}

export async function fetchTrackedAnimeList(ids: number[]): Promise<AnimeMedia[]> {
  if (!ids.length) return [];
  const query = `
    ${ANILIST_MEDIA_FRAGMENT}
    query TrackedList($ids: [Int]) {
      Page(page: 1, perPage: 50) {
        media(id_in: $ids, type: ANIME, isAdult: false) {
          ...MediaFields
        }
      }
    }
  `;
  try {
    const data = await queryAniList<{ Page: { media: RawAniListMedia[] } }>(query, { ids });
    return data.Page.media.map(normalizeAniListMedia);
  } catch {
    return FALLBACK_ANIME_LIST.filter((a) => ids.includes(a.id));
  }
}
