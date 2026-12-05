import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Server,
  Settings2,
  ShieldAlert,
  WifiOff,
  Zap,
} from 'lucide-react';
import type {
  AnimeMedia,
  FailoverLogEntry,
  ServerProbeResult,
  StreamServer,
} from '../types/anime';
import {
  buildServersForEpisode,
  probeServerHealth,
  selectNextHealthyServer,
} from '../utils/serverFailover';
import { getDisplayTitle } from '../utils/schedule';
import { useAppState } from '../context/AppStateContext';

interface MultiServerPlayerProps {
  anime: AnimeMedia;
  episode: number;
}

export const MultiServerPlayer: React.FC<MultiServerPlayerProps> = ({ anime, episode }) => {
  const {
    customServers,
    simulatedOfflineIds,
    toggleSimulatedOffline,
    resetSimulatedOffline,
    recordEpisodeWatch,
    setServerModalOpen,
  } = useAppState();

  const servers = useMemo(
    () => buildServersForEpisode(anime, episode, customServers),
    [anime, episode, customServers]
  );

  const [activeServerId, setActiveServerId] = useState<string>(() => servers[0]?.id ?? '');
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const [probeMap, setProbeMap] = useState<Record<string, ServerProbeResult>>({});
  const [failoverLogs, setFailoverLogs] = useState<FailoverLogEntry[]>([]);
  const [isStreamLoading, setIsStreamLoading] = useState<boolean>(true);
  const [allDownError, setAllDownError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const resumeTimeRef = useRef<number>(0);

  const activeServer: StreamServer | undefined =
    servers.find((s) => s.id === activeServerId) ?? servers[0];

  // Reset failed server list when switching anime or episode
  useEffect(() => {
    setFailedIds(new Set());
    setAllDownError(null);
    resumeTimeRef.current = 0;
    const initialHealthy =
      servers.find((s) => !simulatedOfflineIds.includes(s.id)) ?? servers[0];
    if (initialHealthy) {
      setActiveServerId(initialHealthy.id);
    }
  }, [anime.id, episode]);

  // Ensure activeServerId stays valid if custom server list changes
  useEffect(() => {
    if (!servers.some((s) => s.id === activeServerId) && servers[0]) {
      setActiveServerId(servers[0].id);
    }
  }, [servers, activeServerId]);

  const runHealthProbes = useCallback(async () => {
    const checkingState: Record<string, ServerProbeResult> = {};
    for (const s of servers) {
      checkingState[s.id] = {
        serverId: s.id,
        state: 'checking',
        latencyMs: null,
        checkedAt: Date.now(),
      };
    }
    setProbeMap((prev) => ({ ...prev, ...checkingState }));

    const results = await Promise.all(
      servers.map((s) => probeServerHealth(s, simulatedOfflineIds))
    );
    const nextMap: Record<string, ServerProbeResult> = {};
    for (const r of results) {
      nextMap[r.serverId] = r;
    }
    setProbeMap(nextMap);
  }, [servers, simulatedOfflineIds]);

  useEffect(() => {
    void runHealthProbes();
  }, [runHealthProbes]);

  const triggerFailover = useCallback(
    (fromServer: StreamServer, reason: string) => {
      if (videoRef.current && videoRef.current.currentTime > 1) {
        resumeTimeRef.current = videoRef.current.currentTime;
      }

      setFailedIds((prevFailed) => {
        const updatedFailed = new Set(prevFailed);
        updatedFailed.add(fromServer.id);

        const nextServer = selectNextHealthyServer(
          servers,
          fromServer.id,
          updatedFailed,
          simulatedOfflineIds
        );

        if (nextServer) {
          setAllDownError(null);
          setActiveServerId(nextServer.id);
          setFailoverLogs((logs) => [
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: Date.now(),
              fromServerCode: fromServer.code,
              fromServerName: fromServer.name,
              toServerCode: nextServer.code,
              toServerName: nextServer.name,
              reason,
            },
            ...logs.slice(0, 5),
          ]);
        } else {
          setAllDownError(
            'All configured streaming servers are currently unreachable or marked offline. Restore servers below or add a custom media source.'
          );
        }

        return updatedFailed;
      });
    },
    [servers, simulatedOfflineIds]
  );

  // Immediately fail over if the currently playing server is simulated offline
  useEffect(() => {
    if (activeServer && simulatedOfflineIds.includes(activeServer.id)) {
      triggerFailover(activeServer, 'Server node went offline (Health Monitor)');
    }
  }, [activeServer, simulatedOfflineIds, triggerFailover]);

  // Attach HLS.js or direct MP4 source when activeServer changes
  useEffect(() => {
    if (!activeServer) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (simulatedOfflineIds.includes(activeServer.id)) {
      return;
    }

    if (activeServer.protocol === 'embed') {
      setIsStreamLoading(false);
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    setIsStreamLoading(true);
    let didLoad = false;

    const startupWatchdog = window.setTimeout(() => {
      if (!didLoad) {
        triggerFailover(activeServer, 'Stream manifest timeout (>9s)');
      }
    }, 9000);

    const handleLoadedMetadata = () => {
      didLoad = true;
      setIsStreamLoading(false);
      window.clearTimeout(startupWatchdog);
      if (resumeTimeRef.current > 1 && video.duration > resumeTimeRef.current + 2) {
        video.currentTime = resumeTimeRef.current;
      }
    };

    if (activeServer.protocol === 'hls' && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        manifestLoadingTimeOut: 7500,
        manifestLoadingMaxRetry: 1,
        levelLoadingTimeOut: 7500,
      });
      hlsRef.current = hls;
      hls.loadSource(activeServer.url);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        didLoad = true;
        setIsStreamLoading(false);
        window.clearTimeout(startupWatchdog);
        if (resumeTimeRef.current > 1) {
          video.currentTime = resumeTimeRef.current;
        }
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          window.clearTimeout(startupWatchdog);
          hls.destroy();
          hlsRef.current = null;
          triggerFailover(
            activeServer,
            `HLS fatal ${data.type}: ${data.details || 'stream unreachable'}`
          );
        }
      });

      video.addEventListener('loadedmetadata', handleLoadedMetadata);
      return () => {
        window.clearTimeout(startupWatchdog);
        video.removeEventListener('loadedmetadata', handleLoadedMetadata);
        hls.destroy();
        hlsRef.current = null;
      };
    }

    // Native HLS (Safari) or Direct MP4
    video.src = activeServer.url;
    video.load();

    const handleVideoError = () => {
      window.clearTimeout(startupWatchdog);
      triggerFailover(activeServer, 'Media transport error / HTTP stream failure');
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('error', handleVideoError);

    return () => {
      window.clearTimeout(startupWatchdog);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('error', handleVideoError);
    };
  }, [activeServer, simulatedOfflineIds, triggerFailover]);

  const handleManualServerSelect = (server: StreamServer) => {
    if (videoRef.current && videoRef.current.currentTime > 1) {
      resumeTimeRef.current = videoRef.current.currentTime;
    }
    // If user manually clicks a server that had simulated outage, restore it automatically
    if (simulatedOfflineIds.includes(server.id)) {
      toggleSimulatedOffline(server.id);
    }
    setFailedIds((prev) => {
      const next = new Set(prev);
      next.delete(server.id);
      return next;
    });
    setAllDownError(null);
    setActiveServerId(server.id);
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v || Math.floor(v.currentTime) % 5 !== 0) return;
    resumeTimeRef.current = v.currentTime;
    recordEpisodeWatch({
      animeId: anime.id,
      animeTitle: getDisplayTitle(anime),
      coverImage: anime.coverImage.large || anime.coverImage.extraLarge,
      episode,
      progressSeconds: Math.floor(v.currentTime),
      updatedAt: Date.now(),
      lastServerId: activeServer?.id,
    });
  };

  const latestFailover = failoverLogs[0] ?? null;

  return (
    <div>
      {/* Main Video Stage */}
      <div className="player-stage">
        <div className="player-viewport">
          {allDownError ? (
            <div style={{ padding: 28, textAlign: 'center', maxWidth: 500 }}>
              <ShieldAlert size={42} color="var(--vermilion)" style={{ marginBottom: 10 }} />
              <h3 style={{ margin: '0 0 8px', fontFamily: 'var(--font-display)' }}>
                ALL STREAM SERVERS OFFLINE
              </h3>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.88rem', marginBottom: 16 }}>
                {allDownError}
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-volt btn-sm"
                  onClick={() => {
                    resetSimulatedOffline();
                    setFailedIds(new Set());
                    setAllDownError(null);
                    if (servers[0]) setActiveServerId(servers[0].id);
                  }}
                >
                  <RefreshCw size={14} /> Restore All Servers
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setServerModalOpen(true)}
                >
                  <Settings2 size={14} /> Add Custom Server
                </button>
              </div>
            </div>
          ) : activeServer?.protocol === 'embed' ? (
            <iframe
              key={activeServer.id}
              src={activeServer.url}
              title={`${getDisplayTitle(anime)} - ${activeServer.name}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <>
              <video
                ref={videoRef}
                controls
                playsInline
                poster={anime.bannerImage || anime.coverImage.extraLarge}
                onTimeUpdate={handleTimeUpdate}
                onPlay={() =>
                  recordEpisodeWatch({
                    animeId: anime.id,
                    animeTitle: getDisplayTitle(anime),
                    coverImage: anime.coverImage.large || anime.coverImage.extraLarge,
                    episode,
                    progressSeconds: Math.floor(videoRef.current?.currentTime || 0),
                    updatedAt: Date.now(),
                    lastServerId: activeServer?.id,
                  })
                }
              />
              {isStreamLoading && (
                <div
                  style={{
                    position: 'absolute',
                    top: 14,
                    left: 14,
                    background: 'rgba(7,8,11,0.86)',
                    border: '1px solid var(--border-strong)',
                    padding: '6px 12px',
                    borderRadius: 4,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.73rem',
                    color: 'var(--volt)',
                    pointerEvents: 'none',
                  }}
                >
                  LOCKING SIGNAL // {activeServer?.code} ({activeServer?.name})...
                </div>
              )}
            </>
          )}
        </div>

        {/* Top/Bottom Player Telemetry Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 16px',
            background: '#090b10',
            borderTop: '1px solid var(--border-subtle)',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="pill pill-volt">
              ACTIVE: {activeServer?.code} • {activeServer?.name}
            </span>
            <span>EPISODE {episode}</span>
            <span style={{ color: 'var(--ink-muted)' }}>{activeServer?.qualityLabel}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {activeServer && !allDownError && (
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  padding: '4px 10px',
                  borderColor: 'rgba(255,59,29,0.55)',
                  color: '#ff7a66',
                }}
                onClick={() => toggleSimulatedOffline(activeServer.id)}
                title="Simulate active server going down to test automatic failover to backup server"
              >
                <Zap size={13} color="var(--vermilion)" />
                Simulate {activeServer.code} Crash (Test Auto-Failover)
              </button>
            )}
          </div>
        </div>

        {activeServer?.isDiagnostic && !allDownError && (
          <div
            style={{
              padding: '8px 16px',
              background: 'rgba(0, 229, 255, 0.1)',
              borderTop: '1px solid rgba(0, 229, 255, 0.35)',
              color: 'var(--cyan)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.74rem',
            }}
          >
            DIAGNOSTIC FAILOVER SIGNAL ACTIVE — Open-licensed test stream for verifying HLS/MP4
            server failover. Select an Official PV node below or attach your own media server in
            Custom Servers.
          </div>
        )}

        {/* Live Auto-Failover Alert Banner */}
        {latestFailover && (
          <div className="failover-banner" role="status">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={15} />
              <strong>AUTO-FAILOVER TRIGGERED:</strong> {latestFailover.fromServerCode} (
              {latestFailover.fromServerName}) failed [{latestFailover.reason}] → seamlessly
              switched to <strong>{latestFailover.toServerCode}</strong> (
              {latestFailover.toServerName})
            </span>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              style={{ padding: '3px 8px', fontSize: '0.7rem' }}
              onClick={() => setFailoverLogs([])}
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Multi-Server Selection Rack */}
      <div className="server-rack">
        <div className="server-rack-header">
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '1.02rem',
                textTransform: 'uppercase',
              }}
            >
              <Server size={16} color="var(--volt)" />
              Multi-Server Redundancy Rack ({servers.length} Nodes)
            </div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                color: 'var(--ink-secondary)',
                marginTop: 2,
              }}
            >
              If one server goes down or stalls, playback automatically switches to the next
              healthy node.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {simulatedOfflineIds.length > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-volt"
                onClick={() => {
                  resetSimulatedOffline();
                  setFailedIds(new Set());
                  setAllDownError(null);
                }}
              >
                Restore {simulatedOfflineIds.length} Simulated Offline
              </button>
            )}
            <button type="button" className="btn btn-sm btn-ghost" onClick={runHealthProbes}>
              <Activity size={13} /> Probe Latency
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setServerModalOpen(true)}
            >
              <Settings2 size={13} /> Custom Servers
            </button>
          </div>
        </div>

        <div className="server-buttons-grid">
          {servers.map((srv) => {
            const isCurrent = srv.id === activeServer?.id && !allDownError;
            const isSimDown = simulatedOfflineIds.includes(srv.id);
            const didFail = failedIds.has(srv.id);
            const probe = probeMap[srv.id];
            const isOffline = isSimDown || didFail || probe?.state === 'offline';

            return (
              <div
                key={srv.id}
                className={`server-node-btn ${isCurrent ? 'active' : ''} ${
                  isOffline ? 'offline' : ''
                }`}
                onClick={() => handleManualServerSelect(srv)}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.73rem',
                  }}
                >
                  <span style={{ fontWeight: 700, color: isCurrent ? 'var(--volt)' : 'var(--ink-primary)' }}>
                    {srv.code} • {srv.audioType}
                  </span>

                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      color: isOffline
                        ? 'var(--vermilion)'
                        : probe?.state === 'online'
                        ? 'var(--emerald)'
                        : 'var(--amber)',
                    }}
                  >
                    {isOffline ? (
                      <>
                        <WifiOff size={12} /> DOWN
                      </>
                    ) : probe?.state === 'online' ? (
                      <>
                        <CheckCircle2 size={12} /> {probe.latencyMs ?? 24}ms
                      </>
                    ) : (
                      'CHECKING'
                    )}
                  </span>
                </div>

                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                  }}
                >
                  {srv.name}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.7rem',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span>{srv.qualityLabel}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSimulatedOffline(srv.id);
                    }}
                    style={{
                      background: 'transparent',
                      border: '1px solid var(--border-strong)',
                      color: isSimDown ? 'var(--volt)' : 'var(--ink-secondary)',
                      borderRadius: 3,
                      padding: '1px 6px',
                      cursor: 'pointer',
                      fontSize: '0.65rem',
                    }}
                    title={
                      isSimDown
                        ? 'Bring this server back online'
                        : 'Simulate this server going offline'
                    }
                  >
                    {isSimDown ? 'RESTORE' : 'KILL NODE'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
