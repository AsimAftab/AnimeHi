import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, Check, Clock, Play, Radio } from 'lucide-react';
import type { ClassifiedScheduleItem } from '../types/anime';
import {
  classifyBroadcastState,
  formatRelativeCountdown,
  getDisplayTitle,
} from '../utils/schedule';
import { useAppState } from '../context/AppStateContext';

interface DailyLiveStripProps {
  todayItems: ClassifiedScheduleItem[];
  todayLabel: string;
}

export const DailyLiveStrip: React.FC<DailyLiveStripProps> = ({ todayItems, todayLabel }) => {
  const { isTracked, toggleTracked, timezoneMode } = useAppState();
  const [nowUnix, setNowUnix] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowUnix(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const enriched = todayItems.map((item) => {
    const secondsDelta = item.airingAt - nowUnix;
    const state = classifyBroadcastState(item.airingAt, nowUnix);
    return { ...item, secondsDelta, state };
  });

  const liveCount = enriched.filter((i) => i.state === 'live').length;
  const upcomingCount = enriched.filter((i) => i.state === 'upcoming').length;
  const airedCount = enriched.filter((i) => i.state === 'aired').length;

  // Prioritize live & upcoming episodes first, followed by recently aired today
  const prioritized = [
    ...enriched.filter((i) => i.state === 'live'),
    ...enriched.filter((i) => i.state === 'upcoming'),
    ...enriched.filter((i) => i.state === 'aired').reverse(),
  ].slice(0, 8);

  return (
    <section className="section-block">
      <div className="section-header">
        <div className="section-title-wrap">
          <span className="section-eyebrow">
            DAILY ANIME TRACKER // {todayLabel.toUpperCase()} ({timezoneMode})
          </span>
          <h2 className="section-title">Today&apos;s Broadcast Radar</h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {liveCount > 0 && (
            <span className="pill pill-vermilion">
              <span className="live-dot" /> {liveCount} ON AIR NOW
            </span>
          )}
          <span className="pill pill-volt">{upcomingCount} COMING TODAY</span>
          <span className="pill pill-emerald">{airedCount} AIRED TODAY</span>
          <Link to="/schedule" className="btn btn-sm">
            Full 7-Day Schedule <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {prioritized.length === 0 ? (
        <div
          style={{
            padding: 28,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--ink-secondary)',
          }}
        >
          No scheduled TV broadcasts remaining in this window. Open the{' '}
          <Link to="/schedule" style={{ color: 'var(--volt)', textDecoration: 'underline' }}>
            Weekly Tracker
          </Link>{' '}
          to inspect all 7 days of the week.
        </div>
      ) : (
        <div className="daily-strip-grid">
          {prioritized.map((slot) => {
            const title = getDisplayTitle(slot.media);
            const tracked = isTracked(slot.media.id);
            return (
              <div
                key={slot.id}
                className={`airing-slot-card is-${slot.state} reveal-up`}
              >
                <Link to={`/watch/${slot.media.id}?ep=${slot.episode}`}>
                  <img
                    src={slot.media.coverImage.large || slot.media.coverImage.extraLarge}
                    alt={title}
                    className="slot-poster"
                    loading="lazy"
                  />
                </Link>

                <div className="slot-info">
                  <div>
                    <div className="slot-time-row">
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          color: 'var(--ink-primary)',
                          fontWeight: 600,
                        }}
                      >
                        {slot.state === 'live' ? (
                          <Radio size={12} color="var(--vermilion)" />
                        ) : (
                          <Clock size={12} color="var(--volt)" />
                        )}
                        {slot.formattedTime} {timezoneMode}
                      </span>

                      <span
                        style={{
                          color:
                            slot.state === 'live'
                              ? 'var(--vermilion)'
                              : slot.state === 'upcoming'
                              ? 'var(--volt)'
                              : 'var(--emerald)',
                          fontWeight: 700,
                        }}
                      >
                        {formatRelativeCountdown(slot.secondsDelta)}
                      </span>
                    </div>

                    <Link to={`/watch/${slot.media.id}?ep=${slot.episode}`}>
                      <h3 className="slot-title" title={title}>
                        {title}
                      </h3>
                    </Link>

                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.72rem',
                        color: 'var(--ink-muted)',
                      }}
                    >
                      EPISODE {slot.episode} • {slot.media.studios[0] || 'BROADCAST'}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: 8,
                      gap: 8,
                    }}
                  >
                    <Link
                      to={`/watch/${slot.media.id}?ep=${slot.episode}`}
                      className="btn btn-sm btn-primary"
                      style={{ padding: '5px 11px' }}
                    >
                      <Play size={12} fill="#fff" />{' '}
                      {slot.state === 'aired' ? `Watch Ep ${slot.episode}` : 'Watch Room'}
                    </Link>

                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      style={{
                        padding: '5px 9px',
                        color: tracked ? 'var(--volt)' : undefined,
                        borderColor: tracked ? 'rgba(212,255,51,0.4)' : undefined,
                      }}
                      onClick={() => toggleTracked(slot.media.id)}
                    >
                      {tracked ? <Check size={13} /> : <Bookmark size={13} />}
                      {tracked ? 'Tracked' : 'Track'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
