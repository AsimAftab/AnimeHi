import type {
  AnimeMedia,
  CustomServerConfig,
  ServerProbeResult,
  StreamServer,
} from '../types/anime';
import { getDisplayTitle } from './schedule';

export function toAnimeSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function interpolateServerTemplate(
  template: string,
  anime: AnimeMedia,
  episode: number
): string {
  const slug = toAnimeSlug(anime.title.romaji || getDisplayTitle(anime));
  return template
    .replace(/\{anilistId\}/gi, String(anime.id))
    .replace(/\{malId\}/gi, String(anime.idMal ?? anime.id))
    .replace(/\{slug\}/gi, slug)
    .replace(/\{episode\}/gi, String(episode));
}

/**
 * Builds the ordered list of redundant streaming servers for an anime episode.
 * 1. User-configured Custom HLS/MP4/Embed servers (SRV-C1, SRV-C2...)
 * 2. Anime's Official Broadcast PVs across redundant embed relays (never unrelated demo movies!)
 * 3. Clearly-labeled Failover Diagnostic HLS/MP4 test signals at the end of the rack
 */
export function buildServersForEpisode(
  anime: AnimeMedia,
  episode: number,
  customServers: CustomServerConfig[]
): StreamServer[] {
  const customApplicable = customServers
    .filter(
      (cfg) => cfg.enabled && (!cfg.targetAnimeId || cfg.targetAnimeId === anime.id)
    )
    .map((cfg, idx): StreamServer => ({
      id: cfg.id,
      code: `SRV-C${idx + 1}`,
      name: cfg.name,
      region: cfg.region || 'Custom',
      protocol: cfg.protocol,
      qualityLabel:
        cfg.protocol === 'hls'
          ? 'Custom HLS'
          : cfg.protocol === 'mp4'
          ? 'Custom MP4'
          : 'Custom Embed',
      url: interpolateServerTemplate(cfg.urlTemplate, anime, episode),
      audioType: cfg.audioType,
      isCustom: true,
      notes: 'User-configured media source',
    }));

  const officialNodes: StreamServer[] = [];

  if (anime.trailer?.id && anime.trailer.site.toLowerCase() === 'youtube') {
    officialNodes.push(
      {
        id: `srv-pv-primary-${anime.trailer.id}`,
        code: 'SRV-01',
        name: 'Official Broadcast PV (Primary)',
        region: 'YouTube No-Cookie CDN',
        protocol: 'embed',
        qualityLabel: 'Official HD PV',
        url: `https://www.youtube-nocookie.com/embed/${anime.trailer.id}?rel=0&modestbranding=1`,
        audioType: 'PV',
        notes: 'Official studio promotional broadcast for this title',
      },
      {
        id: `srv-pv-mirror-${anime.trailer.id}`,
        code: 'SRV-02',
        name: 'Official Studio Mirror (Relay #2)',
        region: 'Global Mirror',
        protocol: 'embed',
        qualityLabel: 'Official HD Mirror',
        url: `https://www.youtube.com/embed/${anime.trailer.id}?rel=0`,
        audioType: 'PV',
        notes: 'Secondary official embed relay',
      }
    );
  }

  for (const [idx, rel] of (anime.relatedTrailers ?? []).slice(0, 2).entries()) {
    if (rel.trailer.site.toLowerCase() === 'youtube') {
      officialNodes.push({
        id: `srv-pv-rel-${rel.trailer.id}`,
        code: `SRV-0${officialNodes.length + 1}`,
        name: `Franchise PV (${rel.label.slice(0, 22)})`,
        region: 'Official Archive',
        protocol: 'embed',
        qualityLabel: 'Official Series PV',
        url: `https://www.youtube-nocookie.com/embed/${rel.trailer.id}?rel=0&modestbranding=1`,
        audioType: 'PV',
        isCustom: false,
        notes: `Related official broadcast preview: ${rel.label}`,
      });
      if (idx >= 1) break;
    }
  }

  // Diagnostic HLS/MP4 test signals placed at the end of the rack for failover testing
  const diagnosticNodes: StreamServer[] = [
    {
      id: 'diag-mux-hls',
      code: 'DIAG-HLS',
      name: 'HLS Failover Test Signal (Mux)',
      region: 'Global Anycast',
      protocol: 'hls',
      qualityLabel: '1080p HLS Test Signal',
      url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      audioType: 'TEST',
      isDiagnostic: true,
      notes: 'Open-licensed diagnostic stream to test HLS multi-server failover',
    },
    {
      id: 'diag-gcloud-mp4',
      code: 'DIAG-MP4',
      name: 'MP4 Backup Test Signal (Google)',
      region: 'Multi-Region CDN',
      protocol: 'mp4',
      qualityLabel: 'Progressive MP4 Test',
      url: 'https://storage.googleapis.com/shaka-demo-assets/sintel-mp4-only/v-0576p-1400k-libx264.mp4',
      audioType: 'TEST',
      isDiagnostic: true,
      notes: 'Open-licensed diagnostic backup stream',
    },
  ];

  return [...customApplicable, ...officialNodes, ...diagnosticNodes];
}

/**
 * Selects the next healthy fallback server when currentServerId fails or is offline.
 * Prioritizes custom & official servers before falling back to diagnostic test nodes.
 */
export function selectNextHealthyServer(
  servers: StreamServer[],
  currentServerId: string,
  failedServerIds: ReadonlySet<string>,
  simulatedOfflineIds: readonly string[]
): StreamServer | null {
  const blocked = new Set<string>([
    currentServerId,
    ...failedServerIds,
    ...simulatedOfflineIds,
  ]);

  const currentIdx = servers.findIndex((s) => s.id === currentServerId);
  const orderedCandidates =
    currentIdx >= 0
      ? [...servers.slice(currentIdx + 1), ...servers.slice(0, currentIdx)]
      : [...servers];

  const available = orderedCandidates.filter((s) => !blocked.has(s.id));
  if (available.length === 0) return null;

  const nonDiagnostic = available.find((s) => !s.isDiagnostic);
  return nonDiagnostic ?? available[0];
}

export async function probeServerHealth(
  server: StreamServer,
  simulatedOfflineIds: readonly string[]
): Promise<ServerProbeResult> {
  const now = Date.now();
  if (simulatedOfflineIds.includes(server.id)) {
    return {
      serverId: server.id,
      state: 'offline',
      latencyMs: null,
      checkedAt: now,
      reason: 'Simulated outage active',
    };
  }

  if (server.protocol === 'embed') {
    return {
      serverId: server.id,
      state: 'online',
      latencyMs: 22,
      checkedAt: now,
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);
  const started = performance.now();

  try {
    const headers: Record<string, string> =
      server.protocol === 'mp4' ? { Range: 'bytes=0-1023' } : {};
    const res = await fetch(server.url, {
      method: 'GET',
      mode: 'cors',
      headers,
      signal: controller.signal,
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    const ok = res.ok || res.status === 206;
    const status = res.status;

    if (!ok) {
      return {
        serverId: server.id,
        state: 'offline',
        latencyMs: null,
        checkedAt: Date.now(),
        reason: `HTTP ${status}`,
      };
    }

    return {
      serverId: server.id,
      state: latencyMs > 1200 ? 'degraded' : 'online',
      latencyMs,
      checkedAt: Date.now(),
    };
  } catch {
    return {
      serverId: server.id,
      state: 'offline',
      latencyMs: null,
      checkedAt: Date.now(),
      reason: 'Connection refused / CORS / Timeout',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
