import React, { useState, useMemo } from 'react';
import { Plus, Edit3, Trash2, Search, CalendarDays } from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import {
  Card,
  SectionHeader,
  Button,
  Modal,
  InputField,
  SelectField,
} from '../components/UI';

function formatDisplayDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function HolidaysModule() {
  const { holidays, isAdminOrHr, notify, refreshData, theme } = useHrms();
  const isDark = theme === 'dark';

  const [search, setSearch] = useState('');
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    date: '2026-12-26',
    type: 'Declared Holiday',
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return holidays;
    return holidays.filter(
      (h) =>
        (h.name || '').toLowerCase().includes(q) ||
        (h.date || '').toLowerCase().includes(q) ||
        (h.type || '').toLowerCase().includes(q)
    );
  }, [holidays, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const openAdd = () => {
    setEditingId(null);
    setForm({ name: '', date: '2026-12-26', type: 'Declared Holiday' });
    setModalOpen(true);
  };

  const openEdit = (h) => {
    setEditingId(h.id);
    setForm({ name: h.name, date: h.date, type: h.type || 'Declared Holiday' });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.date) return;
    try {
      if (editingId) {
        await api(`/api/holidays/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify(`Updated holiday "${form.name}"`);
      } else {
        await api('/api/holidays', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify(`Added holiday "${form.name}" (${form.date})`);
      }
      await refreshData();
      setModalOpen(false);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async (h) => {
    try {
      await api(`/api/holidays/${h.id}`, { method: 'DELETE' });
      await refreshData();
      notify(`Deleted holiday "${h.name}"`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        eyebrow="HRM"
        title="Holidays"
        actions={
          isAdminOrHr && (
            <Button onClick={openAdd}>
              <Plus className="w-4 h-4" /> Add Holiday
            </Button>
          )
        }
      />

      <Card className="overflow-hidden">
        {/* Card Header */}
        <div
          className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
            isDark ? 'border-[#272B36]' : 'border-[#E5E7EB]'
          }`}
        >
          <h2 className="text-base font-bold flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#F26522]" />
            Holidays List
          </h2>
          <span className="text-xs text-slate-500">
            {holidays.length} studio & declared holidays synced with Turso Cloud
          </span>
        </div>

        {/* Grid Toolbar (Row Per Page + Search) */}
        <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Row Per Page</span>
            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium outline-none ${
                isDark
                  ? 'bg-[#10131A] border-[#2B303D] text-slate-100'
                  : 'bg-white border-[#E5E7EB] text-slate-700'
              }`}
            >
              {[10, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span>Entries</span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search holidays..."
              className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs outline-none focus:border-[#F26522] ${
                isDark
                  ? 'bg-[#10131A] border-[#2B303D] text-slate-100 placeholder:text-slate-500'
                  : 'bg-white border-[#E5E7EB] text-[#111827] placeholder:text-slate-400'
              }`}
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead
              className={`border-y ${
                isDark
                  ? 'bg-[#1F232D] border-[#272B36] text-slate-300'
                  : 'bg-[#F3F4F6] border-[#E5E7EB] text-[#111827]'
              }`}
            >
              <tr className="font-semibold">
                <th className="px-5 py-3">Title</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Description / Category</th>
                <th className="px-5 py-3">Declared By</th>
                <th className="px-5 py-3">Status</th>
                {isAdminOrHr && <th className="px-5 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                isDark ? 'divide-[#272B36]' : 'divide-[#E5E7EB]'
              }`}
            >
              {pageItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdminOrHr ? 6 : 5}
                    className="px-5 py-8 text-center text-slate-500"
                  >
                    No holidays match your search.
                  </td>
                </tr>
              ) : (
                pageItems.map((h) => (
                  <tr
                    key={h.id || `${h.date}-${h.name}`}
                    className={
                      isDark ? 'hover:bg-[#1F232D]/60' : 'hover:bg-[#F9FAFB]'
                    }
                  >
                    <td className="px-5 py-3.5 font-semibold text-sm">
                      {h.name}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                      {formatDisplayDate(h.date)}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">
                      {h.type === 'Declared Holiday'
                        ? 'Declared Company / Studio Holiday'
                        : `${h.type} • Official Calendar`}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">
                      {h.declaredBy || 'HR Operations'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold text-white ${
                          h.type === 'Declared Holiday'
                            ? 'bg-[#03C95A]'
                            : 'bg-[#03C95A]'
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        Active
                      </span>
                    </td>
                    {isAdminOrHr && (
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEdit(h)}
                            title="Edit Holiday"
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              isDark
                                ? 'text-slate-400 hover:text-white hover:bg-[#272B36]'
                                : 'text-slate-500 hover:text-[#111827] hover:bg-slate-100'
                            }`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(h)}
                            title="Delete Holiday"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#E70D0D] hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div
          className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 ${
            isDark ? 'border-[#272B36]' : 'border-[#E5E7EB]'
          }`}
        >
          <span>
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * perPage + 1} –{' '}
            {Math.min(safePage * perPage, filtered.length)} of {filtered.length}{' '}
            entries
          </span>
          <div className="inline-flex items-center gap-1">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded-lg border border-[#E5E7EB] disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="px-3 py-1 rounded-lg bg-[#F26522] text-white font-semibold">
              {safePage}
            </span>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded-lg border border-[#E5E7EB] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </Card>

      {/* Add / Edit Holiday Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Holiday' : 'Add Holiday'}
        subtitle="Creates or updates an official company / declared holiday in Turso DB"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <InputField
            label="Title"
            required
            placeholder="e.g., Founder’s Day / Boxing Day"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <InputField
            label="Date"
            type="date"
            required
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
          <SelectField
            label="Holiday Type / Status"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            options={['Declared Holiday', 'National Holiday', 'Regional Holiday']}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingId ? 'Save Changes' : 'Add Holiday'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
