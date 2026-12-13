import React from 'react';
import { X, Upload, Eye, Trash2, Image as ImageIcon } from 'lucide-react';
import { useHrms } from '../context/HrmsContext';

export function formatINR(amount) {
  if (amount === undefined || amount === null || Number.isNaN(Number(amount))) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

export function Card({ children, className = '', onClick }) {
  const { theme, depthMode } = useHrms();
  const isDark = theme === 'dark';
  const depthCls = depthMode
    ? isDark
      ? 'bg-gradient-to-b from-[#232a35] to-[#1b2029] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.72),0_2px_6px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)]'
      : 'bg-gradient-to-b from-[#f3f5f8] to-[#e9edf2] shadow-[0_10px_26px_-10px_rgba(15,23,42,0.22),0_2px_6px_-1px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.85)]'
    : isDark
    ? 'bg-[#20252e]'
    : 'bg-[#eceff2]';

  return (
    <div
      onClick={onClick}
      className={`rounded-lg border transition-all duration-200 ${
        isDark ? 'border-[#333c4a] text-[#e6ebf2]' : 'border-[#bcc4cf] text-[#1f2630]'
      } ${depthCls} ${
        onClick
          ? 'cursor-pointer hover:-translate-y-0.5 hover:border-[#8c9cb0] dark:hover:border-[#536278] hover:shadow-[0_16px_32px_-10px_rgba(15,23,42,0.28)] dark:hover:shadow-[0_16px_32px_-10px_rgba(0,0,0,0.8)]'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

const LIGHT_BADGE = {
  terracotta: 'bg-[#dfe5ec] text-[#324961] border-[#bfc9d6]',
  emerald: 'bg-[#dde7e1] text-[#2b523c] border-[#b9ccc1]',
  amber: 'bg-[#ebe4d4] text-[#665024] border-[#d2c5a8]',
  rose: 'bg-[#eadcdc] text-[#6e3333] border-[#cfb6b6]',
  sky: 'bg-[#dde5ec] text-[#334c63] border-[#bac7d4]',
  purple: 'bg-[#e3e0e8] text-[#4a4157] border-[#c4becd]',
  neutral: 'bg-[#e2e5ea] text-[#454d59] border-[#c6ccd4]',
};

const DARK_BADGE = {
  terracotta: 'bg-[#2c3a4a] text-[#c7d6e6] border-[#415469]',
  emerald: 'bg-[#24382d] text-[#a9cfb8] border-[#385745]',
  amber: 'bg-[#3d3422] text-[#dbc79a] border-[#5c4e32]',
  rose: 'bg-[#3f2626] text-[#e0b4b4] border-[#5e3838]',
  sky: 'bg-[#243442] text-[#b3cce0] border-[#384f63]',
  purple: 'bg-[#322d3a] text-[#ccc2d9] border-[#4b4357]',
  neutral: 'bg-[#2c313c] text-[#c0c8d4] border-[#3d4452]',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  const { theme } = useHrms();
  const map = theme === 'dark' ? DARK_BADGE : LIGHT_BADGE;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border whitespace-nowrap ${map[tone] || map.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  ...props
}) {
  const { theme, depthMode } = useHrms();
  const isDark = theme === 'dark';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-xs sm:text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  const depthBtn = depthMode
    ? 'shadow-[0_2px_5px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.2)] hover:-translate-y-[1px] hover:shadow-[0_6px_14px_-4px_rgba(15,23,42,0.28)] active:translate-y-0 active:shadow-none'
    : 'hover:opacity-95';
  const variants = {
    primary: isDark
      ? 'bg-[#4e6d8f] hover:bg-[#5c7ea3] text-white border border-[#5f80a3]'
      : 'bg-[#435c77] hover:bg-[#364c63] text-[#f5f7fa] border border-[#364c63]',
    secondary: isDark
      ? 'bg-[#2b313c] hover:bg-[#343b48] text-[#e2e8f0] border border-[#3e4654]'
      : 'bg-[#e3e6eb] hover:bg-[#d7dce3] text-[#242932] border border-[#b7c0cc]',
    ghost: isDark
      ? 'hover:bg-[#2b313c] text-[#cbd5e1]'
      : 'hover:bg-[#dfe3e8] text-[#454d59]',
    danger: 'bg-[#7d3737] hover:bg-[#8f4141] text-white border border-[#662b2b]',
    success: 'bg-[#335e46] hover:bg-[#3e7054] text-white border border-[#284a37]',
  };
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${depthBtn} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Avatar({ name, color = '#ea580c', size = 'md', src = null }) {
  const initials = (name || 'TR')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
  };
  if (src) {
    return (
      <img
        src={src}
        alt={name || 'Profile'}
        style={{ borderColor: `${color}55` }}
        className={`${sizes[size]} rounded-xl border object-cover shrink-0`}
      />
    );
  }
  return (
    <div
      style={{ backgroundColor: `${color}18`, borderColor: `${color}45`, color }}
      className={`${sizes[size]} rounded-xl border flex items-center justify-center font-bold shrink-0`}
    >
      {initials}
    </div>
  );
}

export function SectionHeader({ title, subtitle, actions }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-4 border-b ${isDark ? 'border-[#343b48]' : 'border-[#c6cdd6]'}`}>
      <div>
        <h1
          className={`text-xl font-semibold tracking-tight ${
            isDark ? 'text-[#eef2f7]' : 'text-[#242932]'
          }`}
        >
          {title}
        </h1>
        {subtitle && (
          <p className={`text-xs sm:text-sm mt-0.5 ${isDark ? 'text-[#aeb8c4]' : 'text-[#525c6a]'}`}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SegmentedTabs({ tabs, active, onChange }) {
  const { theme, depthMode } = useHrms();
  const isDark = theme === 'dark';
  return (
    <div
      className={`inline-flex flex-wrap gap-1 p-1 rounded-md border mb-5 ${
        isDark ? 'bg-[#171b22] border-[#333c4a]' : 'bg-[#d5dce4] border-[#b7c1ce]'
      } ${depthMode ? 'shadow-[inset_0_1px_3px_rgba(0,0,0,0.14)]' : ''}`}
    >
      {tabs.map((t) => {
        const Icon = t.icon;
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded text-xs font-medium transition-all duration-150 cursor-pointer ${
              isActive
                ? isDark
                  ? `bg-[#4e6d8f] text-white ${depthMode ? 'shadow-sm' : ''}`
                  : `bg-[#f1f4f7] text-[#1f2630] border border-[#b4becb] ${depthMode ? 'shadow-xs' : ''}`
                : isDark
                ? 'text-[#aeb8c4] hover:text-white hover:bg-white/5'
                : 'text-[#485362] hover:text-[#1f2630] hover:bg-white/40'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5" />}
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, onClick }) {
  const { theme, depthMode } = useHrms();
  const isDark = theme === 'dark';
  return (
    <Card
      onClick={onClick}
      className={`p-4 group ${
        depthMode
          ? 'hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-10px_rgba(15,23,42,0.26)] dark:hover:shadow-[0_16px_30px_-10px_rgba(0,0,0,0.8)] hover:border-[#8fa0b5] dark:hover:border-[#52627a]'
          : 'hover:border-[#8c97a6]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-xs font-medium ${isDark ? 'text-[#aeb8c4]' : 'text-[#525c6a]'}`}>
            {label}
          </p>
          <p className={`text-2xl font-semibold mt-1 tracking-tight ${isDark ? 'text-[#f0f4f8]' : 'text-[#1f2630]'}`}>
            {value}
          </p>
          {hint && (
            <p className={`text-[11px] mt-1 ${isDark ? 'text-[#9aa5b3]' : 'text-[#5b6573]'}`}>
              {hint}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 border transition-transform duration-200 group-hover:scale-105 ${
            isDark
              ? `bg-[#2b3340] border-[#3d4757] text-[#c7d1de] ${depthMode ? 'shadow-sm' : ''}`
              : `bg-[#e1e6ec] border-[#bcc5d1] text-[#435c77] ${depthMode ? 'shadow-xs' : ''}`
          }`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
    </Card>
  );
}

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-2xl' }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-md border shadow-lg ${
          isDark
            ? 'bg-[#222730] border-[#343b48] text-[#e6ebf2]'
            : 'bg-[#eceff2] border-[#c6cdd6] text-[#242932]'
        }`}
      >
        <div
          className={`sticky top-0 z-10 flex items-start justify-between gap-4 px-5 py-3.5 border-b ${
            isDark ? 'bg-[#1c2028] border-[#343b48]' : 'bg-[#e2e6eb] border-[#c6cdd6]'
          }`}
        >
          <div>
            <h3 className="text-base font-semibold">{title}</h3>
            {subtitle && (
              <p className={`text-xs mt-0.5 ${isDark ? 'text-[#aeb8c4]' : 'text-[#525c6a]'}`}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded cursor-pointer ${
              isDark ? 'hover:bg-[#2d333f] text-[#aeb8c4]' : 'hover:bg-[#d5dbe3] text-[#525c6a]'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function InputField({ label, className = '', ...props }) {
  const { theme, depthMode } = useHrms();
  const isDark = theme === 'dark';
  return (
    <label className={`block ${className}`}>
      {label && (
        <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#cbd5e1]' : 'text-[#3c434f]'}`}>
          {label}
        </span>
      )}
      <input
        className={`w-full px-3 py-2 rounded border text-sm outline-none transition-all hover:border-[#8fa0b5] dark:hover:border-[#536278] focus:border-[#4e6d8f] ${
          isDark
            ? 'bg-[#151921] border-[#333c4a] text-[#e6ebf2] placeholder:text-[#7c8796]'
            : 'bg-[#f4f6f8] border-[#b7c0cc] text-[#1f2630] placeholder:text-[#747e8c] focus:bg-[#f9fafb]'
        } ${depthMode ? 'shadow-[inset_0_1px_2px_rgba(15,23,42,0.09)] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]' : ''}`}
        {...props}
      />
    </label>
  );
}

export function SelectField({ label, options = [], className = '', ...props }) {
  const { theme, depthMode } = useHrms();
  const isDark = theme === 'dark';
  return (
    <label className={`block ${className}`}>
      {label && (
        <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#cbd5e1]' : 'text-[#3c434f]'}`}>
          {label}
        </span>
      )}
      <select
        className={`w-full px-3 py-2 rounded border text-sm outline-none transition-all hover:border-[#8fa0b5] dark:hover:border-[#536278] focus:border-[#4e6d8f] ${
          isDark
            ? 'bg-[#151921] border-[#333c4a] text-[#e6ebf2]'
            : 'bg-[#f4f6f8] border-[#b7c0cc] text-[#1f2630] focus:bg-[#f9fafb]'
        } ${depthMode ? 'shadow-[inset_0_1px_2px_rgba(15,23,42,0.09)] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]' : ''}`}
        {...props}
      >
        {options.map((opt) =>
          typeof opt === 'string' ? (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ) : (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          )
        )}
      </select>
    </label>
  );
}

export function compressImageToDataUrl(file, maxDim = 900) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function ImageUploadTile({ label, hint, src, canEdit, onUpload, onRemove, onPreview }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file, 1000);
    onUpload(dataUrl);
    e.target.value = '';
  };

  return (
    <div
      className={`p-4 rounded-2xl border space-y-3 ${
        isDark ? 'bg-[#101115] border-[#24262f]' : 'bg-stone-50/70 border-stone-200/80'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold">{label}</p>
          {hint && <p className="text-[11px] text-zinc-500">{hint}</p>}
        </div>
        {src && (
          <div className="flex items-center gap-1.5">
            {onPreview && (
              <Button size="sm" variant="secondary" type="button" onClick={() => onPreview(src, label)}>
                <Eye className="w-3.5 h-3.5" /> View
              </Button>
            )}
            {canEdit && onRemove && (
              <Button size="sm" variant="ghost" type="button" onClick={onRemove} title="Remove image">
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
              </Button>
            )}
          </div>
        )}
      </div>

      {src ? (
        <div
          onClick={() => onPreview && onPreview(src, label)}
          className="relative h-36 rounded-xl overflow-hidden border border-stone-200/70 cursor-pointer group bg-black/5"
        >
          <img src={src} alt={label} className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform" />
        </div>
      ) : (
        <div
          className={`h-28 rounded-xl border border-dashed flex flex-col items-center justify-center gap-1.5 text-xs text-zinc-400 ${
            isDark ? 'border-[#2e313d]' : 'border-stone-300'
          }`}
        >
          <ImageIcon className="w-5 h-5" />
          <span>No {label} uploaded yet</span>
        </div>
      )}

      {canEdit && (
        <label className={`inline-flex items-center gap-2 px-3 py-1.5 rounded border text-xs font-medium cursor-pointer ${
          isDark
            ? 'border-[#343b48] bg-[#2b313c] text-[#e2e8f0] hover:bg-[#343b48]'
            : 'border-[#bdc4ce] bg-[#e3e6eb] text-[#242932] hover:bg-[#d7dce3]'
        }`}>
          <Upload className="w-3.5 h-3.5" />
          <span>{src ? `Replace ${label}` : `Upload ${label}`}</span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
      )}
    </div>
  );
}
