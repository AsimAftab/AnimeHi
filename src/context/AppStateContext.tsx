import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ApiProviderName,
  CustomServerConfig,
  TimezoneMode,
  WatchedEpisodeRecord,
} from '../types/anime';

interface AppStateContextValue {
  trackedIds: number[];
  isTracked: (animeId: number) => boolean;
  toggleTracked: (animeId: number) => void;
  watchedMap: Record<string, WatchedEpisodeRecord>;
  recordEpisodeWatch: (record: WatchedEpisodeRecord) => void;
  getLastWatchedEpisode: (animeId: number) => WatchedEpisodeRecord | null;
  customServers: CustomServerConfig[];
  addCustomServer: (server: Omit<CustomServerConfig, 'id'>) => void;
  removeCustomServer: (id: string) => void;
  toggleCustomServer: (id: string) => void;
  simulatedOfflineIds: string[];
  toggleSimulatedOffline: (serverId: string) => void;
  resetSimulatedOffline: () => void;
  timezoneMode: TimezoneMode;
  setTimezoneMode: (mode: TimezoneMode) => void;
  apiProvider: ApiProviderName;
  setApiProvider: (provider: ApiProviderName) => void;
  isServerModalOpen: boolean;
  setServerModalOpen: (open: boolean) => void;
}

const STORAGE_KEYS = {
  TRACKED: 'animehi_tracked_ids_v1',
  WATCHED: 'animehi_watched_v1',
  CUSTOM_SERVERS: 'animehi_custom_servers_v1',
  TIMEZONE: 'animehi_tz_mode_v1',
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const AppStateContext = createContext<AppStateContextValue | undefined>(undefined);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [trackedIds, setTrackedIds] = useState<number[]>(() =>
    safeReadJson<number[]>(STORAGE_KEYS.TRACKED, [])
  );
  const [watchedMap, setWatchedMap] = useState<Record<string, WatchedEpisodeRecord>>(() =>
    safeReadJson<Record<string, WatchedEpisodeRecord>>(STORAGE_KEYS.WATCHED, {})
  );
  const [customServers, setCustomServers] = useState<CustomServerConfig[]>(() =>
    safeReadJson<CustomServerConfig[]>(STORAGE_KEYS.CUSTOM_SERVERS, [])
  );
  const [simulatedOfflineIds, setSimulatedOfflineIds] = useState<string[]>([]);
  const [timezoneMode, setTimezoneModeState] = useState<TimezoneMode>(() =>
    safeReadJson<TimezoneMode>(STORAGE_KEYS.TIMEZONE, 'LOCAL')
  );
  const [apiProvider, setApiProvider] = useState<ApiProviderName>('ANILIST');
  const [isServerModalOpen, setServerModalOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TRACKED, JSON.stringify(trackedIds));
    } catch {
      // ignore storage quota errors
    }
  }, [trackedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WATCHED, JSON.stringify(watchedMap));
    } catch {
      // ignore
    }
  }, [watchedMap]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOM_SERVERS, JSON.stringify(customServers));
    } catch {
      // ignore
    }
  }, [customServers]);

  const setTimezoneMode = (mode: TimezoneMode) => {
    setTimezoneModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEYS.TIMEZONE, JSON.stringify(mode));
    } catch {
      // ignore
    }
  };

  const isTracked = (animeId: number) => trackedIds.includes(animeId);

  const toggleTracked = (animeId: number) => {
    setTrackedIds((prev) =>
      prev.includes(animeId) ? prev.filter((id) => id !== animeId) : [animeId, ...prev]
    );
  };

  const recordEpisodeWatch = (record: WatchedEpisodeRecord) => {
    const key = `${record.animeId}:${record.episode}`;
    setWatchedMap((prev) => ({
      ...prev,
      [key]: record,
    }));
  };

  const getLastWatchedEpisode = (animeId: number): WatchedEpisodeRecord | null => {
    const matching = Object.values(watchedMap)
      .filter((r) => r.animeId === animeId)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return matching[0] ?? null;
  };

  const addCustomServer = (server: Omit<CustomServerConfig, 'id'>) => {
    const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setCustomServers((prev) => [...prev, { ...server, id }]);
  };

  const removeCustomServer = (id: string) => {
    setCustomServers((prev) => prev.filter((s) => s.id !== id));
    setSimulatedOfflineIds((prev) => prev.filter((sid) => sid !== id));
  };

  const toggleCustomServer = (id: string) => {
    setCustomServers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const toggleSimulatedOffline = (serverId: string) => {
    setSimulatedOfflineIds((prev) =>
      prev.includes(serverId) ? prev.filter((id) => id !== serverId) : [...prev, serverId]
    );
  };

  const resetSimulatedOffline = () => setSimulatedOfflineIds([]);

  const value = useMemo<AppStateContextValue>(
    () => ({
      trackedIds,
      isTracked,
      toggleTracked,
      watchedMap,
      recordEpisodeWatch,
      getLastWatchedEpisode,
      customServers,
      addCustomServer,
      removeCustomServer,
      toggleCustomServer,
      simulatedOfflineIds,
      toggleSimulatedOffline,
      resetSimulatedOffline,
      timezoneMode,
      setTimezoneMode,
      apiProvider,
      setApiProvider,
      isServerModalOpen,
      setServerModalOpen,
    }),
    [
      trackedIds,
      watchedMap,
      customServers,
      simulatedOfflineIds,
      timezoneMode,
      apiProvider,
      isServerModalOpen,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
