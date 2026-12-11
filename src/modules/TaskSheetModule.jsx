import React, { useMemo, useState } from 'react';
import {
  Plus,
  Download,
  Edit3,
  Trash2,
  ClipboardList,
  Briefcase,
  Search,
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import {
  Card,
  SectionHeader,
  Badge,
  Button,
  Modal,
  InputField,
  SelectField,
} from '../components/UI';
import { getTodayIst, addDaysIso } from '../utils/istDate';

const TASK_STATUSES = ['Pending', 'In Progress', 'Completed', 'On Hold'];
const TASK_PRIORITIES = ['High', 'Medium', 'Low'];
const TASK_CATEGORIES = [
  'CRM Follow-Up',
  'Client Call',
  'Candidate Sourcing',
  'Submission',
  'Operations',
  'Other',
];

const PRIORITY_TONE = {
  High: 'rose',
  Medium: 'amber',
  Low: 'sky',
};

const STATUS_STYLE = {
  Pending: 'border-amber-400/40 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  'In Progress': 'border-indigo-400/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300',
  Completed: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300',
  'On Hold': 'border-slate-400/40 bg-slate-500/10 text-slate-600 dark:text-slate-300',
};

function exportTaskSheetCsv(rows, leadById, empById) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = [
    'Task ID',
    'Task Title',
    'Linked Lead',
    'Assignee',
    'Category',
    'Priority',
    'Status',
    'Due Date',
    'Hours Spent',
    'Notes',
  ];
  const lines = [
    header.map(esc).join(','),
    ...rows.map((r) => {
      const ld = leadById[r.leadId];
      const emp = empById[r.assigneeId];
      return [
        r.id,
        r.title,
        ld ? `${ld.company} (${ld.name})` : 'Standalone / Internal',
        emp ? emp.name : r.assigneeId || 'Unassigned',
        r.category,
        r.priority,
        r.status,
        r.dueDate,
        r.hoursSpent || 0,
        r.notes || '',
      ]
        .map(esc)
        .join(',');
    }),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `task-sheet-${getTodayIst()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function TaskSheetPanel({
  embedded = false,
  leadFilter: externalLeadFilter,
  onLeadFilterChange,
  defaultLeadId = '',
}) {
  const {
    taskSheet,
    leads,
    staffEmployees,
    employees,
    currentUser,
    isPrivileged,
    notify,
    refreshData,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const [statusFilter, setStatusFilter] = useState('All');
  const [internalLeadFilter, setInternalLeadFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const activeLeadFilter = externalLeadFilter ?? internalLeadFilter;
  const setLeadFilter = onLeadFilterChange ?? setInternalLeadFilter;

  const [form, setForm] = useState({
    title: '',
    leadId: defaultLeadId || '',
    assigneeId: staffEmployees[0]?.id || currentUser.id,
    category: defaultLeadId ? 'CRM Follow-Up' : 'Operations',
    priority: 'Medium',
    status: 'Pending',
    dueDate: addDaysIso(getTodayIst(), 2),
    hoursSpent: 0,
    notes: '',
  });

  const leadById = useMemo(
    () => Object.fromEntries(leads.map((l) => [l.id, l])),
    [leads]
  );
  const empById = useMemo(
    () => Object.fromEntries(employees.map((e) => [e.id, e])),
    [employees]
  );

  const scopedRows = useMemo(() => {
    const q = search.toLowerCase().trim();
    return taskSheet.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (activeLeadFilter === 'LEAD_ONLY' && !t.leadId) return false;
      if (
        activeLeadFilter !== 'ALL' &&
        activeLeadFilter !== 'LEAD_ONLY' &&
        t.leadId !== activeLeadFilter
      ) {
        return false;
      }
      if (!q) return true;
      const ld = leadById[t.leadId];
      const emp = empById[t.assigneeId];
      return (
        t.title.toLowerCase().includes(q) ||
        (t.notes || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        (ld?.company || '').toLowerCase().includes(q) ||
        (emp?.name || '').toLowerCase().includes(q)
      );
    });
  }, [taskSheet, statusFilter, activeLeadFilter, search, leadById, empById]);

  const stats = useMemo(() => {
    const base =
      activeLeadFilter === 'LEAD_ONLY'
        ? taskSheet.filter((t) => Boolean(t.leadId))
        : activeLeadFilter !== 'ALL'
        ? taskSheet.filter((t) => t.leadId === activeLeadFilter)
        : taskSheet;
    return {
      total: base.length,
      pending: base.filter((t) => t.status === 'Pending').length,
      inProgress: base.filter((t) => t.status === 'In Progress').length,
      completed: base.filter((t) => t.status === 'Completed').length,
      leadLinked: base.filter((t) => Boolean(t.leadId)).length,
      totalHours: base.reduce((sum, t) => sum + Number(t.hoursSpent || 0), 0),
    };
  }, [taskSheet, activeLeadFilter]);

  const openAdd = (presetLeadId = '') => {
    const chosenLead =
      presetLeadId ||
      (activeLeadFilter !== 'ALL' && activeLeadFilter !== 'LEAD_ONLY'
        ? activeLeadFilter
        : defaultLeadId || '');
    setEditingId(null);
    setForm({
      title: '',
      leadId: chosenLead,
      assigneeId: isPrivileged
        ? leadById[chosenLead]?.ownerId || staffEmployees[0]?.id || currentUser.id
        : currentUser.id,
      category: chosenLead ? 'CRM Follow-Up' : 'Operations',
      priority: 'Medium',
      status: 'Pending',
      dueDate: addDaysIso(getTodayIst(), 2),
      hoursSpent: 0,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      title: row.title,
      leadId: row.leadId || '',
      assigneeId: row.assigneeId || currentUser.id,
      category: row.category || 'CRM Follow-Up',
      priority: row.priority || 'Medium',
      status: row.status || 'Pending',
      dueDate: row.dueDate || getTodayIst(),
      hoursSpent: Number(row.hoursSpent || 0),
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await api(`/api/task-sheet/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify(`Updated task "${form.title}"`);
      } else {
        await api('/api/task-sheet', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify(`Added task "${form.title}" to Task Sheet`);
      }
      await refreshData();
      setModalOpen(false);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleInlineUpdate = async (row, patch) => {
    try {
      await api(`/api/task-sheet/${row.id}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      await refreshData();
      notify(`Updated ${row.title}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async (row) => {
    try {
      await api(`/api/task-sheet/${row.id}`, { method: 'DELETE' });
      await refreshData();
      notify(`Deleted task "${row.title}"`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <SectionHeader
          eyebrow="Operations & CRM Execution"
          title="Task Sheet"
          subtitle="Spreadsheet task tracker synced with Turso Cloud & linked to Leads DB"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => exportTaskSheetCsv(scopedRows, leadById, empById)}
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
              <Button size="sm" onClick={() => openAdd()}>
                <Plus className="w-4 h-4" /> Add Task Row
              </Button>
            </div>
          }
        />
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Tasks', val: stats.total, accent: 'border-t-indigo-500' },
          { label: 'Pending', val: stats.pending, accent: 'border-t-amber-500' },
          { label: 'In Progress', val: stats.inProgress, accent: 'border-t-cyan-500' },
          { label: 'Completed', val: stats.completed, accent: 'border-t-emerald-500' },
          { label: 'Lead-Linked', val: stats.leadLinked, accent: 'border-t-violet-500' },
          { label: 'Total Hours', val: `${stats.totalHours.toFixed(1)}h`, accent: 'border-t-fuchsia-500' },
        ].map((k) => (
          <Card key={k.label} className={`p-3.5 border-t-4 ${k.accent}`}>
            <p className="text-[11px] text-slate-500">{k.label}</p>
            <p className="text-xl font-bold mt-0.5">{k.val}</p>
          </Card>
        ))}
      </div>

      {/* Filters & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['All', ...TASK_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition-all ${
                statusFilter === st
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : isLight
                  ? 'bg-white border-indigo-200/80 text-slate-600 hover:bg-indigo-50'
                  : 'bg-[#13182b] border-indigo-400/20 text-slate-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeLeadFilter}
            onChange={(e) => setLeadFilter(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-xs outline-none ${
              isLight
                ? 'bg-white border-indigo-200/80 text-slate-800'
                : 'bg-[#13182b] border-indigo-400/20 text-slate-100'
            }`}
          >
            <option value="ALL">All Tasks (Leads + Internal)</option>
            <option value="LEAD_ONLY">Leads DB Linked Tasks Only</option>
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                Lead: {l.company} ({l.name})
              </option>
            ))}
          </select>

          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks, lead, staff..."
              className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs outline-none focus:border-indigo-500 ${
                isLight
                  ? 'bg-white border-indigo-200/80 text-slate-900 placeholder:text-slate-400'
                  : 'bg-[#13182b] border-indigo-400/20 text-slate-100 placeholder:text-slate-500'
              }`}
            />
          </div>

          {embedded && (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => exportTaskSheetCsv(scopedRows, leadById, empById)}
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
              <Button size="sm" onClick={() => openAdd()}>
                <Plus className="w-3.5 h-3.5" /> Add Task
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Banded Spreadsheet Table */}
      <Card className="overflow-x-auto">
        {scopedRows.length === 0 ? (
          <div className="p-10 text-center space-y-2.5">
            <ClipboardList className="w-8 h-8 text-indigo-400 mx-auto opacity-80" />
            <p className="text-sm font-medium">No rows in Task Sheet yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Add operational or Leads DB follow-up tasks below. Every row syncs live with Turso Cloud and can be linked directly to any CRM lead.
            </p>
            <div className="pt-1">
              <Button size="sm" onClick={() => openAdd()}>
                <Plus className="w-3.5 h-3.5" /> Add First Task Row
              </Button>
            </div>
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-[#1e3a5f] to-[#1e293b] text-white text-[10px] uppercase tracking-wider">
                <th className="px-3.5 py-3 border-r border-white/10">Task / Deliverable</th>
                <th className="px-3.5 py-3 border-r border-white/10">Linked Lead (Leads DB)</th>
                <th className="px-3.5 py-3 border-r border-white/10">Assignee</th>
                <th className="px-3.5 py-3 border-r border-white/10">Category</th>
                <th className="px-3.5 py-3 border-r border-white/10">Priority</th>
                <th className="px-3.5 py-3 border-r border-white/10">Status</th>
                <th className="px-3.5 py-3 border-r border-white/10">Due Date</th>
                <th className="px-3.5 py-3 border-r border-white/10 text-center">Hours</th>
                <th className="px-3.5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-indigo-400/15">
              {scopedRows.map((row) => {
                const lead = leadById[row.leadId];
                const assignee = empById[row.assigneeId];
                return (
                  <tr key={row.id} className="hover:bg-indigo-500/5">
                    <td className="px-3.5 py-2.5 max-w-[240px]">
                      <p className="font-semibold">{row.title}</p>
                      {row.notes && (
                        <p className="text-[11px] text-slate-500 truncate" title={row.notes}>
                          {row.notes}
                        </p>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      {lead ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
                          <Briefcase className="w-3 h-3 shrink-0" />
                          {lead.company}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Standalone</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      {isPrivileged ? (
                        <select
                          value={row.assigneeId || ''}
                          onChange={(e) => handleInlineUpdate(row, { assigneeId: e.target.value })}
                          className={`px-2 py-1 rounded-lg border text-[11px] outline-none ${
                            isLight
                              ? 'bg-white border-slate-200 text-slate-800'
                              : 'bg-[#101425] border-indigo-400/25 text-slate-100'
                          }`}
                        >
                          {staffEmployees.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span>{assignee?.name || '—'}</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <Badge tone="neutral">{row.category}</Badge>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <Badge tone={PRIORITY_TONE[row.priority] || 'neutral'}>{row.priority}</Badge>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <select
                        value={row.status}
                        onChange={(e) => handleInlineUpdate(row, { status: e.target.value })}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer ${
                          STATUS_STYLE[row.status] || ''
                        }`}
                      >
                        {TASK_STATUSES.map((st) => (
                          <option key={st} value={st} className="text-slate-900 bg-white">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-500">
                      {row.dueDate || '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-center font-mono">
                      {Number(row.hoursSpent || 0).toFixed(1)}h
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10 cursor-pointer"
                          title="Edit Task Row"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="Delete Task Row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      {/* Add / Edit Task Row Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Task Sheet Row' : 'Add Task Sheet Row'}
        subtitle="Saved in Turso Cloud • Optional link to any CRM Lead in Leads DB"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <InputField
            label="Task / Action Item"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Send technical proposal & schedule follow-up"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Link to Lead (Leads DB)"
              value={form.leadId}
              onChange={(e) => setForm({ ...form, leadId: e.target.value })}
              options={[
                { value: '', label: 'None (Standalone Task)' },
                ...leads.map((l) => ({ value: l.id, label: `${l.company} (${l.name})` })),
              ]}
            />
            {isPrivileged && (
              <SelectField
                label="Assignee"
                value={form.assigneeId}
                onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
                options={staffEmployees.map((e) => ({
                  value: e.id,
                  label: `${e.name} (${e.department})`,
                }))}
              />
            )}
            <SelectField
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              options={TASK_CATEGORIES}
            />
            <SelectField
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              options={TASK_PRIORITIES}
            />
            <SelectField
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              options={TASK_STATUSES}
            />
            <InputField
              label="Due Date"
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            />
            <InputField
              label="Hours Spent"
              type="number"
              min="0"
              step="0.5"
              value={form.hoursSpent}
              onChange={(e) => setForm({ ...form, hoursSpent: e.target.value })}
            />
          </div>

          <InputField
            label="Notes / Next Step"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Call outcome, blockers, deliverables..."
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Task Row' : 'Add Task Row'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function TaskSheetModule() {
  return <TaskSheetPanel />;
}
