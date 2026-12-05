import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  LayoutGrid,
  List,
  Play,
} from 'lucide-react';
import type { AiringScheduleItem, WeekDayKey } from '../types/anime';
import {
  formatRelativeCountdown,
  getDisplayTitle,
  getTodayDayKey,
  groupScheduleByWeekDay,
  stripHtmlTags,
  WEEK_DAYS,
} from '../utils/schedule';
import { useAppState } from '../context/AppStateContext';

interface WeeklyScheduleBoardProps {
  items: AiringScheduleItem[];
  dayDates: Record<WeekDayKey, string>;
  weekOffset: number;
  onChangeWeekOffset: (next: number) => void;
  loading?: boolean;
  compactMode?: boolean;
}

export const WeeklyScheduleBoard: React.FC<WeeklyScheduleBoardProps> = ({
  items,
  dayDates,
  weekOffset,
  onChangeWeekOffset,
  loading = false,
  compactMode = false,
}) => {
  const { timezoneMode, setTimezoneMode, isTracked, toggleTracked } = useAppState();
  const [now, setNow] = useState(() => new Date());
  const todayKey = useMemo(() => getTodayDayKey(timezoneMode, now), [timezoneMode, now]);

  const [selectedDay, setSelectedDay] = useState<WeekDayKey | 'ALL'>(
    compactMode ? todayKey : 'ALL'
  );
  const [filterMode, setFilterMode] = useState<'ALL' | 'UPCOMING' | 'TRACKED'>('ALL');
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const grouped = useMemo(
    () => groupScheduleByWeekDay(items, timezoneMode, now),
    [items, timezoneMode, now]
  );

  const filterSlotList = (list: ReturnType<typeof groupScheduleByWeekDay>[WeekDayKey]) => {
    return list.filter((slot) => {
      if (filterMode === 'UPCOMING' && slot.state === 'aired') return false;
      if (filterMode === 'TRACKED' && !isTracked(slot.media.id)) return false;
      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        const title = getDisplayTitle(slot.media).toLowerCase();
        const romaji = slot.media.title.romaji.toLowerCase();
        if (!title.includes(q) && !romaji.includes(q)) return false;
      }
      return true;
    });
  };

  const totalWeekCount = WEEK_DAYS.reduce((acc, d) => acc + grouped[d.key].length, 0);

  return (
    <div>
      {/* Week Switcher & View Mode Controls */}
      <div className="week-controls-bar">
        <div className="week-controls-group">
          <button
            type="button"
            className="btn btn-sm"
            style={{ height: 34 }}
            onClick={() => onChangeWeekOffset(weekOffset - 1)}
          >
            <ChevronLeft size={14} /> Prev Week
          </button>
          <button
            type="button"
            className={`btn btn-sm ${weekOffset === 0 ? 'btn-volt' : ''}`}
            style={{ height: 34 }}
            onClick={() => {
              onChangeWeekOffset(0);
              if (compactMode) setSelectedDay(todayKey);
            }}
          >
            <Calendar size={14} />
            {weekOffset === 0
              ? 'This Week (Live)'
              : weekOffset === 1
              ? 'Next Week (+1)'
              : weekOffset === -1
              ? 'Last Week (-1)'
              : `Week ${weekOffset > 0 ? `+${weekOffset}` : weekOffset}`}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ height: 34 }}
            onClick={() => onChangeWeekOffset(weekOffset + 1)}
          >
            Next Week <ChevronRight size={14} />
          </button>

          <span className="toolbar-pill">
            {dayDates.monday} — {dayDates.sunday} • {totalWeekCount} EPISODES
          </span>
        </div>

        <div className="week-controls-group">
          {!compactMode && (
            <input
              type="search"
              className="schedule-filter-input"
              placeholder="Filter schedule..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          )}

          <div className="segmented-group" role="group" aria-label="Schedule filter">
            <button
              type="button"
              className={`segmented-btn ${filterMode === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterMode('ALL')}
            >
              <Filter size={11} /> All
            </button>
            <button
              type="button"
              className={`segmented-btn ${filterMode === 'UPCOMING' ? 'active' : ''}`}
              onClick={() => setFilterMode('UPCOMING')}
            >
              Upcoming
            </button>
            <button
              type="button"
              className={`segmented-btn ${filterMode === 'TRACKED' ? 'active' : ''}`}
              onClick={() => setFilterMode('TRACKED')}
            >
              Tracked
            </button>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            style={{ height: 34 }}
            onClick={() => setTimezoneMode(timezoneMode === 'LOCAL' ? 'JST' : 'LOCAL')}
          >
            Clock: {timezoneMode}
          </button>
        </div>
      </div>

      {/* 8-Tab Bar: ALL WEEK MATRIX + MON..SUN */}
      <div className="day-tabs" role="tablist" aria-label="Weekly broadcast days">
        <button
          type="button"
          role="tab"
          aria-selected={selectedDay === 'ALL'}
          className={`day-tab ${selectedDay === 'ALL' ? 'active' : ''}`}
          onClick={() => setSelectedDay('ALL')}
        >
          <span className="day-tab-code">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <LayoutGrid size={13} /> ALL WEEK
            </span>
          </span>
          <span className="day-tab-sub">7-DAY MATRIX ({totalWeekCount})</span>
        </button>

        {WEEK_DAYS.map((day) => {
          const isToday = weekOffset === 0 && day.key === todayKey;
          const count = filterSlotList(grouped[day.key]).length;
          return (
            <button
              key={day.key}
              type="button"
              role="tab"
              aria-selected={selectedDay === day.key}
              className={`day-tab ${selectedDay === day.key ? 'active' : ''} ${
                isToday ? 'is-today' : ''
              }`}
              onClick={() => setSelectedDay(day.key)}
            >
              <span className="day-tab-code">
                <span>{day.short}</span>
                {isToday && (
                  <span
                    style={{
                      fontSize: '0.58rem',
                      lineHeight: 1,
                      padding: '2px 5px',
                      background: 'var(--volt)',
                      color: '#000',
                      borderRadius: 2,
                      fontWeight: 700,
                    }}
                  >
                    TODAY
                  </span>
                )}
              </span>
              <span className="day-tab-sub">
                {dayDates[day.key]} • {count} EP
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div
          style={{
            padding: 42,
            textAlign: 'center',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            fontFamily: 'var(--font-mono)',
            color: 'var(--volt)',
          }}
        >
          SYNCING 7-DAY BROADCAST SATELLITE TELEMETRY...
        </div>
      ) : selectedDay === 'ALL' ? (
        /* Full 7-Day Side-by-Side Weekly Matrix (Zero Horizontal Overflow) */
        <div className="week-matrix-grid">
          {WEEK_DAYS.map((day) => {
            const rawSlots = filterSlotList(grouped[day.key]);
            const isToday = weekOffset === 0 && day.key === todayKey;
            // On Today's column, surface live & upcoming broadcasts first so tonight's drops are immediately visible
            const daySlots = isToday
              ? [
                  ...rawSlots.filter((s) => s.state === 'live'),
                  ...rawSlots.filter((s) => s.state === 'upcoming'),
                  ...rawSlots.filter((s) => s.state === 'aired'),
                ]
              : rawSlots;

            return (
              <div
                key={day.key}
                className={`week-column ${isToday ? 'today-col' : ''}`}
              >
                <div className="week-col-header">
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        color: isToday ? 'var(--volt)' : 'var(--ink-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      {day.label.toUpperCase()}
                      {isToday && <span className="volt-dot" />}
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.66rem',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {dayDates[day.key]}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    style={{ padding: '3px 7px', fontSize: '0.68rem', flexShrink: 0 }}
                    onClick={() => setSelectedDay(day.key)}
                    title={`Expand ${day.label} timeline`}
                  >
                    <List size={11} /> {daySlots.length}
                  </button>
                </div>

                <div className="week-col-scroll">
                  {daySlots.length === 0 ? (
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.72rem',
                        color: 'var(--ink-muted)',
                        padding: '12px 4px',
                      }}
                    >
                      No matching slots
                    </div>
                  ) : (
                    daySlots.map((slot) => {
                      const title = getDisplayTitle(slot.media);
                      const tracked = isTracked(slot.media.id);
                      return (
                        <div
                          key={slot.id}
                          className={`mini-matrix-item is-${slot.state}`}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 4,
                              flexWrap: 'wrap',
                              fontFamily: 'var(--font-mono)',
                              fontSize: '0.66rem',
                            }}
                          >
                            <span style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>
                              {slot.formattedTime}
                            </span>
                            <span
                              style={{
                                color:
                                  slot.state === 'live'
                                    ? 'var(--vermilion)'
                                    : slot.state === 'upcoming'
                                    ? 'var(--volt)'
                                    : 'var(--emerald)',
                                fontWeight: 600,
                              }}
                            >
                              EP {slot.episode} •{' '}
                              {slot.state === 'aired'
                                ? 'AIRED'
                                : slot.state === 'live'
                                ? 'LIVE'
                                : formatRelativeCountdown(slot.secondsDelta).replace(/^IN\s+/, '')}
                            </span>
                          </div>

                          <Link
                            to={`/watch/${slot.media.id}?ep=${slot.episode}`}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '36px minmax(0, 1fr)',
                              gap: 7,
                              alignItems: 'center',
                            }}
                          >
                            <img
                              src={slot.media.coverImage.large || slot.media.coverImage.extraLarge}
                              alt={title}
                              style={{
                                width: 36,
                                height: 50,
                                objectFit: 'cover',
                                borderRadius: 2,
                                background: 'var(--bg-void)',
                              }}
                              loading="lazy"
                            />
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontFamily: 'var(--font-display)',
                                  fontWeight: 600,
                                  fontSize: '0.78rem',
                                  lineHeight: 1.22,
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                }}
                                title={title}
                              >
                                {title}
                              </div>
                              <div
                                style={{
                                  marginTop: 2,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 4,
                                  fontSize: '0.65rem',
                                  color: 'var(--ink-secondary)',
                                }}
                              >
                                <span
                                  style={{
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {slot.media.studios[0] || 'TV'}
                                </span>
                                {tracked && <span style={{ color: 'var(--volt)' }}>★</span>}
                              </div>
                            </div>
                          </Link>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Single Day Detailed Timeline View */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filterSlotList(grouped[selectedDay]).length === 0 ? (
            <div
              style={{
                padding: 32,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--ink-secondary)',
              }}
            >
              No anime broadcasts match your current filter on this day.
            </div>
          ) : (
            filterSlotList(grouped[selectedDay]).map((slot) => {
              const title = getDisplayTitle(slot.media);
              const tracked = isTracked(slot.media.id);
              return (
                <div
                  key={slot.id}
                  className={`airing-slot-card is-${slot.state} reveal-up`}
                  style={{ gridTemplateColumns: '86px 1fr' }}
                >
                  <Link to={`/watch/${slot.media.id}?ep=${slot.episode}`}>
                    <img
                      src={slot.media.coverImage.large || slot.media.coverImage.extraLarge}
                      alt={title}
                      style={{
                        width: 86,
                        height: 120,
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-xs)',
                      }}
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
                            gap: 6,
                            fontSize: '0.8rem',
                            color: 'var(--ink-primary)',
                            fontWeight: 700,
                          }}
                        >
                          <Clock size={13} color="var(--volt)" />
                          {slot.formattedTime} {timezoneMode} • EPISODE {slot.episode}
                        </span>

                        <span
                          className={`pill ${
                            slot.state === 'live'
                              ? 'pill-vermilion'
                              : slot.state === 'upcoming'
                              ? 'pill-volt'
                              : 'pill-emerald'
                          }`}
                        >
                          {formatRelativeCountdown(slot.secondsDelta)}
                        </span>
                      </div>

                      <Link to={`/watch/${slot.media.id}?ep=${slot.episode}`}>
                        <h3 className="slot-title" style={{ fontSize: '1.08rem' }}>
                          {title}
                        </h3>
                      </Link>

                      <p
                        style={{
                          margin: '4px 0 8px',
                          fontSize: '0.82rem',
                          color: 'var(--ink-secondary)',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {stripHtmlTags(slot.media.description)}
                      </p>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {slot.media.genres.slice(0, 3).map((g) => (
                          <span key={g} className="pill">
                            {g}
                          </span>
                        ))}
                      </div>

                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => toggleTracked(slot.media.id)}
                          style={{
                            color: tracked ? 'var(--volt)' : undefined,
                            borderColor: tracked ? 'rgba(212,255,51,0.4)' : undefined,
                          }}
                        >
                          {tracked ? <Check size={13} /> : <Bookmark size={13} />}
                          {tracked ? 'Tracked' : 'Track'}
                        </button>

                        <Link
                          to={`/watch/${slot.media.id}?ep=${slot.episode}`}
                          className="btn btn-sm btn-primary"
                        >
                          <Play size={13} fill="#fff" /> Watch Multi-Server
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
