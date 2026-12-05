import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, History, Play } from 'lucide-react';
import type { AnimeMedia } from '../types/anime';
import { fetchTrackedAnimeList } from '../services/animeApi';
import { useAppState } from '../context/AppStateContext';
import { AnimeCard } from '../components/AnimeCard';

export const WatchlistPage: React.FC = () => {
  const { trackedIds, watchedMap } = useAppState();
  const [trackedAnime, setTrackedAnime] = useState<AnimeMedia[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (trackedIds.length === 0) {
      setTrackedAnime([]);
      return;
    }
    setLoading(true);
    fetchTrackedAnimeList(trackedIds).then((list) => {
      if (!mounted) return;
      setTrackedAnime(list);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [trackedIds]);

  const recentHistory = useMemo(() => {
    return Object.values(watchedMap)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 8);
  }, [watchedMap]);

  return (
    <main className="container" style={{ paddingTop: 26, paddingBottom: 56 }}>
      <div className="section-header">
        <div className="section-title-wrap">
          <span className="section-eyebrow">PERSONAL BROADCAST RADAR</span>
          <h1 className="section-title" style={{ fontSize: '1.9rem' }}>
            <Bookmark size={21} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            My Tracked Anime & History
          </h1>
        </div>
      </div>

      {/* Continue Watching */}
      {recentHistory.length > 0 && (
        <section style={{ marginBottom: 38 }}>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '1.15rem',
              textTransform: 'uppercase',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 14,
            }}
          >
            <History size={17} color="var(--volt)" /> Continue Watching
          </h2>

          <div className="daily-strip-grid">
            {recentHistory.map((rec) => (
              <div key={`${rec.animeId}-${rec.episode}`} className="airing-slot-card">
                <Link to={`/watch/${rec.animeId}?ep=${rec.episode}`}>
                  <img src={rec.coverImage} alt={rec.animeTitle} className="slot-poster" />
                </Link>
                <div className="slot-info">
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.7rem',
                        color: 'var(--emerald)',
                      }}
                    >
                      EPISODE {rec.episode} • {Math.floor(rec.progressSeconds / 60)}m{' '}
                      {rec.progressSeconds % 60}s
                    </div>
                    <h3 className="slot-title">{rec.animeTitle}</h3>
                  </div>
                  <Link
                    to={`/watch/${rec.animeId}?ep=${rec.episode}`}
                    className="btn btn-sm btn-primary"
                    style={{ alignSelf: 'flex-start' }}
                  >
                    <Play size={12} fill="#fff" /> Resume
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tracked Shows */}
      <section>
        <h2
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '1.15rem',
            textTransform: 'uppercase',
            marginBottom: 14,
          }}
        >
          Tracked Shows ({trackedIds.length})
        </h2>

        {loading ? (
          <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--volt)', padding: 28 }}>
            SYNCING TRACKED SHOWS...
          </div>
        ) : trackedAnime.length === 0 ? (
          <div
            style={{
              padding: 36,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--ink-secondary)',
            }}
          >
            You haven&apos;t tracked any anime yet. Click the bookmark icon on any show in the{' '}
            <Link to="/schedule" style={{ color: 'var(--volt)', textDecoration: 'underline' }}>
              Weekly Tracker
            </Link>{' '}
            or{' '}
            <Link to="/browse" style={{ color: 'var(--volt)', textDecoration: 'underline' }}>
              Catalog
            </Link>{' '}
            to pin its weekly broadcast countdowns here.
          </div>
        ) : (
          <div className="anime-grid">
            {trackedAnime.map((anime) => (
              <AnimeCard key={anime.id} anime={anime} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
};
