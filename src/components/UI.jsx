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
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  return (
    <div
      onClick={onClick}
      className={`rounded-lg border transition-colors duration-150 ${
        isDark
          ? 'bg-[#202328] border-[#343840] text-[#e2e4e8] shadow-xs'
          : 'bg-[#f4f1ea] border-[#c8c2b4] text-[#1f2428] shadow-2xs'
      } ${className}`}
    >
      {children}
    </div>
  );
}

const LIGHT_BADGE = {
  terracotta: 'bg-[#e3e7ea] text-[#2f4550] border-[#bcc5cb]',
  emerald: 'bg-[#e3eae5] text-[#2d523c] border-[#bac9bf]',
  amber: 'bg-[#efe8d8] text-[#685126] border-[#d3c5a6]',
  rose: 'bg-[#ede1e1] text-[#6e3333] border-[#cfb5b5]',
  sky: 'bg-[#e4e8ec] text-[#374b5c] border-[#bec8d1]',
  purple: 'bg-[#e9e5ea] text-[#4c4054] border-[#c9c0cc]',
  neutral: 'bg-[#eae6dc] text-[#4c4942] border-[#c9c3b6]',
};

const DARK_BADGE = {
  terracotta: 'bg-[#2f4550]/35 text-[#bccad1] border-[#4b6775]/45',
  emerald: 'bg-[#314c3b]/35 text-[#aec7b6] border-[#4c725a]/45',
  amber: 'bg-[#5c4a28]/35 text-[#d4c094] border-[#826a3b]/45',
  rose: 'bg-[#5e3131]/35 text-[#d6b2b2] border-[#874949]/45',
  sky: 'bg-[#314252]/35 text-[#b5c5d4] border-[#4d667d]/45',
  purple: 'bg-[#463b4d]/35 text-[#c8bdd0] border-[#6b5a75]/45',
  neutral: 'bg-[#2d3036] text-[#b4b8be] border-[#41454d]',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  const { theme } = useHrms();
  const map = theme === 'dark' ? DARK_BADGE : LIGHT_BADGE;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold border whitespace-nowrap ${map[tone] || map.neutral} ${className}`}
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
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-xs sm:text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  const variants = {
    primary: 'bg-[#2f4550] hover:bg-[#3c5663] text-[#f4f1ea] border border-[#22333b] shadow-2xs',
    secondary: isDark
      ? 'bg-[#282c32] hover:bg-[#31363e] text-[#dfe2e6] border border-[#3d424b]'
      : 'bg-[#ebe7de] hover:bg-[#e1dcd1] text-[#24282c] border border-[#bfb8a9] shadow-2xs',
    ghost: isDark
      ? 'hover:bg-[#2a2e35] text-[#c2c6cc]'
      : 'hover:bg-[#e5e0d5] text-[#45484c]',
    danger: 'bg-[#733838] hover:bg-[#854242] text-[#f7f3f3] border border-[#592a2a]',
    success: 'bg-[#395b46] hover:bg-[#456d54] text-[#f3f6f4] border border-[#2b4535]',
  };
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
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

export function SectionHeader({ eyebrow, title, subtitle, actions }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  return (
    <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-4 border-b ${isDark ? 'border-[#2f333b]' : 'border-[#ccc6b8]'}`}>
      <div>
        {eyebrow && (
          <p className={`text-[11px] font-bold uppercase tracking-[0.16em] mb-1 ${isDark ? 'text-[#9aa6b0]' : 'text-[#445660]'}`}>
            {eyebrow}
          </p>
        )}
        <h1
          className={`text-2xl sm:text-3xl font-serif font-medium tracking-tight ${
            isDark ? 'text-[#edeae2]' : 'text-[#1f2428]'
          }`}
        >
          {title}
        </h1>
        {subtitle && (
          <p className={`text-sm mt-1 ${isDark ? 'text-[#9ba1a8]' : 'text-[#5b5e61]'}`}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function SegmentedTabs({ tabs, active, onChange }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  return (
    <div
      className={`inline-flex flex-wrap gap-1 p-1 rounded-lg border mb-6 ${
        isDark ? 'bg-[#1a1c20] border-[#2f333b]' : 'bg-[#e6e1d7] border-[#c6c0b2]'
      }`}
    >
      {tabs.map((t) => {
        const Icon = t.icon;
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              isActive
                ? isDark
                  ? 'bg-[#2f4550] text-[#f4f1ea] border border-[#445f6d]'
                  : 'bg-[#f4f1ea] text-[#22323b] shadow-2xs border border-[#bfb8a9]'
                : isDark
                ? 'text-[#9ca1a7] hover:text-[#e2e4e8]'
                : 'text-[#55534d] hover:text-[#1f2428]'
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

export function StatCard({ label, value, hint, icon: Icon, tone = 'terracotta', onClick }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  const iconColors = {
    terracotta: 'bg-[#364954] text-[#f4f1ea] border border-[#283740]',
    emerald: 'bg-[#3b5746] text-[#f4f1ea] border border-[#2c4234]',
    sky: 'bg-[#3e505e] text-[#f4f1ea] border border-[#2e3d48]',
    amber: 'bg-[#6b5834] text-[#f4f1ea] border border-[#524326]',
    purple: 'bg-[#54495a] text-[#f4f1ea] border border-[#3e3643]',
  };
  const topBorder = {
    terracotta: 'border-t-[#364954]',
    emerald: 'border-t-[#3b5746]',
    sky: 'border-t-[#3e505e]',
    amber: 'border-t-[#6b5834]',
    purple: 'border-t-[#54495a]',
  };
  return (
    <Card
      onClick={onClick}
      className={`p-5 border-t-[3px] ${topBorder[tone] || topBorder.terracotta} ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {label}
          </p>
          <p className={`text-2xl font-bold mt-1.5 tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {value}
          </p>
          {hint && (
            <p className={`text-[11px] mt-1.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {hint}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconColors[tone]}`}>
            <Icon className="w-5 h-5" />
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
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-lg border shadow-xl ${
          isDark
            ? 'bg-[#202328] border-[#343840] text-[#e2e4e8]'
            : 'bg-[#f4f1ea] border-[#c0b9aa] text-[#1f2428]'
        }`}
      >
        <div
          className={`sticky top-0 z-10 flex items-start justify-between gap-4 px-6 py-4 border-b ${
            isDark ? 'bg-[#1b1e23] border-[#31353d]' : 'bg-[#ebe7de] border-[#c8c2b4]'
          }`}
        >
          <div>
            <h3 className="text-lg font-serif font-medium">{title}</h3>
            {subtitle && (
              <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-lg cursor-pointer ${
              isDark ? 'hover:bg-[#23252d] text-zinc-400' : 'hover:bg-stone-100 text-zinc-500'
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
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  return (
    <label className={`block ${className}`}>
      {label && (
        <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>
          {label}
        </span>
      )}
      <input
        className={`w-full px-3.5 py-2 rounded-md border text-sm outline-none transition-colors focus:border-[#2f4550] ${
          isDark
            ? 'bg-[#16181c] border-[#343840] text-[#e2e4e8] placeholder:text-[#737880]'
            : 'bg-[#ebe7de] border-[#c6c0b2] text-[#1f2428] placeholder:text-[#7a766e] focus:bg-[#f9f7f2]'
        }`}
        {...props}
      />
    </label>
  );
}

export function SelectField({ label, options = [], className = '', ...props }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  return (
    <label className={`block ${className}`}>
      {label && (
        <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>
          {label}
        </span>
      )}
      <select
        className={`w-full px-3.5 py-2 rounded-md border text-sm outline-none transition-colors focus:border-[#2f4550] ${
          isDark
            ? 'bg-[#16181c] border-[#343840] text-[#e2e4e8]'
            : 'bg-[#ebe7de] border-[#c6c0b2] text-[#1f2428] focus:bg-[#f9f7f2]'
        }`}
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
        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-zinc-800 hover:bg-stone-50 text-xs font-semibold cursor-pointer">
          <Upload className="w-3.5 h-3.5 text-indigo-600" />
          <span>{src ? `Replace ${label}` : `Upload ${label}`}</span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
      )}
    </div>
  );
}
