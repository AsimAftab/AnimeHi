import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Check, Play, Star } from 'lucide-react';
import type { AnimeMedia } from '../types/anime';
import { formatRelativeCountdown, getDisplayTitle } from '../utils/schedule';
import { useAppState } from '../context/AppStateContext';

interface AnimeCardProps {
  anime: AnimeMedia;
  nowUnix?: number;
}

export const AnimeCard: React.FC<AnimeCardProps> = ({ anime, nowUnix }) => {
  const { isTracked, toggleTracked } = useAppState();
  const tracked = isTracked(anime.id);
  const title = getDisplayTitle(anime);
  const currentUnix = nowUnix ?? Math.floor(Date.now() / 1000);

  const nextEp = anime.nextAiringEpisode;
  const delta = nextEp ? nextEp.airingAt - currentUnix : null;

  return (
    <article className="anime-card reveal-up">
      <div className="anime-card-poster-wrap">
        <Link to={`/watch/${anime.id}`}>
          <img
            src={anime.coverImage.extraLarge || anime.coverImage.large}
            alt={title}
            className="anime-card-poster"
            loading="lazy"
          />
        </Link>

        <div className="anime-card-badges">
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {anime.averageScore ? (
              <span className="pill" style={{ background: 'rgba(7,8,11,0.86)', color: 'var(--volt)' }}>
                <Star size={11} fill="var(--volt)" /> {(anime.averageScore / 10).toFixed(1)}
              </span>
            ) : null}
            {anime.format ? (
              <span className="pill" style={{ background: 'rgba(7,8,11,0.86)' }}>
                {anime.format}
              </span>
            ) : null}
          </div>

          <button
            type="button"
            className={`card-track-btn ${tracked ? 'tracked' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              toggleTracked(anime.id);
            }}
            title={tracked ? 'Remove from My Tracker' : 'Track upcoming episodes'}
            aria-label={tracked ? 'Untrack anime' : 'Track anime'}
          >
            {tracked ? <Check size={15} /> : <Bookmark size={14} />}
          </button>
        </div>

        {nextEp && delta !== null && (
          <div className="anime-card-countdown">
            <span>EP {nextEp.episode}</span>
            <span>{formatRelativeCountdown(delta)}</span>
          </div>
        )}
      </div>

      <div className="anime-card-body">
        <Link to={`/watch/${anime.id}`}>
          <h3 className="anime-card-title" title={title}>
            {title}
          </h3>
        </Link>

        <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
          {anime.genres.slice(0, 2).join(' • ') || 'Anime Broadcast'}
        </div>

        <div className="anime-card-meta">
          <span>{anime.studios[0] || anime.seasonYear || 'TV'}</span>
          <Link
            to={`/watch/${anime.id}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              color: 'var(--vermilion)',
              fontWeight: 700,
            }}
          >
            <Play size={11} fill="var(--vermilion)" /> WATCH
          </Link>
        </div>
      </div>
    </article>
  );
};
