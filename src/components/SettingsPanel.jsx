import { Minus, Plus, X } from 'lucide-react';
import { useStore } from '../store/useStore';

const THEME_OPTIONS = [
  { id: 'light', label: '日間', swatch: 'bg-white ring-neutral-300', text: 'text-neutral-800' },
  { id: 'sepia', label: '護眼', swatch: 'bg-[#f5ecd9] ring-amber-200', text: 'text-[#5b4636]' },
  { id: 'dark', label: '夜間', swatch: 'bg-[#141414] ring-neutral-600', text: 'text-neutral-300' },
];

export default function SettingsPanel({ onClose }) {
  const { theme, fontSize, setTheme, setFontSize } = useStore();

  return (
    <div className="w-72 rounded-lg bg-white p-4 shadow-xl ring-1 ring-neutral-200">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-800">閱讀設定</h2>
        <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
          <X size={16} />
        </button>
      </div>

      <p className="mb-2 text-xs font-medium text-neutral-500">主題</p>
      <div className="mb-4 flex gap-2">
        {THEME_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            onClick={() => setTheme(opt.id)}
            className={`flex h-12 flex-1 items-center justify-center rounded-md text-xs font-medium ring-2 ${opt.swatch} ${opt.text} ${
              theme === opt.id ? 'outline outline-2 outline-emerald-500' : ''
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <p className="mb-2 text-xs font-medium text-neutral-500">字體大小</p>
      <div className="flex items-center gap-3">
        <button
          onClick={() => setFontSize(Math.max(60, fontSize - 10))}
          className="rounded-md bg-neutral-100 p-2 text-neutral-600 hover:bg-neutral-200"
        >
          <Minus size={16} />
        </button>
        <span className="flex-1 text-center text-sm font-medium text-neutral-700">{fontSize}%</span>
        <button
          onClick={() => setFontSize(Math.min(200, fontSize + 10))}
          className="rounded-md bg-neutral-100 p-2 text-neutral-600 hover:bg-neutral-200"
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}
