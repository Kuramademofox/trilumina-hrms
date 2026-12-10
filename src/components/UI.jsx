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
      className={`rounded-2xl border transition-all duration-200 ${
        isDark
          ? 'bg-gradient-to-br from-[#13182b] to-[#101425] border-indigo-400/20 text-slate-100 shadow-[0_6px_22px_-6px_rgba(0,0,0,0.5)]'
          : 'bg-gradient-to-br from-[#f8faff] to-[#f2f5fc] border-indigo-200/80 text-slate-900 shadow-[0_4px_18px_-6px_rgba(67,56,202,0.12)]'
      } ${className}`}
    >
      {children}
    </div>
  );
}

const LIGHT_BADGE = {
  terracotta: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  sky: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  purple: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
};

const DARK_BADGE = {
  terracotta: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  sky: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  purple: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
  neutral: 'bg-slate-500/15 text-slate-300 border-slate-500/25',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  const { theme } = useHrms();
  const map = theme === 'dark' ? DARK_BADGE : LIGHT_BADGE;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${map[tone] || map.neutral} ${className}`}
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
    primary: 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-sm shadow-indigo-500/20',
    secondary: isDark
      ? 'bg-[#1c1e2a] hover:bg-[#252838] text-zinc-200 border border-[#2e3246]'
      : 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 shadow-2xs',
    ghost: isDark
      ? 'hover:bg-[#1e202c] text-zinc-300'
      : 'hover:bg-slate-100 text-slate-600',
    danger: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white',
    success: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white',
  };
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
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
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div>
        {eyebrow && (
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600 mb-1">
            {eyebrow}
          </p>
        )}
        <h1
          className={`text-2xl sm:text-3xl font-serif font-medium tracking-tight ${
            isDark ? 'text-white' : 'text-zinc-900'
          }`}
        >
          {title}
        </h1>
        {subtitle && (
          <p className={`text-sm mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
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
      className={`inline-flex flex-wrap gap-1 p-1 rounded-2xl border mb-6 ${
        isDark ? 'bg-[#141519] border-[#25272e]' : 'bg-stone-100/80 border-stone-200/80'
      }`}
    >
      {tabs.map((t) => {
        const Icon = t.icon;
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              isActive
                ? isDark
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
                  : 'bg-white text-indigo-700 shadow-xs border border-indigo-200/70'
                : isDark
                ? 'text-zinc-400 hover:text-white'
                : 'text-zinc-600 hover:text-zinc-900'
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
    terracotta: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25',
    emerald: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/25',
    sky: 'bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow-sm shadow-sky-500/25',
    amber: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/25',
    purple: 'bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-sm shadow-fuchsia-500/25',
  };
  const topBorder = {
    terracotta: 'border-t-indigo-500',
    emerald: 'border-t-emerald-500',
    sky: 'border-t-cyan-500',
    amber: 'border-t-amber-500',
    purple: 'border-t-fuchsia-500',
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
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl ${
          isDark
            ? 'bg-[#141519] border-[#292b34] text-zinc-100'
            : 'bg-white border-stone-200 text-zinc-900'
        }`}
      >
        <div
          className={`sticky top-0 z-10 flex items-start justify-between gap-4 px-6 py-4 border-b backdrop-blur-md ${
            isDark ? 'bg-[#141519]/95 border-[#25272e]' : 'bg-white/95 border-stone-200'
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
        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all focus:border-indigo-500 ${
          isDark
            ? 'bg-[#0e0f12] border-[#282a32] text-zinc-100 placeholder:text-zinc-500'
            : 'bg-stone-50/70 border-stone-200 text-zinc-900 placeholder:text-zinc-400 focus:bg-white'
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
        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all focus:border-indigo-500 ${
          isDark
            ? 'bg-[#0e0f12] border-[#282a32] text-zinc-100'
            : 'bg-stone-50/70 border-stone-200 text-zinc-900 focus:bg-white'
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
