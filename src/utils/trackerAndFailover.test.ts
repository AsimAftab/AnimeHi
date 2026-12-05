import { describe, expect, it } from 'vitest';
import {
  classifyBroadcastState,
  getDayKeyForTimestamp,
  getWeekBoundsUnix,
  groupScheduleByWeekDay,
} from './schedule';
import {
  buildServersForEpisode,
  interpolateServerTemplate,
  selectNextHealthyServer,
} from './serverFailover';
import { FALLBACK_ANIME_LIST } from '../data/fallbackCatalog';
import type { CustomServerConfig } from '../types/anime';

describe('Weekly & Daily Broadcast Schedule Engine', () => {
  it('maps JST timestamps across midnight boundaries to the accurate weekday including Sunday', () => {
    // 2026-12-06T16:30:00Z -> 2026-12-07 01:30:00 JST (Monday in JST, Sunday in UTC)
    const sunUtcMonJst = Math.floor(Date.parse('2026-12-06T16:30:00Z') / 1000);
    expect(getDayKeyForTimestamp(sunUtcMonJst, 'JST')).toBe('monday');

    // 2026-12-06T10:00:00Z -> 2026-12-06 19:00:00 JST (Sunday in JST)
    const sunJst = Math.floor(Date.parse('2026-12-06T10:00:00Z') / 1000);
    expect(getDayKeyForTimestamp(sunJst, 'JST')).toBe('sunday');
  });

  it('computes exact 7-day Monday..Sunday bounds and classifies aired, live, and upcoming slots', () => {
    const refNow = new Date('2026-12-09T12:00:00Z'); // Wednesday
    const nowUnix = Math.floor(refNow.getTime() / 1000);
    const bounds = getWeekBoundsUnix('JST', 0, refNow);

    expect(bounds.endUnix - bounds.startUnix).toBe(7 * 86400 - 1);

    expect(classifyBroadcastState(nowUnix - 3600, nowUnix)).toBe('aired');
    expect(classifyBroadcastState(nowUnix - 600, nowUnix)).toBe('live');
    expect(classifyBroadcastState(nowUnix + 1800, nowUnix)).toBe('upcoming');

    const sampleMedia = FALLBACK_ANIME_LIST[0];
    const grouped = groupScheduleByWeekDay(
      [
        { id: '1', airingAt: nowUnix + 600, episode: 5, media: sampleMedia },
        // duplicate slot should be deduplicated
        { id: '1-dup', airingAt: nowUnix + 600, episode: 5, media: sampleMedia },
      ],
      'JST',
      refNow
    );

    const wedSlots = grouped.wednesday;
    expect(wedSlots).toHaveLength(1);
    expect(wedSlots[0].state).toBe('upcoming');
  });
});

describe('Multi-Server Failover & Custom Source Engine', () => {
  const sampleAnime = FALLBACK_ANIME_LIST[0];

  it('interpolates custom server URL templates and places enabled custom servers first', () => {
    const custom: CustomServerConfig[] = [
      {
        id: 'custom-1',
        name: 'Primary Self-Hosted CDN',
        region: 'East Asia',
        protocol: 'hls',
        audioType: 'SUB',
        urlTemplate: 'https://cdn.example.com/{slug}/{anilistId}/ep-{episode}.m3u8',
        enabled: true,
      },
    ];

    const url = interpolateServerTemplate(custom[0].urlTemplate, sampleAnime, 7);
    expect(url).toBe('https://cdn.example.com/sousou-no-frieren/154587/ep-7.m3u8');

    const servers = buildServersForEpisode(sampleAnime, 7, custom);
    expect(servers[0].id).toBe('custom-1');
    expect(servers.length).toBeGreaterThanOrEqual(5);
  });

  it('cascades automatically past failed and simulated-offline servers and returns null when all are down', () => {
    const servers = buildServersForEpisode(sampleAnime, 3, []);
    const s0 = servers[0];
    const s1 = servers[1];
    const s2 = servers[2];

    // If s0 fails and s1 is simulated offline, failover must jump directly to s2
    const next = selectNextHealthyServer(servers, s0.id, new Set([s0.id]), [s1.id]);
    expect(next?.id).toBe(s2.id);

    // If every server is offline, returns null cleanly
    const allIds = servers.map((s) => s.id);
    const exhausted = selectNextHealthyServer(servers, s0.id, new Set(allIds), []);
    expect(exhausted).toBeNull();
  });
});
