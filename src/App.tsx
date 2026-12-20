import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeaderNav } from './components/HeaderNav';
import { QuickLogModal } from './components/QuickLogModal';
import { SettingsView } from './components/SettingsView';
import { SneezeProvider } from './components/SneezeProvider';
import { ToastShelf } from './components/ToastShelf';
import { TodayView } from './components/TodayView';
import { TrendsView } from './components/TrendsView';
import { WrappedView } from './components/WrappedView';
import { YesterdayCheckInModal } from './components/YesterdayCheckInModal';
import type { AppView } from './types';

function BlessYouShell() {
  const [activeView, setActiveView] = useState<AppView>('today');
  const [backdateOpen, setBackdateOpen] = useState(false);
  const [backdateKey, setBackdateKey] = useState<string | undefined>(undefined);

  const handleSelectView = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenBackdateDetailed = (dateKey: string) => {
    setBackdateKey(dateKey);
    setBackdateOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#111111] flex flex-col">
      <HeaderNav activeView={activeView} onSelectView={handleSelectView} />

      <main className="flex-1">
        {activeView === 'today' && <TodayView onNavigate={handleSelectView} />}
        {activeView === 'trends' && <TrendsView onNavigate={handleSelectView} />}
        {activeView === 'wrapped' && <WrappedView />}
        {activeView === 'settings' && <SettingsView />}
      </main>

      <YesterdayCheckInModal onBackdateDetailed={handleOpenBackdateDetailed} />

      <QuickLogModal
        open={backdateOpen}
        onClose={() => setBackdateOpen(false)}
        initialDateKey={backdateKey}
      />

      <ToastShelf />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SneezeProvider>
        <BlessYouShell />
      </SneezeProvider>
    </ErrorBoundary>
  );
}
