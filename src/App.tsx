import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppStateProvider } from './context/AppStateContext';
import { BroadcastHeader, SiteFooter } from './components/BroadcastHeader';
import { ServerManagerModal } from './components/ServerManagerModal';
import { HomePage } from './pages/HomePage';
import { SchedulePage } from './pages/SchedulePage';
import { BrowsePage } from './pages/BrowsePage';
import { WatchPage } from './pages/WatchPage';
import { WatchlistPage } from './pages/WatchlistPage';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

export const App: React.FC = () => {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="app-shell">
          <BroadcastHeader />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/watch/:animeId" element={<WatchPage />} />
            <Route path="/watchlist" element={<WatchlistPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
          <SiteFooter />
          <ServerManagerModal />
        </div>
      </BrowserRouter>
    </AppStateProvider>
  );
};

export default App;
