import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  CalendarClock,
  Compass,
  Radio,
  Search,
  Server,
  Tv,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';

export const BroadcastHeader: React.FC = () => {
  const {
    trackedIds,
    customServers,
    timezoneMode,
    setTimezoneMode,
    apiProvider,
    setServerModalOpen,
  } = useAppState();
  const [now, setNow] = useState(() => new Date());
  const [searchInput, setSearchInput] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const localClock = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const jstDate = new Date(now.getTime() + 9 * 3600 * 1000);
  const jstClock = `${String(jstDate.getUTCHours()).padStart(2, '0')}:${String(
    jstDate.getUTCMinutes()
  ).padStart(2, '0')}:${String(jstDate.getUTCSeconds()).padStart(2, '0')}`;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed) {
      navigate(`/browse?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/browse');
    }
  };

  return (
    <>
      <div className="telemetry-bar">
        <div className="container telemetry-inner">
          <div className="telemetry-group">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--ink-primary)' }}>
              <span className="live-dot" />
              BROADCAST RELAY // ACTIVE
            </span>
            <span>LOCAL {localClock}</span>
            <span style={{ color: 'var(--volt)' }}>JST {jstClock}</span>
            <button
              type="button"
              onClick={() => setTimezoneMode(timezoneMode === 'LOCAL' ? 'JST' : 'LOCAL')}
              style={{
                background: 'rgba(212, 255, 51, 0.1)',
                border: '1px solid rgba(212, 255, 51, 0.35)',
                color: 'var(--volt)',
                borderRadius: 3,
                padding: '1px 7px',
                cursor: 'pointer',
                fontSize: '0.68rem',
              }}
              title="Switch schedule timestamps between your Local timezone and Japan Standard Time (JST)"
            >
              TZ: {timezoneMode} (SWITCH)
            </button>
          </div>

          <div className="telemetry-group">
            <span>
              FEED:{' '}
              <strong
                style={{
                  color:
                    apiProvider === 'ANILIST'
                      ? 'var(--emerald)'
                      : apiProvider === 'JIKAN'
                      ? 'var(--cyan)'
                      : 'var(--amber)',
                }}
              >
                {apiProvider}
              </strong>
            </span>
            <span>MULTI-SERVER FAILOVER: ARMED</span>
          </div>
        </div>
      </div>

      <header className="nav-header">
        <div className="container nav-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
            <Link to="/" className="brand-logo">
              <span className="brand-mark">AH</span>
              <span>ANIMEHI</span>
              <span className="brand-sub">MULTI-SRV</span>
            </Link>

            <nav className="nav-links" aria-label="Primary Navigation">
              <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Radio size={15} />
                Broadcast
              </NavLink>
              <NavLink
                to="/schedule"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <CalendarClock size={15} />
                Weekly Tracker
              </NavLink>
              <NavLink
                to="/browse"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Compass size={15} />
                Catalog
              </NavLink>
              <NavLink
                to="/watchlist"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Bookmark size={15} />
                My Tracker
                {trackedIds.length > 0 && <span className="nav-badge">{trackedIds.length}</span>}
              </NavLink>
            </nav>
          </div>

          <div className="nav-actions">
            <form className="search-box" onSubmit={handleSearchSubmit}>
              <Search size={15} color="var(--ink-muted)" style={{ flexShrink: 0 }} />
              <input
                type="search"
                placeholder="Search anime..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Search anime"
              />
            </form>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setServerModalOpen(true)}
              title="Configure custom streaming servers & view server rack"
            >
              <Server size={14} color="var(--volt)" />
              Servers
              {customServers.length > 0 && (
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.68rem',
                    color: 'var(--volt)',
                  }}
                >
                  +{customServers.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>
    </>
  );
};

export const SiteFooter: React.FC = () => {
  return (
    <footer className="site-footer">
      <div
        className="container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Tv size={16} color="var(--vermilion)" />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--ink-primary)' }}>
            ANIMEHI // BROADCAST & MULTI-SERVER TRACKER
          </span>
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem' }}>
          Schedule telemetry via AniList & Jikan • Multi-CDN HLS/MP4 Failover Player • Deployed on Azure
        </div>
      </div>
    </footer>
  );
};
