import React, { useState, useMemo } from 'react';
import {
  Plus,
  MessageSquare,
  Clock,
  Send,
  CheckCircle2,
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
  Avatar,
} from '../components/UI';

const CATEGORIES = [
  'Payroll & Tax',
  'Leave & Attendance',
  'IT & Assets',
  'Policy & Benefits',
  'Workplace & Grievance',
];

const STATUSES = ['All', 'Open', 'In Progress', 'Waiting on Employee', 'Resolved'];

export default function TicketingModule({ globalSearch = '' }) {
  const {
    tickets,
    employees,
    currentUser,
    canAccessPrivate,
    can,
    notify,
    refreshData,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedId, setSelectedId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [replyText, setReplyText] = useState('');

  const [form, setForm] = useState({
    title: '',
    category: 'Payroll & Tax',
    priority: 'Medium',
    description: '',
  });

  const filtered = useMemo(() => {
    const q = globalSearch.toLowerCase().trim();
    return tickets.filter((t) => {
      if (!canAccessPrivate(t.requesterId)) return false;
      const sOk = statusFilter === 'All' || t.status === statusFilter;
      const qOk =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return sOk && qOk;
    });
  }, [tickets, statusFilter, globalSearch, canAccessPrivate]);

  const activeTicket = filtered.find((t) => t.id === selectedId) || filtered[0] || null;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    try {
      const res = await api('/api/tickets', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      await refreshData();
      setSelectedId(res.id);
      notify(`Ticket ${res.id} created and routed to HR/Ops`);
      setCreateOpen(false);
      setForm({ title: '', category: 'Payroll & Tax', priority: 'Medium', description: '' });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleStatusChange = async (ticketId, nextStatus) => {
    try {
      await api(`/api/tickets/${ticketId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await refreshData();
      notify(`Ticket ${ticketId} marked ${nextStatus}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !activeTicket) return;
    try {
      await api(`/api/tickets/${activeTicket.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text: replyText.trim() }),
      });
      await refreshData();
      setReplyText('');
      notify('Reply posted to ticket thread');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const priorityTone = (p) =>
    p === 'Urgent' ? 'rose' : p === 'High' ? 'amber' : p === 'Medium' ? 'sky' : 'neutral';

  const statusTone = (s) =>
    s === 'Resolved'
      ? 'emerald'
      : s === 'In Progress'
      ? 'terracotta'
      : s === 'Waiting on Employee'
      ? 'amber'
      : 'sky';

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Employee Helpdesk"
        title="HR Ticketing & SLA Desk"
        subtitle="Track payroll, leave, IT asset, and policy inquiries with transparent ownership and SLA timers"
        actions={
          can('tickets', 'create') && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Raise New Ticket
            </Button>
          )
        }
      />

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUSES.map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              statusFilter === st
                ? 'bg-[#2f4550] text-[#f4f1ea] border border-[#22333b] shadow-2xs'
                : isLight
                ? 'bg-[#ebe7de] border border-[#c6c0b2] text-[#45484c] hover:bg-[#e1dcd1]'
                : 'bg-[#202328] border border-[#343840] text-[#9ca1a7] hover:text-[#e2e4e8]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Ticket List */}
        <div className="lg:col-span-5 space-y-3">
          {filtered.map((t) => {
            const req = employees.find((e) => e.id === t.requesterId);
            const selected = activeTicket?.id === t.id;
            return (
              <Card
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`p-4 cursor-pointer transition-all ${
                  selected ? 'border-indigo-500 ring-1 ring-indigo-500/30' : 'hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-mono text-[11px] text-zinc-500">{t.id} • {t.category}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={priorityTone(t.priority)}>{t.priority}</Badge>
                    <Badge tone={statusTone(t.status)}>{t.status}</Badge>
                  </div>
                </div>
                <h3 className="text-sm font-semibold leading-snug">{t.title}</h3>
                <div className="flex items-center justify-between mt-3 text-[11px] text-zinc-500">
                  <span>By {req?.name || t.requesterId}</span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" /> {t.comments.length}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Active Ticket Thread */}
        <div className="lg:col-span-7">
          {activeTicket ? (
            <Card className="p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800/40 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="font-mono text-xs text-indigo-500 font-semibold">{activeTicket.id}</span>
                    <Badge tone={priorityTone(activeTicket.priority)}>{activeTicket.priority} Priority</Badge>
                    <Badge tone={statusTone(activeTicket.status)}>{activeTicket.status}</Badge>
                  </div>
                  <h2 className="text-lg font-serif font-medium">{activeTicket.title}</h2>
                  <p className="text-xs text-zinc-500 mt-1 flex items-center gap-3">
                    <span>Category: {activeTicket.category}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> SLA Due: {activeTicket.slaDue}
                    </span>
                  </p>
                </div>

                {can('tickets', 'edit') && (
                  <SelectField
                    value={activeTicket.status}
                    onChange={(e) => handleStatusChange(activeTicket.id, e.target.value)}
                    options={STATUSES.filter((s) => s !== 'All')}
                  />
                )}
              </div>

              <div className={`p-4 rounded-xl border text-xs leading-relaxed ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
                <p className="font-semibold text-zinc-400 mb-1">Description</p>
                <p>{activeTicket.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <Avatar
                    name={employees.find((e) => e.id === activeTicket.requesterId)?.name}
                    color={employees.find((e) => e.id === activeTicket.requesterId)?.avatarColor}
                    size="sm"
                  />
                  <div>
                    <p className="text-[10px] text-zinc-500 uppercase">Requester</p>
                    <p className="font-medium">{employees.find((e) => e.id === activeTicket.requesterId)?.name}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Avatar
                    name={employees.find((e) => e.id === activeTicket.assigneeId)?.name}
                    color={employees.find((e) => e.id === activeTicket.assigneeId)?.avatarColor}
                    size="sm"
                  />
                  <div>
                    <p className="text-[10px] text-zinc-500 uppercase">Assigned Owner</p>
                    <p className="font-medium">{employees.find((e) => e.id === activeTicket.assigneeId)?.name}</p>
                  </div>
                </div>
              </div>

              {/* Comments Thread */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Activity & Messages ({activeTicket.comments.length})
                </p>
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {activeTicket.comments.map((c, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border text-xs ${
                        isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'
                      }`}
                    >
                      <div className="flex justify-between text-[11px] text-zinc-500 mb-1">
                        <strong className={isLight ? 'text-zinc-800' : 'text-zinc-200'}>{c.author}</strong>
                        <span>{c.time}</span>
                      </div>
                      <p>{c.text}</p>
                    </div>
                  ))}
                </div>

                {activeTicket.status !== 'Resolved' ? (
                  <form onSubmit={handleAddComment} className="flex gap-2 pt-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply or update..."
                      className={`flex-1 px-3.5 py-2 rounded-xl border text-xs outline-none focus:border-indigo-500 ${
                        isLight
                          ? 'bg-zinc-50 border-zinc-300 text-zinc-900'
                          : 'bg-[#0e0f12] border-[#282a32] text-zinc-100'
                      }`}
                    />
                    <Button type="submit" size="sm">
                      <Send className="w-3.5 h-3.5" /> Reply
                    </Button>
                  </form>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-400 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> This ticket is resolved and closed.
                  </div>
                )}
              </div>
            </Card>
          ) : (
            <Card className="p-10 text-center text-sm text-zinc-500">
              Select a ticket from the queue to view details.
            </Card>
          )}
        </div>
      </div>

      {/* Create Ticket Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Raise an HR / IT Support Ticket"
        subtitle="Automatically routed to Payroll, People Ops, or Infrastructure based on category"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <InputField
            label="Subject"
            required
            placeholder="e.g., Need updated salary certificate for home loan"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <SelectField
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              options={CATEGORIES}
            />
            <SelectField
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              options={['Low', 'Medium', 'High', 'Urgent']}
            />
          </div>
          <label className="block">
            <span className="block text-xs font-medium mb-1.5 text-zinc-400">Details</span>
            <textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe your request clearly..."
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none focus:border-indigo-500 ${
                isLight
                  ? 'bg-zinc-50 border-zinc-300 text-zinc-900'
                  : 'bg-[#0e0f12] border-[#282a32] text-zinc-100'
              }`}
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Ticket</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
