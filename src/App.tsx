import { useCallback, useEffect, useMemo, useState } from 'react';
import { BuildingInfoCard } from './components/BuildingInfoCard';
import { BuildingSidebar } from './components/BuildingSidebar';
import { SchoolMapCanvas } from './components/SchoolMapCanvas';
import { TimeControlPanel } from './components/TimeControlPanel';
import { CAMPUS_LOCATIONS } from './data/campusLocations';

export default function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string | null; seq: number }>({
    id: null,
    seq: 0,
  });
  const [timeOfDay, setTimeOfDay] = useState<number>(13.5);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [leftOpen, setLeftOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );
  const [rightOpen, setRightOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );

  const isNightUi = timeOfDay < 6.2 || timeOfDay > 18.2;

  const selectedLocation = useMemo(
    () => CAMPUS_LOCATIONS.find((l) => l.id === selectedId) ?? null,
    [selectedId]
  );

  const handleSelectLocation = useCallback((id: string | null) => {
    setSelectedId(id);
    setFocusRequest((prev) => ({ id, seq: prev.seq + 1 }));
    if (id !== null) {
      setAutoRotate(false);
    }
  }, []);

  // Keyboard shortcuts: Esc = Overview, H = toggle side panels
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'Escape') {
        handleSelectLocation(null);
      } else if (e.key === 'h' || e.key === 'H') {
        setLeftOpen((prevLeft) => {
          const next = !prevLeft;
          setRightOpen(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectLocation]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-sky-200">
      {/* Full-viewport Interactive 3D School Map */}
      <SchoolMapCanvas
        selectedId={selectedId}
        timeOfDay={timeOfDay}
        showLabels={showLabels}
        autoRotate={autoRotate}
        isNightUi={isNightUi}
        onSelectLocation={handleSelectLocation}
        focusRequest={focusRequest}
      />

      {/* Left Building Directory Menu */}
      <BuildingSidebar
        selectedId={selectedId}
        isOpen={leftOpen}
        isNightUi={isNightUi}
        onToggleOpen={() => setLeftOpen((v) => !v)}
        onSelectLocation={handleSelectLocation}
      />

      {/* Right Day/Night Time & View Controls */}
      <TimeControlPanel
        timeOfDay={timeOfDay}
        isOpen={rightOpen}
        isNightUi={isNightUi}
        showLabels={showLabels}
        autoRotate={autoRotate}
        onTimeChange={setTimeOfDay}
        onToggleOpen={() => setRightOpen((v) => !v)}
        onToggleLabels={() => setShowLabels((v) => !v)}
        onToggleAutoRotate={() => setAutoRotate((v) => !v)}
      />

      {/* Bottom Selected Building Detail Card */}
      <BuildingInfoCard
        location={selectedLocation}
        isNightUi={isNightUi}
        onClose={() => setSelectedId(null)}
        onResetOverview={() => handleSelectLocation(null)}
      />
    </main>
  );
}
