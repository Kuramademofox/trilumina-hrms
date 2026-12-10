import React from 'react';
import { X, Upload, Eye, Trash2, Image as ImageIcon, Home, ChevronRight } from 'lucide-react';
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
      className={`rounded-xl border transition-all duration-150 ${
        isDark
          ? 'bg-[#171A21] border-[#272B36] text-slate-100 shadow-sm'
          : 'bg-white border-[#E5E7EB] text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.04)]'
      } ${className}`}
    >
      {children}
    </div>
  );
}

const LIGHT_BADGE = {
  terracotta: 'bg-[#FFF3ED] text-[#F26522] border-[#FFD8C4]',
  emerald: 'bg-[#03C95A] text-white border-[#03C95A]',
  amber: 'bg-amber-100 text-amber-800 border-amber-200',
  rose: 'bg-[#E70D0D] text-white border-[#E70D0D]',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
  neutral: 'bg-[#F3F4F6] text-slate-700 border-[#E5E7EB]',
};

const DARK_BADGE = {
  terracotta: 'bg-[#F26522]/15 text-[#FF8A50] border-[#F26522]/30',
  emerald: 'bg-[#03C95A] text-white border-[#03C95A]',
  amber: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  rose: 'bg-[#E70D0D] text-white border-[#E70D0D]',
  sky: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  purple: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  neutral: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  const { theme } = useHrms();
  const map = theme === 'dark' ? DARK_BADGE : LIGHT_BADGE;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${map[tone] || map.neutral} ${className}`}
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
    primary: 'bg-[#F26522] hover:bg-[#dc5616] text-white shadow-xs',
    secondary: isDark
      ? 'bg-[#1F232D] hover:bg-[#272C38] text-slate-200 border border-[#2E3443]'
      : 'bg-white hover:bg-[#F3F4F6] text-slate-700 border border-[#E5E7EB] shadow-2xs',
    ghost: isDark
      ? 'hover:bg-[#1F232D] text-slate-300'
      : 'hover:bg-[#F3F4F6] text-slate-600',
    danger: 'bg-[#E70D0D] hover:bg-[#c80b0b] text-white',
    success: 'bg-[#03C95A] hover:bg-[#02b14f] text-white',
  };
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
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
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
      <div>
        <h1
          className={`text-xl sm:text-2xl font-bold tracking-tight ${
            isDark ? 'text-white' : 'text-[#111827]'
          }`}
        >
          {title}
        </h1>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-1">
          <Home className="w-3.5 h-3.5 text-slate-400" />
          {eyebrow && (
            <>
              <ChevronRight className="w-3 h-3 text-slate-400" />
              <span>{eyebrow}</span>
            </>
          )}
          <ChevronRight className="w-3 h-3 text-slate-400" />
          <span className={`font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{title}</span>
          {subtitle && <span className="hidden md:inline text-slate-400 ml-2">• {subtitle}</span>}
        </div>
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
      className={`inline-flex flex-wrap gap-1 p-1 rounded-xl border mb-6 ${
        isDark ? 'bg-[#14171F] border-[#272B36]' : 'bg-[#F3F4F6] border-[#E5E7EB]'
      }`}
    >
      {tabs.map((t) => {
        const Icon = t.icon;
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              isActive
                ? 'bg-[#F26522] text-white shadow-xs'
                : isDark
                ? 'text-slate-400 hover:text-white'
                : 'text-slate-600 hover:text-[#111827]'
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
    terracotta: 'bg-[#F26522] text-white',
    emerald: 'bg-[#03C95A] text-white',
    sky: 'bg-[#2563EB] text-white',
    amber: 'bg-[#0C4B5E] text-white',
    purple: 'bg-[#EC4899] text-white',
    rose: 'bg-[#E70D0D] text-white',
  };
  return (
    <Card
      onClick={onClick}
      className={`p-5 ${
        onClick ? 'cursor-pointer hover:border-[#F26522]/50 hover:shadow-md' : ''
      }`}
    >
      <div className="flex flex-col gap-3">
        {Icon && (
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${iconColors[tone] || iconColors.terracotta}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
        <div>
          <p className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {label}
          </p>
          <p className={`text-2xl font-bold mt-1 tracking-tight ${isDark ? 'text-white' : 'text-[#111827]'}`}>
            {value}
          </p>
          {hint && (
            <p className={`text-xs mt-1.5 font-medium ${onClick ? 'text-slate-500 underline decoration-slate-300' : isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {hint}
            </p>
          )}
        </div>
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
        className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#F26522] ${
          isDark
            ? 'bg-[#10131A] border-[#2B303D] text-slate-100 placeholder:text-slate-500'
            : 'bg-white border-[#E5E7EB] text-[#111827] placeholder:text-slate-400'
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
        <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
          {label}
        </span>
      )}
      <select
        className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#F26522] ${
          isDark
            ? 'bg-[#10131A] border-[#2B303D] text-slate-100'
            : 'bg-white border-[#E5E7EB] text-[#111827]'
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
          <Upload className="w-3.5 h-3.5 text-[#F26522]" />
          <span>{src ? `Replace ${label}` : `Upload ${label}`}</span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
      )}
    </div>
  );
}
