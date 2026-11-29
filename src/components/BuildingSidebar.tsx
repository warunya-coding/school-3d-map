import { Building2, ChevronLeft, ChevronRight, Compass, MapPin } from 'lucide-react';
import {
  CAMPUS_LOCATIONS,
  CampusZone,
  ZONE_META,
} from '../data/campusLocations';

interface BuildingSidebarProps {
  selectedId: string | null;
  isOpen: boolean;
  isNightUi: boolean;
  onToggleOpen: () => void;
  onSelectLocation: (id: string | null) => void;
}

const ZONE_ORDER: CampusZone[] = ['front', 'center', 'left', 'right'];

export function BuildingSidebar({
  selectedId,
  isOpen,
  isNightUi,
  onToggleOpen,
  onSelectLocation,
}: BuildingSidebarProps) {
  const surface = isNightUi
    ? 'bg-slate-900/92 text-slate-100 border-slate-700/80'
    : 'bg-white/94 text-slate-900 border-slate-200/90';

  const mutedText = isNightUi ? 'text-slate-400' : 'text-slate-500';
  const divider = isNightUi ? 'border-slate-700/70' : 'border-slate-200/80';

  return (
    <aside
      className="fixed left-4 top-4 bottom-4 z-20 flex items-start pointer-events-none"
      aria-label="เมนูเลือกอาคารเรียน"
    >
      {/* Collapsible Sidebar Panel */}
      <div
        className={`pointer-events-auto flex flex-col max-h-full w-64 rounded-xl border shadow-lg transition-transform duration-200 ease-out ${surface} ${
          isOpen ? 'translate-x-0' : '-translate-x-[calc(100%+20px)]'
        }`}
      >
        {/* School Title Header */}
        <div className={`px-4 pt-4 pb-3 border-b ${divider}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-[15px] font-bold tracking-tight truncate">
                โรงเรียนหนองบัววิทยายน
              </h1>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                แผนที่โรงเรียน 3 มิติ · 15 จุดสำคัญ
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleOpen}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                isNightUi
                  ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title="พับเมนูด้านซ้าย"
              aria-label="พับเมนูด้านซ้าย"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Overview Reset Button */}
          <button
            type="button"
            onClick={() => onSelectLocation(null)}
            className={`mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              selectedId === null
                ? 'bg-blue-600 text-white'
                : isNightUi
                  ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>มุมมองภาพรวมทั้งโรงเรียน</span>
          </button>
        </div>

        {/* Grouped Building List */}
        <nav className="campus-scroll overflow-y-auto px-3 py-3 space-y-4">
          {ZONE_ORDER.map((zoneKey) => {
            const meta = ZONE_META[zoneKey];
            const items = CAMPUS_LOCATIONS.filter((l) => l.zone === zoneKey);
            return (
              <div key={zoneKey}>
                <div className="px-2 mb-1.5 flex items-center justify-between">
                  <span className={`text-xs font-semibold ${mutedText}`}>
                    {meta.title}
                  </span>
                </div>
                <ul className="space-y-0.5">
                  {items.map((loc) => {
                    const active = selectedId === loc.id;
                    return (
                      <li key={loc.id}>
                        <button
                          type="button"
                          onClick={() => onSelectLocation(loc.id)}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-[13px] transition-colors cursor-pointer ${
                            active
                              ? 'bg-blue-600 text-white font-semibold'
                              : isNightUi
                                ? 'text-slate-200 hover:bg-slate-800/90'
                                : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{
                              backgroundColor: active ? '#fde047' : loc.accentColor,
                            }}
                            aria-hidden="true"
                          />
                          <span className="truncate flex-1">{loc.shortName}</span>
                          {active && <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-300" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Quiet navigation hint footer */}
        <div className={`px-4 py-2.5 border-t text-[11px] ${divider} ${mutedText}`}>
          ลากเพื่อหมุน 360° · เลื่อนลูกกลิ้งเพื่อซูม · คลิกขวาเพื่อเลื่อนมุมมอง
        </div>
      </div>

      {/* Expand Button when collapsed */}
      {!isOpen && (
        <button
          type="button"
          onClick={onToggleOpen}
          className={`pointer-events-auto fixed left-4 top-4 flex items-center gap-2 px-3.5 py-2.5 rounded-xl border shadow-lg text-xs font-semibold cursor-pointer transition-colors ${surface}`}
          aria-label="เปิดเมนูอาคาร"
        >
          <Building2 className="w-4 h-4 text-blue-500" />
          <span className="whitespace-nowrap">อาคารเรียน</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </aside>
  );
}
