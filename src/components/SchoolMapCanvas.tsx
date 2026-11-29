import { useEffect, useRef, useState } from 'react';
import { CAMPUS_LOCATIONS } from '../data/campusLocations';
import { ProjectedLabel, SchoolMapEngine } from '../scene/SchoolMapEngine';

interface SchoolMapCanvasProps {
  selectedId: string | null;
  timeOfDay: number;
  showLabels: boolean;
  autoRotate: boolean;
  isNightUi: boolean;
  onSelectLocation: (id: string | null) => void;
  focusRequest: { id: string | null; seq: number };
}

export function SchoolMapCanvas({
  selectedId,
  timeOfDay,
  showLabels,
  autoRotate,
  isNightUi,
  onSelectLocation,
  focusRequest,
}: SchoolMapCanvasProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SchoolMapEngine | null>(null);
  const labelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const onSelectRef = useRef(onSelectLocation);
  const [contextLost, setContextLost] = useState(false);

  onSelectRef.current = onSelectLocation;

  // Initialize Three.js WebGL engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const handleLabelProjection = (labels: ProjectedLabel[]) => {
      for (let i = 0; i < labels.length; i++) {
        const l = labels[i];
        const el = labelElsRef.current[l.id];
        if (!el) continue;
        if (!l.visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        } else {
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
    };

    const engine = new SchoolMapEngine(mount, {
      onSelectLocation: (id) => onSelectRef.current(id),
      onUpdateLabels: handleLabelProjection,
      onContextLost: () => setContextLost(true),
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync time of day without remounting WebGL
  useEffect(() => {
    engineRef.current?.setTimeOfDay(timeOfDay);
  }, [timeOfDay]);

  // Sync auto-rotate setting
  useEffect(() => {
    engineRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  // Trigger camera fly-to when user clicks menu item or label
  useEffect(() => {
    if (focusRequest.seq === 0) return;
    engineRef.current?.focusLocation(focusRequest.id);
  }, [focusRequest]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={canvasMountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="แผนที่ 3 มิติ โรงเรียนหนองบัววิทยายน"
      />

      {/* WebGL Context Lost fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900 text-white p-6">
          <div className="max-w-sm text-center space-y-3">
            <h2 className="text-lg font-semibold">ไม่สามารถเชื่อมต่อการแสดงผล 3 มิติได้</h2>
            <p className="text-sm text-slate-300">
              กรุณารีโหลดหน้าเว็บเพื่อเปิดแผนที่ 3 มิติโรงเรียนหนองบัววิทยายนอีกครั้ง
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg cursor-pointer"
            >
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      )}

      {/* Floating clickable Thai building labels */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-200 ${
          showLabels ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden={!showLabels}
      >
        {CAMPUS_LOCATIONS.map((loc) => {
          const isSelected = selectedId === loc.id;
          return (
            <button
              key={loc.id}
              ref={(el) => {
                labelElsRef.current[loc.id] = el;
              }}
              type="button"
              tabIndex={showLabels ? 0 : -1}
              onClick={() => onSelectLocation(loc.id)}
              style={{
                opacity: 0,
                left: 0,
                top: 0,
              }}
              className={`map-label-btn absolute flex flex-col items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-500 ${
                isSelected ? 'z-30' : 'z-10'
              }`}
              title={`ซูมไปที่ ${loc.name}`}
            >
              <span
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold shadow-md border ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-400 scale-105'
                    : isNightUi
                      ? 'bg-slate-900/92 text-slate-100 border-slate-600/80 hover:bg-blue-700 hover:text-white hover:border-blue-400'
                      : 'bg-white/94 text-slate-800 border-slate-200/90 hover:bg-blue-600 hover:text-white hover:border-blue-500'
                }`}
              >
                <span
                  className="inline-block w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: isSelected ? '#fde047' : loc.accentColor }}
                  aria-hidden="true"
                />
                <span>{loc.shortName}</span>
              </span>
              <span
                className={`w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] ${
                  isSelected
                    ? 'border-t-blue-600'
                    : isNightUi
                      ? 'border-t-slate-900/92'
                      : 'border-t-white/94'
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
