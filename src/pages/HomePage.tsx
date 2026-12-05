import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  CalendarClock,
  Check,
  Clock,
  Play,
  Server,
  Sparkles,
  Star,
} from 'lucide-react';
import type { AiringScheduleItem, AnimeMedia } from '../types/anime';
import { fetchHomeFeed, fetchWeeklySchedule } from '../services/animeApi';
import {
  formatRelativeCountdown,
  getDisplayTitle,
  getTodayDayKey,
  getWeekBoundsUnix,
  groupScheduleByWeekDay,
  stripHtmlTags,
  WEEK_DAYS,
} from '../utils/schedule';
import { useAppState } from '../context/AppStateContext';
import { DailyLiveStrip } from '../components/DailyLiveStrip';
import { WeeklyScheduleBoard } from '../components/WeeklyScheduleBoard';
import { AnimeCard } from '../components/AnimeCard';

export const HomePage: React.FC = () => {
  const { timezoneMode, isTracked, toggleTracked, setApiProvider } = useAppState();

  const [trending, setTrending] = useState<AnimeMedia[]>([]);
  const [airingPopular, setAiringPopular] = useState<AnimeMedia[]>([]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [weekOffset, setWeekOffset] = useState(0);
  const [scheduleItems, setScheduleItems] = useState<AiringScheduleItem[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(true);

  const weekBounds = useMemo(
    () => getWeekBoundsUnix(timezoneMode, weekOffset),
    [timezoneMode, weekOffset]
  );

  // Also keep current-week items for Today's Broadcast Radar even if user browses next week below
  const currentWeekBounds = useMemo(
    () => getWeekBoundsUnix(timezoneMode, 0),
    [timezoneMode]
  );
  const [currentWeekItems, setCurrentWeekItems] = useState<AiringScheduleItem[]>([]);

  useEffect(() => {
    let mounted = true;
    fetchHomeFeed().then((data) => {
      if (!mounted) return;
      setTrending(data.trending);
      setAiringPopular(data.airingPopular);
      setApiProvider(data.provider);
    });
    return () => {
      mounted = false;
    };
  }, [setApiProvider]);

  useEffect(() => {
    let mounted = true;
    fetchWeeklySchedule(currentWeekBounds.startUnix, currentWeekBounds.endUnix).then((res) => {
      if (!mounted) return;
      setCurrentWeekItems(res.items);
      setApiProvider(res.provider);
    });
    return () => {
      mounted = false;
    };
  }, [currentWeekBounds.startUnix, currentWeekBounds.endUnix, setApiProvider]);

  useEffect(() => {
    let mounted = true;
    setLoadingSchedule(true);
    fetchWeeklySchedule(weekBounds.startUnix, weekBounds.endUnix).then((res) => {
      if (!mounted) return;
      setScheduleItems(res.items);
      setLoadingSchedule(false);
    });
    return () => {
      mounted = false;
    };
  }, [weekBounds.startUnix, weekBounds.endUnix]);

  const heroPool = trending.length > 0 ? trending.slice(0, 5) : airingPopular.slice(0, 5);
  const heroAnime = heroPool[heroIndex % Math.max(1, heroPool.length)] ?? null;

  const now = new Date();
  const todayKey = getTodayDayKey(timezoneMode, now);
  const currentWeekGrouped = useMemo(
    () => groupScheduleByWeekDay(currentWeekItems, timezoneMode, now),
    [currentWeekItems, timezoneMode]
  );

  const todayItems = currentWeekGrouped[todayKey] ?? [];
  const todayMeta = WEEK_DAYS.find((d) => d.key === todayKey);

  // Next 4 upcoming episodes across the whole week for the Hero Side Radar
  const upcomingRadar = useMemo(() => {
    const nowSec = Math.floor(Date.now() / 1000);
    return currentWeekItems
      .filter((i) => i.airingAt >= nowSec - 1200)
      .sort((a, b) => a.airingAt - b.airingAt)
      .slice(0, 4);
  }, [currentWeekItems]);

  return (
    <main className="container" style={{ paddingBottom: 48 }}>
      {/* Spotlight Hero + Next Airing Radar */}
      {heroAnime && (
        <section className="hero-banner reveal-up">
          <div
            className="hero-backdrop"
            style={{
              backgroundImage: `url(${
                heroAnime.bannerImage || heroAnime.coverImage.extraLarge
              })`,
            }}
          />
          <div className="hero-gradient" />

          <div className="hero-content">
            <div>
              <div className="hero-kicker">
                <Sparkles size={14} />
                SPOTLIGHT BROADCAST #{heroIndex + 1} // MULTI-SERVER STREAM READY
              </div>

              <h1 className="hero-title">{getDisplayTitle(heroAnime)}</h1>

              <p className="hero-synopsis">{stripHtmlTags(heroAnime.description)}</p>

              <div className="hero-meta-pills">
                {heroAnime.averageScore && (
                  <span className="pill pill-volt">
                    <Star size={12} fill="var(--volt)" /> {(heroAnime.averageScore / 10).toFixed(1)}
                  </span>
                )}
                <span className="pill pill-cyan">
                  <Server size={12} /> 4+ REDUNDANT SERVERS
                </span>
                {heroAnime.nextAiringEpisode && (
                  <span className="pill pill-vermilion">
                    <Clock size={12} /> EP {heroAnime.nextAiringEpisode.episode}{' '}
                    {formatRelativeCountdown(
                      heroAnime.nextAiringEpisode.airingAt - Math.floor(Date.now() / 1000)
                    )}
                  </span>
                )}
                {heroAnime.genres.slice(0, 3).map((g) => (
                  <span key={g} className="pill">
                    {g}
                  </span>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link to={`/watch/${heroAnime.id}`} className="btn btn-primary">
                  <Play size={16} fill="#fff" /> Watch Multi-Server
                </Link>

                <button
                  type="button"
                  className="btn"
                  onClick={() => toggleTracked(heroAnime.id)}
                  style={{
                    borderColor: isTracked(heroAnime.id) ? 'var(--volt)' : undefined,
                    color: isTracked(heroAnime.id) ? 'var(--volt)' : undefined,
                  }}
                >
                  {isTracked(heroAnime.id) ? <Check size={16} /> : <Bookmark size={16} />}
                  {isTracked(heroAnime.id) ? 'Tracking Schedule' : 'Track Episodes'}
                </button>
              </div>

              {/* Hero selector dots */}
              <div style={{ display: 'flex', gap: 6 }}>
                {heroPool.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setHeroIndex(idx)}
                    aria-label={`Spotlight ${idx + 1}`}
                    style={{
                      width: idx === heroIndex ? 26 : 10,
                      height: 8,
                      borderRadius: 2,
                      border: 'none',
                      cursor: 'pointer',
                      background: idx === heroIndex ? 'var(--vermilion)' : 'var(--border-strong)',
                      transition: 'all 0.2s ease',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Right Side Next-Up Countdown Queue */}
          <aside className="hero-side-radar">
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.73rem',
                    color: 'var(--volt)',
                    letterSpacing: '0.08em',
                  }}
                >
                  UP NEXT ON AIR // LIVE QUEUE
                </span>
                <Link
                  to="/schedule"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.7rem',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  ALL WEEK →
                </Link>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {upcomingRadar.map((slot) => {
                  const delta = slot.airingAt - Math.floor(Date.now() / 1000);
                  return (
                    <Link
                      key={slot.id}
                      to={`/watch/${slot.media.id}?ep=${slot.episode}`}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '40px 1fr',
                        gap: 10,
                        alignItems: 'center',
                        padding: '7px 9px',
                        borderRadius: 4,
                        background: 'rgba(20,24,34,0.75)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <img
                        src={slot.media.coverImage.large}
                        alt={getDisplayTitle(slot.media)}
                        style={{ width: 40, height: 54, objectFit: 'cover', borderRadius: 3 }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontSize: '0.84rem',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {getDisplayTitle(slot.media)}
                        </div>
                        <div
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.69rem',
                            color: 'var(--volt)',
                            marginTop: 2,
                          }}
                        >
                          EP {slot.episode} • {formatRelativeCountdown(delta)}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            <Link to="/schedule" className="btn btn-sm" style={{ width: '100%' }}>
              <CalendarClock size={14} /> Open Full Weekly Schedule
            </Link>
          </aside>
        </section>
      )}

      {/* Daily Broadcast Tracker Strip */}
      <DailyLiveStrip
        todayItems={todayItems}
        todayLabel={`${todayMeta?.label || 'Today'} ${currentWeekBounds.dayDates[todayKey] || ''}`}
      />

      {/* Full 7-Day Weekly Schedule Board right on Home */}
      <section className="section-block">
        <div className="section-header">
          <div className="section-title-wrap">
            <span className="section-eyebrow">
              ALL-WEEK SIMULCAST CALENDAR // MONDAY — SUNDAY
            </span>
            <h2 className="section-title">Weekly Broadcast Schedule</h2>
          </div>
          <Link to="/schedule" className="btn btn-sm btn-ghost">
            Dedicated Tracker View
          </Link>
        </div>

        <WeeklyScheduleBoard
          items={scheduleItems}
          dayDates={weekBounds.dayDates}
          weekOffset={weekOffset}
          onChangeWeekOffset={setWeekOffset}
          loading={loadingSchedule}
          compactMode
        />
      </section>

      {/* Trending Now */}
      <section className="section-block">
        <div className="section-header">
          <div className="section-title-wrap">
            <span className="section-eyebrow">HIGH VELOCITY // GLOBAL STREAM</span>
            <h2 className="section-title">Trending Anime Now</h2>
          </div>
          <Link to="/browse?sort=TRENDING_DESC" className="btn btn-sm btn-ghost">
            Explore Catalog
          </Link>
        </div>

        <div className="anime-grid">
          {trending.map((anime) => (
            <AnimeCard key={anime.id} anime={anime} />
          ))}
        </div>
      </section>

      {/* Popular Airing This Week */}
      <section className="section-block">
        <div className="section-header">
          <div className="section-title-wrap">
            <span className="section-eyebrow">ACTIVE SEASONAL LINEUP</span>
            <h2 className="section-title">Popular Simulcasts Airing Weekly</h2>
          </div>
          <Link to="/browse?status=RELEASING" className="btn btn-sm btn-ghost">
            All Airing Shows
          </Link>
        </div>

        <div className="anime-grid">
          {airingPopular.map((anime) => (
            <AnimeCard key={anime.id} anime={anime} />
          ))}
        </div>
      </section>
    </main>
  );
};
