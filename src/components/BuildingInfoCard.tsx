import { Compass, X } from 'lucide-react';
import { CampusLocation } from '../data/campusLocations';

interface BuildingInfoCardProps {
  location: CampusLocation | null;
  isNightUi: boolean;
  onClose: () => void;
  onResetOverview: () => void;
}

export function BuildingInfoCard({
  location,
  isNightUi,
  onClose,
  onResetOverview,
}: BuildingInfoCardProps) {
  if (!location) return null;

  const surface = isNightUi
    ? 'bg-slate-900/94 text-slate-100 border-slate-700/85'
    : 'bg-white/95 text-slate-900 border-slate-200/95';

  const mutedText = isNightUi ? 'text-slate-300' : 'text-slate-600';
  const metaText = isNightUi ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(460px,calc(100vw-32px))] pointer-events-auto">
      <div className={`rounded-xl border shadow-xl px-5 py-4 ${surface}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className={`flex items-center gap-2 text-xs ${metaText}`}>
              <span
                className="inline-block w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: location.accentColor }}
                aria-hidden="true"
              />
              <span>{location.zoneLabel}</span>
            </div>
            <h2 className="text-base font-bold mt-0.5 leading-snug">{location.name}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
              isNightUi
                ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-900'
            }`}
            aria-label="ปิดรายละเอียดอาคาร"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`text-[13px] leading-relaxed mt-2 ${mutedText}`}>
          {location.description}
        </p>

        {/* Unboxed clean metadata list with typographic separators */}
        <div className={`mt-3 pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 ${
          isNightUi ? 'border-slate-700/70' : 'border-slate-200/80'
        }`}>
          <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${metaText}`}>
            {location.details.map((item, idx) => (
              <span key={item} className="inline-flex items-center gap-2">
                {idx > 0 && <span aria-hidden="true">·</span>}
                <span>{item}</span>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={onResetOverview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>ภาพรวม</span>
          </button>
        </div>
      </div>
    </div>
  );
}
