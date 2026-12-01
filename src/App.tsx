import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Database,
  FileText,
  Home,
  LayoutDashboard,
  Menu,
  Route,
  Sigma,
  TrendingUp,
  X,
} from 'lucide-react';
import { api } from './lib/api';
import type { DataSourceFilter, PeriodMode, UserProfile } from './types';
import { LandingPage, type AppRoute } from './components/LandingPage';
import { DashboardView } from './components/DashboardView';
import { DataCollectionView } from './components/DataCollectionView';
import { FourierLabView } from './components/FourierLabView';
import { PredictionView } from './components/PredictionView';
import { RedistributionView } from './components/RedistributionView';
import { CentresView } from './components/CentresView';
import { ReportsView } from './components/ReportsView';
import { AboutView } from './components/AboutView';

const NAV_ITEMS: Array<{ id: AppRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'records', label: 'Food Waste Data Collection', icon: Database },
  { id: 'fourier', label: 'Fourier Series Analysis', icon: Sigma },
  { id: 'prediction', label: 'Food Waste Prediction', icon: TrendingUp },
  { id: 'redistribution', label: 'Redistribution Optimizer', icon: Route },
  { id: 'centres', label: 'Donation Centre Management', icon: Building2 },
  { id: 'reports', label: 'Reports and History', icon: FileText },
  { id: 'about', label: 'Project Information', icon: BookOpen },
];

const PAGE_TITLES: Record<AppRoute, string> = {
  landing: 'FoodWise Overview',
  dashboard: 'Analytics Dashboard',
  records: 'Food Waste Data Collection',
  fourier: 'Fourier Series Analysis Lab',
  prediction: 'Food Waste Prediction',
  redistribution: 'Redistribution Optimizer',
  centres: 'Donation Centre Management',
  reports: 'Reports and History',
  about: 'Project Information',
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<DataSourceFilter>('all');
  const [harmonics, setHarmonics] = useState<number>(3);
  const [periodMode, setPeriodMode] = useState<PeriodMode>('window');
  const [transferSurplusKg, setTransferSurplusKg] = useState<number | null>(null);
  const [transferPredictionId, setTransferPredictionId] = useState<number | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    api.getUser().then(setUser).catch(() => {});
  }, []);

  const navigate = (nextRoute: AppRoute) => {
    setRoute(nextRoute);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSendSurplusToRedistribution = (surplusKg: number, predictionId?: number) => {
    setTransferSurplusKg(surplusKg);
    setTransferPredictionId(predictionId ?? null);
    navigate('redistribution');
  };

  if (route === 'landing') {
    return <LandingPage onNavigate={navigate} />;
  }

  return (
    <div className="min-h-screen bg-[#F7F9F8] text-[#111D16] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#F2F6F3] border-r border-[#DCE6DF] min-h-screen sticky top-0 h-screen no-print">
        <div className="px-5 py-5 border-b border-[#DCE6DF] flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-[#143D2B] text-white flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </span>
            <span className="font-display font-bold text-base tracking-tight text-[#143D2B]">
              FoodWise
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            const isFourier = item.id === 'fourier';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left cursor-pointer ${
                  active
                    ? 'bg-[#143D2B] text-white'
                    : isFourier
                    ? 'bg-[#E6F4EC] text-[#143D2B] hover:bg-[#D4ECDE] font-semibold'
                    : 'text-[#3D5245] hover:bg-[#E7EFEA] hover:text-[#143D2B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#DCE6DF]">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#4A5D52] hover:text-[#143D2B] hover:bg-[#E7EFEA] rounded-lg transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Back to Project Overview</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#F2F6F3] h-full flex flex-col border-r border-[#DCE6DF] z-10">
            <div className="px-5 py-4 border-b border-[#DCE6DF] flex items-center justify-between">
              <span className="font-display font-bold text-base text-[#143D2B]">FoodWise</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 text-[#3D5245] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-left cursor-pointer ${
                      active ? 'bg-[#143D2B] text-white' : 'text-[#3D5245] hover:bg-[#E7EFEA]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Consistent Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#DCE6DF] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 text-[#143D2B] rounded-lg hover:bg-[#F2F6F3] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-base sm:text-lg text-[#111D16] truncate">
                {PAGE_TITLES[route]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-[#4A5D52] shrink-0">
            <span className="hidden sm:inline font-mono">
              Source: {sourceFilter === 'all' ? 'All Records' : sourceFilter === 'actual' ? 'Actual Only' : 'Demo Only'}
            </span>
            <span className="hidden md:inline text-[#DCE6DF]">|</span>
            <div className="text-right">
              <div className="font-medium text-[#111D16] whitespace-nowrap">
                {user?.name ?? 'Kaviya Muthukrishnan'}
              </div>
              <div className="text-[11px] text-[#5B6E62] hidden sm:block whitespace-nowrap">
                {user?.role ?? 'Capstone Lead'} · B.Tech IT
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {route === 'dashboard' && (
            <DashboardView
              sourceFilter={sourceFilter}
              onSourceFilterChange={setSourceFilter}
              onNavigate={navigate}
            />
          )}
          {route === 'records' && (
            <DataCollectionView
              sourceFilter={sourceFilter}
              onSourceFilterChange={setSourceFilter}
            />
          )}
          {route === 'fourier' && (
            <FourierLabView
              sourceFilter={sourceFilter}
              onSourceFilterChange={setSourceFilter}
              harmonics={harmonics}
              onHarmonicsChange={setHarmonics}
              periodMode={periodMode}
              onPeriodModeChange={setPeriodMode}
              onSendSurplusToRedistribution={handleSendSurplusToRedistribution}
              onNavigate={navigate}
            />
          )}
          {route === 'prediction' && (
            <PredictionView
              sourceFilter={sourceFilter}
              harmonics={harmonics}
              periodMode={periodMode}
              onSendSurplusToRedistribution={handleSendSurplusToRedistribution}
              onNavigate={navigate}
            />
          )}
          {route === 'redistribution' && (
            <RedistributionView
              sourceFilter={sourceFilter}
              harmonics={harmonics}
              periodMode={periodMode}
              initialSurplusKg={transferSurplusKg}
              initialPredictionId={transferPredictionId}
            />
          )}
          {route === 'centres' && <CentresView />}
          {route === 'reports' && (
            <ReportsView
              sourceFilter={sourceFilter}
              onSourceFilterChange={setSourceFilter}
              harmonics={harmonics}
            />
          )}
          {route === 'about' && <AboutView />}
        </main>
      </div>
    </div>
  );
}
