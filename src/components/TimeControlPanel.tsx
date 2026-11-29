import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Moon,
  RotateCw,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';

interface TimeControlPanelProps {
  timeOfDay: number;
  isOpen: boolean;
  isNightUi: boolean;
  showLabels: boolean;
  autoRotate: boolean;
  onTimeChange: (hours: number) => void;
  onToggleOpen: () => void;
  onToggleLabels: () => void;
  onToggleAutoRotate: () => void;
}

function formatThaiClock(hours: number): string {
  const normalized = ((hours % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} น.`;
}

function getSkyPhaseLabel(hours: number): string {
  if (hours >= 5.5 && hours < 8) return 'เช้าตรู่';
  if (hours >= 8 && hours < 16.5) return 'กลางวันแดดสดใส';
  if (hours >= 16.5 && hours < 19) return 'เย็นพระอาทิตย์ตก';
  return 'กลางคืน (เปิดไฟอาคารและถนน)';
}

const TIME_PRESETS = [
  { label: 'เช้า', hours: 7.2, icon: Sunrise },
  { label: 'กลางวัน', hours: 13.5, icon: Sun },
  { label: 'เย็น', hours: 17.75, icon: Sunset },
  { label: 'กลางคืน', hours: 21.0, icon: Moon },
];

export function TimeControlPanel({
  timeOfDay,
  isOpen,
  isNightUi,
  showLabels,
  autoRotate,
  onTimeChange,
  onToggleOpen,
  onToggleLabels,
  onToggleAutoRotate,
}: TimeControlPanelProps) {
  const surface = isNightUi
    ? 'bg-slate-900/92 text-slate-100 border-slate-700/80'
    : 'bg-white/94 text-slate-900 border-slate-200/90';

  const mutedText = isNightUi ? 'text-slate-400' : 'text-slate-500';
  const divider = isNightUi ? 'border-slate-700/70' : 'border-slate-200/80';

  const isLightsOn = timeOfDay < 6.4 || timeOfDay > 17.4;

  return (
    <aside
      className="fixed right-4 top-4 z-20 flex flex-col items-end gap-3 pointer-events-none"
      aria-label="แผงปรับเวลาและมุมมอง"
    >
      {/* Collapsible Time-of-Day Panel */}
      <div
        className={`pointer-events-auto w-64 rounded-xl border shadow-lg transition-transform duration-200 ease-out ${surface} ${
          isOpen ? 'translate-x-0' : 'translate-x-[calc(100%+20px)]'
        }`}
      >
        {/* Header */}
        <div className={`px-4 pt-3.5 pb-3 border-b ${divider} flex items-center justify-between`}>
          <div className="flex items-center gap-2">
            {isNightUi ? (
              <Moon className="w-4 h-4 text-amber-300 shrink-0" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500 shrink-0" />
            )}
            <span className="text-[13px] font-bold">เวลา กลางวัน / กลางคืน</span>
          </div>
          <button
            type="button"
            onClick={onToggleOpen}
            className={`p-1 rounded-lg transition-colors cursor-pointer ${
              isNightUi
                ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
            title="พับแผงปรับเวลา"
            aria-label="พับแผงปรับเวลา"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Clock Display + Continuous Slider */}
        <div className="px-4 py-3.5 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-num text-xl font-bold tracking-tight">
              {formatThaiClock(timeOfDay)}
            </span>
            <span className={`text-[11px] font-medium ${mutedText}`}>
              {isLightsOn ? 'ไฟเปิดอยู่' : 'แสงธรรมชาติ'}
            </span>
          </div>
          <p className={`text-xs -mt-1.5 ${mutedText}`}>{getSkyPhaseLabel(timeOfDay)}</p>

          <div className="pt-1">
            <input
              type="range"
              min={0}
              max={23.95}
              step={0.05}
              value={timeOfDay}
              onChange={(e) => onTimeChange(parseFloat(e.target.value))}
              className="time-slider w-full"
              aria-label="ปรับช่วงเวลาของวัน"
            />
            <div className={`flex justify-between text-[10px] font-num mt-1 ${mutedText}`}>
              <span>00:00</span>
              <span>06:00</span>
              <span>12:00</span>
              <span>18:00</span>
              <span>24:00</span>
            </div>
          </div>

          {/* 4 Quick Time Presets */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {TIME_PRESETS.map((preset) => {
              const Icon = preset.icon;
              const isNear = Math.abs(timeOfDay - preset.hours) < 1.1;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onTimeChange(preset.hours)}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isNear
                      ? 'bg-blue-600 text-white'
                      : isNightUi
                        ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Map View Utility Toggles */}
        <div className={`px-4 py-3 border-t ${divider} space-y-2`}>
          <button
            type="button"
            onClick={onToggleLabels}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              isNightUi
                ? 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              {showLabels ? <Eye className="w-3.5 h-3.5 text-blue-500" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>ป้ายชื่ออาคารลอย</span>
            </span>
            <span className={`text-[11px] font-semibold ${showLabels ? 'text-blue-500' : mutedText}`}>
              {showLabels ? 'เปิด' : 'ซ่อน'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoRotate}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              autoRotate
                ? 'bg-blue-600 text-white'
                : isNightUi
                  ? 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <RotateCw className="w-3.5 h-3.5" />
              <span>หมุนชมรอบโรงเรียน</span>
            </span>
            <span className="text-[11px] font-semibold">
              {autoRotate ? 'ทำงาน' : 'ปิด'}
            </span>
          </button>
        </div>

        {/* Clean Directional Legend matching Campus Orientation */}
        <div className={`px-4 py-2.5 border-t ${divider} flex items-center justify-between text-[11px] ${mutedText}`}>
          <span>← ทิศเหนือ (อาคาร 1-3)</span>
          <span>หน้าโรงเรียน (ตะวันตก) ↓</span>
        </div>
      </div>

      {/* Expand Button when collapsed */}
      {!isOpen && (
        <button
          type="button"
          onClick={onToggleOpen}
          className={`pointer-events-auto fixed right-4 top-4 flex items-center gap-2 px-3.5 py-2.5 rounded-xl border shadow-lg text-xs font-semibold cursor-pointer transition-colors ${surface}`}
          aria-label="เปิดแผงปรับเวลา"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          {isNightUi ? (
            <Moon className="w-4 h-4 text-amber-300" />
          ) : (
            <Sun className="w-4 h-4 text-amber-500" />
          )}
          <span className="font-num whitespace-nowrap">{formatThaiClock(timeOfDay)}</span>
        </button>
      )}
    </aside>
  );
}
