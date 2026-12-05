import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Star,
  Tv,
} from 'lucide-react';
import type { AnimeMedia } from '../types/anime';
import { fetchAnimeDetailsById } from '../services/animeApi';
import {
  formatBroadcastClock,
  formatRelativeCountdown,
  getDisplayTitle,
  stripHtmlTags,
} from '../utils/schedule';
import { useAppState } from '../context/AppStateContext';
import { MultiServerPlayer } from '../components/MultiServerPlayer';
import { AnimeCard } from '../components/AnimeCard';

export const WatchPage: React.FC = () => {
  const { animeId } = useParams<{ animeId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    isTracked,
    toggleTracked,
    watchedMap,
    getLastWatchedEpisode,
    timezoneMode,
    setApiProvider,
  } = useAppState();

  const numericId = Number(animeId) || 154587;
  const [anime, setAnime] = useState<AnimeMedia | null>(null);
  const [recommendations, setRecommendations] = useState<AnimeMedia[]>([]);
  const [loading, setLoading] = useState(true);

  const epFromQuery = Number(searchParams.get('ep'));
  const [selectedEp, setSelectedEp] = useState<number>(() =>
    epFromQuery > 0 ? epFromQuery : 1
  );

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchAnimeDetailsById(numericId).then((res) => {
      if (!mounted) return;
      setAnime(res.media);
      setRecommendations(res.recommendations);
      setApiProvider(res.provider);
      setLoading(false);

      if (!searchParams.get('ep')) {
        const last = getLastWatchedEpisode(res.media.id);
        if (last) {
          setSelectedEp(last.episode);
        } else if (res.media.nextAiringEpisode && res.media.nextAiringEpisode.episode > 1) {
          setSelectedEp(res.media.nextAiringEpisode.episode - 1);
        } else {
          setSelectedEp(1);
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, [numericId]);

  useEffect(() => {
    const qEp = Number(searchParams.get('ep'));
    if (qEp > 0 && qEp !== selectedEp) {
      setSelectedEp(qEp);
    }
  }, [searchParams]);

  const selectEpisode = (ep: number) => {
    setSelectedEp(ep);
    setSearchParams({ ep: String(ep) }, { replace: true });
  };

  const totalEpisodes = useMemo(() => {
    if (!anime) return 12;
    if (anime.episodes && anime.episodes > 0) return Math.min(anime.episodes, 100);
    if (anime.nextAiringEpisode) return Math.max(12, anime.nextAiringEpisode.episode);
    return 12;
  }, [anime]);

  const airedLimit = useMemo(() => {
    if (!anime) return totalEpisodes;
    if (anime.nextAiringEpisode) {
      return Math.max(1, anime.nextAiringEpisode.episode - 1);
    }
    return totalEpisodes;
  }, [anime, totalEpisodes]);

  if (loading || !anime) {
    return (
      <main className="container" style={{ paddingTop: 48, paddingBottom: 64 }}>
        <div
          style={{
            padding: 48,
            textAlign: 'center',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            fontFamily: 'var(--font-mono)',
            color: 'var(--volt)',
          }}
        >
          INITIALIZING MULTI-SERVER BROADCAST ROOM...
        </div>
      </main>
    );
  }

  const title = getDisplayTitle(anime);
  const tracked = isTracked(anime.id);
  const nextAiring = anime.nextAiringEpisode;
  const nextDelta = nextAiring
    ? nextAiring.airingAt - Math.floor(Date.now() / 1000)
    : null;

  return (
    <main className="container" style={{ paddingTop: 20, paddingBottom: 56 }}>
      {/* Top Breadcrumb + Next Broadcast Countdown Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-sm btn-ghost">
            <ArrowLeft size={14} /> Broadcast Hub
          </Link>
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: '1.12rem',
            }}
          >
            {title}
          </span>
          <span className="pill">EPISODE {selectedEp}</span>
        </div>

        {nextAiring && nextDelta !== null && (
          <div className="pill pill-volt" style={{ padding: '6px 12px' }}>
            <Clock size={13} />
            NEXT DROP: EP {nextAiring.episode} ({formatRelativeCountdown(nextDelta)} •{' '}
            {formatBroadcastClock(nextAiring.airingAt, timezoneMode)} {timezoneMode})
          </div>
        )}
      </div>

      {/* Theater Grid: Player + Episode Deck */}
      <div className="watch-layout">
        <div>
          <MultiServerPlayer anime={anime} episode={selectedEp} />

          {/* Episode Prev / Next + Track Bar */}
          <div
            style={{
              marginTop: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '12px 16px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={selectedEp <= 1}
                onClick={() => selectEpisode(Math.max(1, selectedEp - 1))}
                style={{ opacity: selectedEp <= 1 ? 0.45 : 1 }}
              >
                <ChevronLeft size={14} /> Prev Ep
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={selectedEp >= totalEpisodes}
                onClick={() => selectEpisode(Math.min(totalEpisodes, selectedEp + 1))}
                style={{ opacity: selectedEp >= totalEpisodes ? 0.45 : 1 }}
              >
                Next Ep <ChevronRight size={14} />
              </button>
            </div>

            <button
              type="button"
              className={`btn btn-sm ${tracked ? 'btn-volt' : ''}`}
              onClick={() => toggleTracked(anime.id)}
            >
              {tracked ? <Check size={14} /> : <Bookmark size={14} />}
              {tracked ? 'Tracked in Weekly Schedule' : 'Track Weekly Episodes'}
            </button>
          </div>

          {/* Anime Details Card */}
          <div className="anime-details-card">
            <img
              src={anime.coverImage.extraLarge || anime.coverImage.large}
              alt={title}
              style={{ width: 130, borderRadius: 4, objectFit: 'cover' }}
            />
            <div>
              <h1
                style={{
                  margin: '0 0 6px',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.5rem',
                }}
              >
                {title}
              </h1>
              {anime.title.native && (
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.78rem',
                    color: 'var(--ink-muted)',
                    marginBottom: 10,
                  }}
                >
                  {anime.title.romaji} • {anime.title.native}
                </div>
              )}

              <p
                style={{
                  color: 'var(--ink-secondary)',
                  fontSize: '0.9rem',
                  lineHeight: 1.65,
                  margin: '0 0 14px',
                }}
              >
                {stripHtmlTags(anime.description)}
              </p>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {anime.averageScore && (
                  <span className="pill pill-volt">
                    <Star size={12} fill="var(--volt)" /> {(anime.averageScore / 10).toFixed(1)}
                  </span>
                )}
                {anime.status && <span className="pill">{anime.status}</span>}
                {anime.season && anime.seasonYear && (
                  <span className="pill">
                    {anime.season} {anime.seasonYear}
                  </span>
                )}
                {anime.studios.map((s) => (
                  <span key={s} className="pill pill-cyan">
                    {s}
                  </span>
                ))}
                {anime.genres.map((g) => (
                  <span key={g} className="pill">
                    {g}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Side Episode Selector Deck + Official Licensed Streams */}
        <aside className="watch-sidebar">
          <div className="episode-panel">
            <div className="episode-panel-header">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                  }}
                >
                  Episodes ({airedLimit}/{totalEpisodes})
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.7rem',
                    color: 'var(--emerald)',
                  }}
                >
                  MULTI-SRV READY
                </span>
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                  color: 'var(--ink-secondary)',
                }}
              >
                Green = Watched • Volt = Next Broadcast
              </div>
            </div>

            <div className="episode-grid">
              {Array.from({ length: totalEpisodes }, (_, idx) => idx + 1).map((ep) => {
                const isWatched = Boolean(watchedMap[`${anime.id}:${ep}`]);
                const isUpcomingEp = nextAiring ? ep >= nextAiring.episode : false;
                const isActive = ep === selectedEp;
                const epMeta = anime.streamingEpisodes?.[ep - 1];

                return (
                  <button
                    key={ep}
                    type="button"
                    className={`ep-btn ${isActive ? 'active' : ''} ${
                      isWatched ? 'watched' : ''
                    }`}
                    style={{
                      borderColor:
                        !isActive && isUpcomingEp ? 'rgba(212,255,51,0.45)' : undefined,
                      color: !isActive && isUpcomingEp ? 'var(--volt)' : undefined,
                    }}
                    onClick={() => selectEpisode(ep)}
                    title={
                      epMeta?.title ||
                      (isUpcomingEp
                        ? `Episode ${ep} (Upcoming Broadcast)`
                        : `Episode ${ep}`)
                    }
                  >
                    <span>{String(ep).padStart(2, '0')}</span>
                    <span style={{ fontSize: '0.58rem', opacity: 0.85 }}>
                      {isUpcomingEp ? 'SOON' : isWatched ? 'SEEN' : 'PLAY'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Official Licensed Streaming Platforms */}
          <div className="official-streams-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Tv size={15} color="var(--volt)" />
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  textTransform: 'uppercase',
                }}
              >
                Official Licensed Streams
              </span>
            </div>

            {anime.streamingEpisodes?.[selectedEp - 1] && (
              <a
                href={anime.streamingEpisodes[selectedEp - 1].url}
                target="_blank"
                rel="noopener noreferrer"
                className="official-link-btn"
                style={{ borderColor: 'rgba(212,255,51,0.45)' }}
              >
                <span
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {anime.streamingEpisodes[selectedEp - 1].title} (
                  {anime.streamingEpisodes[selectedEp - 1].site})
                </span>
                <ExternalLink size={14} style={{ flexShrink: 0 }} />
              </a>
            )}

            {(anime.externalLinks ?? []).length > 0 ? (
              (anime.externalLinks ?? []).slice(0, 6).map((lnk) => (
                <a
                  key={lnk.id}
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="official-link-btn"
                >
                  <span>Watch Official on {lnk.site}</span>
                  <ExternalLink size={14} style={{ flexShrink: 0 }} />
                </a>
              ))
            ) : (
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.73rem',
                  color: 'var(--ink-secondary)',
                  lineHeight: 1.5,
                }}
              >
                Official regional distributor links pending on AniList. Use{' '}
                <strong>Custom Servers</strong> to attach authorized self-hosted HLS/MP4
                sources.
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <section className="section-block">
          <div className="section-header">
            <div className="section-title-wrap">
              <span className="section-eyebrow">SIMILAR FREQUENCIES</span>
              <h2 className="section-title">Recommended Next Watch</h2>
            </div>
          </div>
          <div className="anime-grid">
            {recommendations.map((rec) => (
              <AnimeCard key={rec.id} anime={rec} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
};
