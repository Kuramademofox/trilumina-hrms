import React, { useState, useMemo } from 'react';
import { Plus, Search, Trash2, Edit3, Briefcase, Phone, Mail, ClipboardList } from 'lucide-react';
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
  formatINR,
} from '../components/UI';
import { DonutChart, BarChart } from '../components/Charts';
import { getTodayIst, addDaysIso } from '../utils/istDate';
import { TaskSheetPanel } from './TaskSheetModule';

const STAGES = ['All', 'New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost'];

const STAGE_TONE = {
  New: 'sky',
  Contacted: 'amber',
  Qualified: 'terracotta',
  Proposal: 'purple',
  Won: 'emerald',
  Lost: 'rose',
};

export default function LeadsDbModule() {
  const { leads, taskSheet, staffEmployees, employees, isPrivileged, currentUser, notify, refreshData, theme } = useHrms();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState('leads'); // 'leads' | 'tasks'
  const [leadTaskFilter, setLeadTaskFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    company: '',
    email: '',
    phone: '+91 ',
    source: 'Inbound Web',
    stage: 'New',
    valueInr: 1000000,
    ownerId: staffEmployees[0]?.id || currentUser.id,
    followUp: addDaysIso(getTodayIst(), 5),
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return leads.filter((l) => {
      const stageOk = stageFilter === 'All' || l.stage === stageFilter;
      const qOk =
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q);
      return stageOk && qOk;
    });
  }, [leads, stageFilter, search]);

  const totalPipeline = leads
    .filter((l) => l.stage !== 'Lost')
    .reduce((s, l) => s + Number(l.valueInr || 0), 0);
  const wonValue = leads
    .filter((l) => l.stage === 'Won')
    .reduce((s, l) => s + Number(l.valueInr || 0), 0);
  const qualifiedCount = leads.filter((l) => ['Qualified', 'Proposal', 'Won'].includes(l.stage)).length;

  const openAdd = () => {
    setEditingId(null);
    setForm({
      name: '',
      company: '',
      email: '',
      phone: '+91 ',
      source: 'Inbound Web',
      stage: 'New',
      valueInr: 1000000,
      ownerId: staffEmployees[0]?.id || currentUser.id,
      followUp: '2026-12-16',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (l) => {
    setEditingId(l.id);
    setForm({
      name: l.name,
      company: l.company,
      email: l.email || '',
      phone: l.phone || '',
      source: l.source || 'Inbound Web',
      stage: l.stage || 'New',
      valueInr: l.valueInr || 0,
      ownerId: l.ownerId || currentUser.id,
      followUp: l.followUp || '2026-12-16',
      notes: l.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.company.trim()) return;
    try {
      if (editingId) {
        await api(`/api/leads/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify(`Updated lead ${form.name}`);
      } else {
        await api('/api/leads', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify(`Added lead ${form.name} (${form.company})`);
      }
      await refreshData();
      setModalOpen(false);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleQuickStage = async (lead, nextStage) => {
    try {
      await api(`/api/leads/${lead.id}`, {
        method: 'PUT',
        body: JSON.stringify({ stage: nextStage }),
      });
      await refreshData();
      notify(`${lead.company} moved to ${nextStage}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async (lead) => {
    try {
      await api(`/api/leads/${lead.id}`, { method: 'DELETE' });
      await refreshData();
      notify(`Deleted lead ${lead.company}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const taskCountByLead = useMemo(() => {
    const counts = {};
    taskSheet.forEach((t) => {
      if (t.leadId) counts[t.leadId] = (counts[t.leadId] || 0) + 1;
    });
    return counts;
  }, [taskSheet]);

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="CRM, Pipeline & Execution"
        title="Leads DB & Task Sheet"
        subtitle="Manage client inquiries, deal stages, follow-ups, and linked CRM tasks in Turso Cloud"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-indigo-400/25 p-1 bg-indigo-500/5">
              <button
                type="button"
                onClick={() => setActiveTab('leads')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === 'leads'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-500 hover:text-indigo-400'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" /> Leads Pipeline ({leads.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeadTaskFilter('ALL');
                  setActiveTab('tasks');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === 'tasks'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-500 hover:text-indigo-400'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" /> Task Sheet ({taskSheet.length})
              </button>
            </div>
            {activeTab === 'leads' && (
              <Button onClick={openAdd}>
                <Plus className="w-4 h-4" /> Add Lead
              </Button>
            )}
          </div>
        }
      />

      {activeTab === 'tasks' ? (
        <TaskSheetPanel
          embedded
          leadFilter={leadTaskFilter}
          onLeadFilterChange={setLeadTaskFilter}
        />
      ) : (
        <>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-t-4 border-t-indigo-500">
          <p className="text-xs text-slate-500">Total Leads</p>
          <p className="text-2xl font-bold mt-1">{leads.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">{qualifiedCount} qualified / proposal / won</p>
        </Card>
        <Card className="p-5 border-t-4 border-t-cyan-500">
          <p className="text-xs text-slate-500">Active Pipeline Value</p>
          <p className="text-2xl font-bold mt-1 text-cyan-600">{formatINR(totalPipeline)}</p>
          <p className="text-[11px] text-slate-500 mt-1">Excluding Lost opportunities</p>
        </Card>
        <Card className="p-5 border-t-4 border-t-emerald-500">
          <p className="text-xs text-slate-500">Closed Won Revenue</p>
          <p className="text-2xl font-bold mt-1 text-emerald-600">{formatINR(wonValue)}</p>
          <p className="text-[11px] text-slate-500 mt-1">Signed engagements</p>
        </Card>
        <Card className="p-5 border-t-4 border-t-fuchsia-500">
          <p className="text-xs text-slate-500">Win Rate</p>
          <p className="text-2xl font-bold mt-1 text-fuchsia-600">
            {leads.length > 0 ? Math.round((leads.filter((l) => l.stage === 'Won').length / leads.length) * 100) : 0}%
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Across active CRM funnel</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 p-6 space-y-3">
          <h3 className="text-sm font-semibold">Leads by Funnel Stage</h3>
          <DonutChart
            size={156}
            centerLabel="Leads"
            centerValue={leads.length}
            data={[
              { label: 'New', value: leads.filter((l) => l.stage === 'New').length, color: '#06b6d4' },
              { label: 'Contacted', value: leads.filter((l) => l.stage === 'Contacted').length, color: '#f59e0b' },
              { label: 'Qualified', value: leads.filter((l) => l.stage === 'Qualified').length, color: '#6366f1' },
              { label: 'Proposal', value: leads.filter((l) => l.stage === 'Proposal').length, color: '#a855f7' },
              { label: 'Won', value: leads.filter((l) => l.stage === 'Won').length, color: '#10b981' },
            ]}
          />
        </Card>
        <Card className="lg:col-span-7 p-6 space-y-3">
          <h3 className="text-sm font-semibold">Deal Value by Stage (INR)</h3>
          <BarChart
            height={156}
            formatValue={(v) => formatINR(v)}
            data={['New', 'Contacted', 'Qualified', 'Proposal', 'Won'].map((st, idx) => ({
              label: st,
              value: leads.filter((l) => l.stage === st).reduce((s, l) => s + Number(l.valueInr || 0), 0),
              gradient: [
                'linear-gradient(135deg, #06b6d4, #3b82f6)',
                'linear-gradient(135deg, #f59e0b, #f97316)',
                'linear-gradient(135deg, #6366f1, #8b5cf6)',
                'linear-gradient(135deg, #a855f7, #ec4899)',
                'linear-gradient(135deg, #10b981, #14b8a6)',
              ][idx],
            }))}
          />
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STAGES.map((st) => (
            <button
              key={st}
              onClick={() => setStageFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition-all ${
                stageFilter === st
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : isDark
                  ? 'bg-[#13182b] border-indigo-400/20 text-slate-300'
                  : 'bg-white border-indigo-200/80 text-slate-600 hover:bg-indigo-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search leads or company..."
            className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs outline-none focus:border-indigo-500 ${
              isDark
                ? 'bg-[#13182b] border-indigo-400/20 text-slate-100 placeholder:text-slate-500'
                : 'bg-white border-indigo-200/80 text-slate-900 placeholder:text-slate-400'
            }`}
          />
        </div>
      </div>

      {/* Leads Table */}
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className={`border-b ${isDark ? 'bg-[#101425] border-indigo-400/20' : 'bg-indigo-50/50 border-indigo-200/70'}`}>
            <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
              <th className="px-4 py-3">Lead & Company</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Est. Value</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Stage</th>
              <th className="px-4 py-3">Follow-Up</th>
              <th className="px-4 py-3">Task Sheet</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60 dark:divide-indigo-400/15">
            {filtered.map((lead) => {
              const owner = employees.find((e) => e.id === lead.ownerId);
              const linkedTasks = taskCountByLead[lead.id] || 0;
              return (
                <tr key={lead.id} className="hover:bg-indigo-500/5">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-sm flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-indigo-500" />
                      {lead.company}
                    </p>
                    <p className="text-xs text-slate-500">{lead.name} • {lead.notes}</p>
                  </td>
                  <td className="px-4 py-3 space-y-0.5 text-[11px] text-slate-500">
                    <p className="flex items-center gap-1"><Mail className="w-3 h-3" /> {lead.email || '—'}</p>
                    <p className="flex items-center gap-1"><Phone className="w-3 h-3" /> {lead.phone || '—'}</p>
                  </td>
                  <td className="px-4 py-3"><Badge tone="neutral">{lead.source}</Badge></td>
                  <td className="px-4 py-3 font-bold text-emerald-600">{formatINR(lead.valueInr)}</td>
                  <td className="px-4 py-3">{owner?.name || lead.ownerId || '—'}</td>
                  <td className="px-4 py-3">
                    <select
                      value={lead.stage}
                      onChange={(e) => handleQuickStage(lead, e.target.value)}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer ${
                        isDark
                          ? 'bg-[#101425] border-indigo-400/25 text-slate-100'
                          : 'bg-white border-indigo-200 text-slate-800'
                      }`}
                    >
                      {STAGES.filter((s) => s !== 'All').map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">{lead.followUp || '—'}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setLeadTaskFilter(lead.id);
                        setActiveTab('tasks');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
                    >
                      <ClipboardList className="w-3 h-3" />
                      {linkedTasks > 0 ? `${linkedTasks} Tasks` : '+ Task'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => openEdit(lead)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-500/10 cursor-pointer"
                        title="Edit Lead"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {isPrivileged && (
                        <button
                          onClick={() => handleDelete(lead)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="Delete Lead"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit CRM Lead' : 'Add New Lead'}
        subtitle="Saved directly to Leads DB in Turso Cloud"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField label="Contact Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Arjun Deshpande" />
            <InputField label="Company Name" required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="e.g., Horizon Systems" />
            <InputField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <InputField label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <SelectField label="Source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} options={['Inbound Web', 'Referral', 'LinkedIn', 'Partner', 'Conference', 'Cold Outreach']} />
            <SelectField label="Stage" value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} options={['New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost']} />
            <InputField label="Deal Value (INR)" type="number" value={form.valueInr} onChange={(e) => setForm({ ...form, valueInr: e.target.value })} />
            <InputField label="Follow-Up Date" type="date" value={form.followUp} onChange={(e) => setForm({ ...form, followUp: e.target.value })} />
          </div>
          {isPrivileged && (
            <SelectField
              label="Lead Owner"
              value={form.ownerId}
              onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
              options={staffEmployees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` }))}
            />
          )}
          <InputField label="Notes / Scope" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Project requirements, timeline..." />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editingId ? 'Save Changes' : 'Save Lead'}</Button>
          </div>
        </form>
      </Modal>
        </>
      )}
    </div>
  );
}
