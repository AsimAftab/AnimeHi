import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, Search } from 'lucide-react';
import type { AnimeMedia } from '../types/anime';
import { searchCatalogAnime } from '../services/animeApi';
import { AnimeCard } from '../components/AnimeCard';
import { useAppState } from '../context/AppStateContext';

const GENRES = [
  'ALL',
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Supernatural',
  'Thriller',
];

export const BrowsePage: React.FC = () => {
  const { setApiProvider } = useAppState();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(() => searchParams.get('q') || '');
  const [genre, setGenre] = useState(() => searchParams.get('genre') || 'ALL');
  const [status, setStatus] = useState(() => searchParams.get('status') || 'ALL');
  const [sort, setSort] = useState(() => searchParams.get('sort') || 'POPULARITY_DESC');

  const [results, setResults] = useState<AnimeMedia[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    if (qParam !== query) setQuery(qParam);
  }, [searchParams]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      searchCatalogAnime({ search: query, genre, status, sort }).then((res) => {
        if (!mounted) return;
        setResults(res.results);
        setApiProvider(res.provider);
        setLoading(false);
      });
    }, 220);

    return () => {
      mounted = false;
      window.clearTimeout(timer);
    };
  }, [query, genre, status, sort, setApiProvider]);

  const syncUrl = (nextQ: string, nextGenre: string, nextStatus: string, nextSort: string) => {
    const params: Record<string, string> = {};
    if (nextQ.trim()) params.q = nextQ.trim();
    if (nextGenre !== 'ALL') params.genre = nextGenre;
    if (nextStatus !== 'ALL') params.status = nextStatus;
    if (nextSort !== 'POPULARITY_DESC') params.sort = nextSort;
    setSearchParams(params, { replace: true });
  };

  return (
    <main className="container" style={{ paddingTop: 26, paddingBottom: 54 }}>
      <div className="section-header">
        <div className="section-title-wrap">
          <span className="section-eyebrow">MULTI-SERVER CATALOG // SEARCH & FILTER</span>
          <h1 className="section-title" style={{ fontSize: '1.9rem' }}>
            <Compass size={22} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Explore Anime Library
          </h1>
        </div>
      </div>

      {/* Filter Deck */}
      <div
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-sm)',
          padding: 18,
          marginBottom: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 12,
          }}
        >
          <div className="search-box" style={{ width: '100%', height: 38 }}>
            <Search size={15} color="var(--ink-muted)" style={{ flexShrink: 0 }} />
            <input
              type="search"
              placeholder="Filter by anime title..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                syncUrl(e.target.value, genre, status, sort);
              }}
            />
          </div>

          <select
            className="select-control"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              syncUrl(query, genre, e.target.value, sort);
            }}
            aria-label="Broadcast status"
          >
            <option value="ALL">Status: All Broadcasts</option>
            <option value="RELEASING">Status: Airing Weekly Now</option>
            <option value="NOT_YET_RELEASED">Status: Coming Soon / Upcoming</option>
            <option value="FINISHED">Status: Completed Run</option>
          </select>

          <select
            className="select-control"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              syncUrl(query, genre, status, e.target.value);
            }}
            aria-label="Sort order"
          >
            <option value="POPULARITY_DESC">Sort: Most Popular</option>
            <option value="TRENDING_DESC">Sort: Trending Now</option>
            <option value="SCORE_DESC">Sort: Highest Rated</option>
            <option value="START_DATE_DESC">Sort: Newest Releases</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {GENRES.map((g) => (
            <button
              key={g}
              type="button"
              className={`btn btn-sm ${genre === g ? 'btn-volt' : 'btn-ghost'}`}
              onClick={() => {
                setGenre(g);
                syncUrl(query, g, status, sort);
              }}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div
          style={{
            padding: 48,
            textAlign: 'center',
            fontFamily: 'var(--font-mono)',
            color: 'var(--volt)',
          }}
        >
          QUERYING ANIME CATALOG...
        </div>
      ) : results.length === 0 ? (
        <div
          style={{
            padding: 36,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--ink-secondary)',
          }}
        >
          No anime matched your filter criteria. Try clearing search or selecting another genre.
        </div>
      ) : (
        <div className="anime-grid">
          {results.map((anime) => (
            <AnimeCard key={anime.id} anime={anime} />
          ))}
        </div>
      )}
    </main>
  );
};
