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
      className={`rounded-lg border transition-all duration-200 ${
        isDark
          ? 'bg-gradient-to-b from-[#23211e] to-[#1b1a18] border-[#33302c] text-[#edeae4] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.75),0_2px_6px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.05)]'
          : 'bg-gradient-to-b from-[#f8f6f2] to-[#efece5] border-[#c4bcb0] text-[#22201d] shadow-[0_10px_26px_-10px_rgba(38,32,24,0.22),0_2px_6px_-1px_rgba(38,32,24,0.08),inset_0_1px_0_rgba(255,255,255,0.85)]'
      } ${
        onClick
          ? 'cursor-pointer hover:-translate-y-0.5 hover:border-[#8a9e96] dark:hover:border-[#556b63] hover:shadow-[0_18px_34px_-10px_rgba(38,32,24,0.28)] dark:hover:shadow-[0_18px_34px_-10px_rgba(0,0,0,0.85)]'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

const LIGHT_BADGE = {
  terracotta: 'bg-[#e1e8e5] text-[#254037] border-[#bac9c3]',
  emerald: 'bg-[#dde8e1] text-[#244a35] border-[#b7ccc0]',
  amber: 'bg-[#eee5d3] text-[#664f22] border-[#d3c3a3]',
  rose: 'bg-[#eedede] text-[#6d3131] border-[#d1b4b4]',
  sky: 'bg-[#e1e7ea] text-[#2f4954] border-[#bcc8ce]',
  purple: 'bg-[#e7e3e8] text-[#4c4252] border-[#c9c1cc]',
  neutral: 'bg-[#e7e2d9] text-[#4a453e] border-[#c9c2b5]',
};

const DARK_BADGE = {
  terracotta: 'bg-[#253a33] text-[#bad1c8] border-[#39594e]',
  emerald: 'bg-[#22382c] text-[#a7cfb8] border-[#355744]',
  amber: 'bg-[#3d3320] text-[#dcc698] border-[#5c4d30]',
  rose: 'bg-[#3f2525] text-[#e0b2b2] border-[#5e3737]',
  sky: 'bg-[#23343c] text-[#b3cbd6] border-[#36505c]',
  purple: 'bg-[#322d36] text-[#ccc1d4] border-[#4b4352]',
  neutral: 'bg-[#2c2a26] text-[#c2bcb2] border-[#3f3c37]',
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
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-xs sm:text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  const variants = {
    primary: isDark
      ? 'bg-[#3a6155] hover:bg-[#467566] text-[#f6f4ef] border border-[#4d7e6e]'
      : 'bg-[#2c4940] hover:bg-[#223932] text-[#f6f4ef] border border-[#223932]',
    secondary: isDark
      ? 'bg-[#292724] hover:bg-[#33302c] text-[#edeae4] border border-[#3d3a35]'
      : 'bg-[#e7e2d8] hover:bg-[#ddd6c9] text-[#22201d] border border-[#b9b0a0]',
    ghost: isDark
      ? 'hover:bg-[#292724] text-[#cbc5bc]'
      : 'hover:bg-[#dfd9cd] text-[#4a453e]',
    danger: 'bg-[#7a3535] hover:bg-[#8d3e3e] text-white border border-[#612929]',
    success: 'bg-[#2f5b43] hover:bg-[#396d51] text-white border border-[#244734]',
  };
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-[0_2px_5px_rgba(24,20,16,0.18),inset_0_1px_0_rgba(255,255,255,0.18)] hover:-translate-y-[1px] hover:shadow-[0_6px_14px_-4px_rgba(24,20,16,0.28)] active:translate-y-0 active:shadow-none ${sizes[size]} ${variants[variant]} ${className}`}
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
    <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-4 border-b ${isDark ? 'border-[#33302c]' : 'border-[#c4bcb0]'}`}>
      <div>
        <h1
          className={`text-xl font-semibold tracking-tight ${
            isDark ? 'text-[#f3efe7]' : 'text-[#22201d]'
          }`}
        >
          {title}
        </h1>
        {subtitle && (
          <p className={`text-xs sm:text-sm mt-0.5 ${isDark ? 'text-[#a8a299]' : 'text-[#5c564e]'}`}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SegmentedTabs({ tabs, active, onChange }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  return (
    <div
      className={`inline-flex flex-wrap gap-1 p-1 rounded-md border mb-5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.14)] ${
        isDark ? 'bg-[#151412] border-[#33302c]' : 'bg-[#ded8cc] border-[#bcb3a3]'
      }`}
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
                  ? 'bg-[#3a6155] text-[#f6f4ef] shadow-sm'
                  : 'bg-[#f6f4ef] text-[#22201d] border border-[#b9b0a0] shadow-xs'
                : isDark
                ? 'text-[#a8a299] hover:text-[#edeae4] hover:bg-white/5'
                : 'text-[#524c44] hover:text-[#22201d] hover:bg-white/40'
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
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  return (
    <Card
      onClick={onClick}
      className="p-4 group hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-10px_rgba(38,32,24,0.26)] dark:hover:shadow-[0_16px_30px_-10px_rgba(0,0,0,0.85)] hover:border-[#8a9e96] dark:hover:border-[#556b63]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-xs font-medium ${isDark ? 'text-[#a8a299]' : 'text-[#5c564e]'}`}>
            {label}
          </p>
          <p className={`text-2xl font-semibold mt-1 tracking-tight ${isDark ? 'text-[#f3efe7]' : 'text-[#22201d]'}`}>
            {value}
          </p>
          {hint && (
            <p className={`text-[11px] mt-1 ${isDark ? 'text-[#969087]' : 'text-[#635c52]'}`}>
              {hint}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 border transition-transform duration-200 group-hover:scale-105 ${
            isDark
              ? 'bg-[#2a2824] border-[#3d3a34] text-[#bad1c8] shadow-sm'
              : 'bg-[#e5dfd4] border-[#c2b9a8] text-[#2c4940] shadow-xs'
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
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-lg border shadow-2xl ${
          isDark
            ? 'bg-[#1f1e1c] border-[#33302c] text-[#edeae4]'
            : 'bg-[#f6f4ef] border-[#b9b0a0] text-[#22201d]'
        }`}
      >
        <div
          className={`sticky top-0 z-10 flex items-start justify-between gap-4 px-5 py-3.5 border-b ${
            isDark ? 'bg-[#191816] border-[#33302c]' : 'bg-[#ebe6dc] border-[#c4bcb0]'
          }`}
        >
          <div>
            <h3 className="text-base font-semibold">{title}</h3>
            {subtitle && (
              <p className={`text-xs mt-0.5 ${isDark ? 'text-[#a8a299]' : 'text-[#5c564e]'}`}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded cursor-pointer ${
              isDark ? 'hover:bg-[#2c2a26] text-[#a8a299]' : 'hover:bg-[#ddd6c8] text-[#5c564e]'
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
        <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#cbc5bc]' : 'text-[#3d3933]'}`}>
          {label}
        </span>
      )}
      <input
        className={`w-full px-3 py-2 rounded-md border text-sm outline-none transition-all hover:border-[#788a83] focus:border-[#2c4940] ${
          isDark
            ? 'bg-[#141312] border-[#33302c] text-[#edeae4] placeholder:text-[#756f66] shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]'
            : 'bg-[#ebe6dd] border-[#bdb4a4] text-[#22201d] placeholder:text-[#7b746a] focus:bg-[#f6f4ef] shadow-[inset_0_1px_2px_rgba(38,32,24,0.08)]'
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
        <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#cbc5bc]' : 'text-[#3d3933]'}`}>
          {label}
        </span>
      )}
      <select
        className={`w-full px-3 py-2 rounded-md border text-sm outline-none transition-all hover:border-[#788a83] focus:border-[#2c4940] ${
          isDark
            ? 'bg-[#141312] border-[#33302c] text-[#edeae4] shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]'
            : 'bg-[#ebe6dd] border-[#bdb4a4] text-[#22201d] focus:bg-[#f6f4ef] shadow-[inset_0_1px_2px_rgba(38,32,24,0.08)]'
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
