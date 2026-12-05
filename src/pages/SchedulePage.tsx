import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Clock, Radio } from 'lucide-react';
import type { AiringScheduleItem } from '../types/anime';
import { fetchWeeklySchedule } from '../services/animeApi';
import {
  classifyBroadcastState,
  getTodayDayKey,
  getWeekBoundsUnix,
  groupScheduleByWeekDay,
} from '../utils/schedule';
import { useAppState } from '../context/AppStateContext';
import { WeeklyScheduleBoard } from '../components/WeeklyScheduleBoard';

export const SchedulePage: React.FC = () => {
  const { timezoneMode, trackedIds, setApiProvider } = useAppState();
  const [weekOffset, setWeekOffset] = useState(0);
  const [items, setItems] = useState<AiringScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const bounds = useMemo(
    () => getWeekBoundsUnix(timezoneMode, weekOffset),
    [timezoneMode, weekOffset]
  );

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchWeeklySchedule(bounds.startUnix, bounds.endUnix).then((res) => {
      if (!mounted) return;
      setItems(res.items);
      setApiProvider(res.provider);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [bounds.startUnix, bounds.endUnix, setApiProvider]);

  const stats = useMemo(() => {
    const nowSec = Math.floor(Date.now() / 1000);
    const todayKey = getTodayDayKey(timezoneMode);
    const grouped = groupScheduleByWeekDay(items, timezoneMode);

    let aired = 0;
    let upcoming = 0;
    let trackedDrops = 0;

    for (const item of items) {
      const st = classifyBroadcastState(item.airingAt, nowSec);
      if (st === 'aired') aired += 1;
      else upcoming += 1;
      if (trackedIds.includes(item.media.id)) trackedDrops += 1;
    }

    return {
      total: items.length,
      aired,
      upcoming,
      todayCount: grouped[todayKey]?.length ?? 0,
      trackedDrops,
    };
  }, [items, timezoneMode, trackedIds]);

  return (
    <main className="container" style={{ paddingTop: 26, paddingBottom: 54 }}>
      <div className="section-header" style={{ marginBottom: 22 }}>
        <div className="section-title-wrap">
          <span className="section-eyebrow">
            DAILY & ALL-WEEK SIMULCAST TRACKER // {bounds.dayDates.monday} – {bounds.dayDates.sunday}
          </span>
          <h1 className="section-title" style={{ fontSize: '2rem' }}>
            Weekly Anime Broadcast Schedule
          </h1>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <span className="pill pill-volt">
            <Radio size={12} /> TODAY: {stats.todayCount} EPISODES
          </span>
          <span className="pill pill-cyan">
            <Clock size={12} /> UPCOMING IN WINDOW: {stats.upcoming}
          </span>
          <span className="pill pill-emerald">
            <CheckCircle2 size={12} /> AIRED IN WINDOW: {stats.aired}
          </span>
          <span className="pill">
            <CalendarClock size={12} /> MY TRACKED DROPS: {stats.trackedDrops}
          </span>
        </div>
      </div>

      <WeeklyScheduleBoard
        items={items}
        dayDates={bounds.dayDates}
        weekOffset={weekOffset}
        onChangeWeekOffset={setWeekOffset}
        loading={loading}
      />
    </main>
  );
};
