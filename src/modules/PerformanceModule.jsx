import React, { useState } from 'react';
import {
  Target,
  Plus,
  Star,
  Award,
  TrendingUp,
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
import { DonutChart, BarChart } from '../components/Charts';

export default function PerformanceModule() {
  const {
    objectives,
    reviews,
    employees,
    currentUser,
    isAdminOrHr,
    isManager,
    canAccessPrivate,
    can,
    notify,
    refreshData,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const visibleObjectives = isAdminOrHr
    ? objectives
    : objectives.filter(
        (o) => o.ownerId === currentUser.id || o.department === currentUser.department
      );
  const visibleReviews = reviews.filter(
    (r) =>
      canAccessPrivate(r.employeeId) ||
      (isManager && r.reviewerId === currentUser.id)
  );
  const [tab, setTab] = useState('okrs');
  const [newOkrOpen, setNewOkrOpen] = useState(false);

  const [okrForm, setOkrForm] = useState({
    title: '',
    department: currentUser.department,
    cycle: 'Q4 2026',
    kr1: '',
    target1: 100,
    unit1: '%',
  });

  const handleUpdateKr = async (okrId, krId, nextVal) => {
    try {
      await api(`/api/objectives/${okrId}/kr/${krId}`, {
        method: 'PATCH',
        body: JSON.stringify({ current: Number(nextVal) }),
      });
      await refreshData();
      notify('Updated Key Result metric');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateOkr = async (e) => {
    e.preventDefault();
    if (!okrForm.title.trim()) return;
    try {
      const res = await api('/api/objectives', {
        method: 'POST',
        body: JSON.stringify(okrForm),
      });
      await refreshData();
      notify(`Added objective ${res.id}`);
      setNewOkrOpen(false);
      setOkrForm({
        title: '',
        department: currentUser.department,
        cycle: 'Q4 2026',
        kr1: '',
        target1: 100,
        unit1: '%',
      });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleFinalizeReview = async (revId) => {
    try {
      await api(`/api/reviews/${revId}/finalize`, { method: 'PATCH' });
      await refreshData();
      notify(`Appraisal ${revId} signed off`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Growth & Alignment"
        title="Performance & Goals (OKRs)"
        subtitle="Quarterly Objectives & Key Results, competency ratings, and H2 2026 appraisal cycles"
        actions={
          can('performance', 'create') && (
            <Button onClick={() => setNewOkrOpen(true)}>
              <Plus className="w-4 h-4" /> New Objective
            </Button>
          )
        }
      />

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab('okrs')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
            tab === 'okrs'
              ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
              : isLight
              ? 'bg-white border border-slate-200 text-slate-700 hover:bg-indigo-50'
              : 'bg-[#141519] border border-[#25272e] text-slate-400'
          }`}
        >
          Objectives & Key Results ({visibleObjectives.length})
        </button>
        <button
          onClick={() => setTab('reviews')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
            tab === 'reviews'
              ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
              : isLight
              ? 'bg-white border border-slate-200 text-slate-700 hover:bg-indigo-50'
              : 'bg-[#141519] border border-[#25272e] text-slate-400'
          }`}
        >
          Appraisal Reviews ({visibleReviews.length})
        </button>
      </div>

      {tab === 'okrs' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-5 p-6 space-y-3">
              <h3 className="text-sm font-semibold">OKR Confidence Mix</h3>
              <p className="text-xs text-slate-500">Status across {visibleObjectives.length} quarterly objectives</p>
              <DonutChart
                size={152}
                centerLabel="Goals"
                centerValue={visibleObjectives.length}
                data={[
                  {
                    label: 'Ahead',
                    value: visibleObjectives.filter((o) => o.confidence === 'Ahead').length,
                    color: '#10b981',
                  },
                  {
                    label: 'On Track',
                    value: visibleObjectives.filter((o) => o.confidence === 'On Track').length,
                    color: '#06b6d4',
                  },
                  {
                    label: 'At Risk',
                    value: visibleObjectives.filter((o) => o.confidence === 'At Risk').length,
                    color: '#f43f5e',
                  },
                ]}
              />
            </Card>
            <Card className="lg:col-span-7 p-6 space-y-3">
              <h3 className="text-sm font-semibold">Progress by Objective (%)</h3>
              <p className="text-xs text-slate-500">Live attainment score calculated from Key Results</p>
              <BarChart
                height={152}
                formatValue={(v) => `${v}%`}
                data={visibleObjectives.slice(0, 6).map((o) => ({
                  label: o.id,
                  value: o.progress,
                  gradient:
                    o.confidence === 'Ahead'
                      ? 'linear-gradient(135deg, #10b981, #14b8a6)'
                      : o.confidence === 'At Risk'
                      ? 'linear-gradient(135deg, #f43f5e, #ec4899)'
                      : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                }))}
              />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {visibleObjectives.map((okr) => {
            const owner = employees.find((e) => e.id === okr.ownerId);
            return (
              <Card key={okr.id} className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-[11px] text-zinc-500">{okr.id}</span>
                      <Badge tone="neutral">{okr.cycle}</Badge>
                      <Badge
                        tone={
                          okr.confidence === 'Ahead'
                            ? 'emerald'
                            : okr.confidence === 'At Risk'
                            ? 'rose'
                            : 'sky'
                        }
                      >
                        {okr.confidence}
                      </Badge>
                    </div>
                    <h3 className="text-base font-semibold leading-snug">{okr.title}</h3>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-bold text-indigo-500">{okr.progress}%</span>
                  </div>
                </div>

                {/* Overall Progress Bar */}
                <div className={`h-2 rounded-full overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-[#22242c]'}`}>
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-fuchsia-500 transition-all"
                    style={{ width: `${okr.progress}%` }}
                  />
                </div>

                {/* Key Results */}
                <div className="space-y-3 pt-1">
                  {okr.keyResults.map((kr) => (
                    <div
                      key={kr.id}
                      className={`p-3 rounded-xl border text-xs ${
                        isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-medium">{kr.label}</span>
                        <span className="font-mono text-[#fb923c] shrink-0">
                          {kr.current} / {kr.target} {kr.unit}
                        </span>
                      </div>
                      {can('performance', 'edit') && (
                        <input
                          type="range"
                          min="0"
                          max={Math.max(kr.target, kr.current)}
                          step={kr.target < 10 ? 0.1 : 1}
                          value={kr.current}
                          onChange={(e) => handleUpdateKr(okr.id, kr.id, e.target.value)}
                          className="w-full accent-indigo-600 cursor-pointer"
                        />
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/40 text-xs text-zinc-500">
                  <div className="flex items-center gap-2">
                    <Avatar name={owner?.name} color={owner?.avatarColor} size="sm" />
                    <span>{owner?.name} • {okr.department}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-zinc-400">
                    <TrendingUp className="w-3.5 h-3.5" /> Live Check-in
                  </span>
                </div>
              </Card>
            );
          })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleReviews.map((rev) => {
            const emp = employees.find((e) => e.id === rev.employeeId);
            const reviewer = employees.find((e) => e.id === rev.reviewerId);
            return (
              <Card key={rev.id} className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={emp?.name} color={emp?.avatarColor} size="md" />
                    <div>
                      <h3 className="font-semibold text-base">{emp?.name}</h3>
                      <p className="text-xs text-zinc-500">
                        {rev.cycle} • Reviewer: {reviewer?.name}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-500/15 text-indigo-500 font-bold text-sm">
                      <Star className="w-3.5 h-3.5 fill-current" /> {rev.overallRating}/5.0
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1">{rev.status}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {Object.entries(rev.competencies).map(([comp, score]) => (
                    <div
                      key={comp}
                      className={`p-3 rounded-xl border ${
                        isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'
                      }`}
                    >
                      <p className="text-zinc-500 text-[11px]">{comp}</p>
                      <p className="font-bold text-sm mt-0.5">{score} / 5.0</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 text-xs">
                  <div className={`p-3 rounded-xl border ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'}`}>
                    <p className="text-zinc-500 font-semibold mb-1">Self-Assessment</p>
                    <p>{rev.selfSummary}</p>
                  </div>
                  <div className={`p-3 rounded-xl border ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'}`}>
                    <p className="text-zinc-500 font-semibold mb-1">Manager Feedback</p>
                    <p>{rev.managerNotes}</p>
                  </div>
                </div>

                {rev.status !== 'Finalized & Signed Off' && can('performance', 'approve') && (
                  <div className="flex justify-end">
                    <Button size="sm" variant="success" onClick={() => handleFinalizeReview(rev.id)}>
                      <Award className="w-4 h-4" /> Sign Off Appraisal
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* New OKR Modal */}
      <Modal
        open={newOkrOpen}
        onClose={() => setNewOkrOpen(false)}
        title="Create New Objective (OKR)"
        subtitle="Align individual or pod goals with Trilumina quarterly priorities"
      >
        <form onSubmit={handleCreateOkr} className="space-y-4">
          <InputField
            label="Objective Title"
            required
            placeholder="e.g., Launch Automated Billing Reconciliation Pipeline"
            value={okrForm.title}
            onChange={(e) => setOkrForm({ ...okrForm, title: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <SelectField
              label="Department"
              value={okrForm.department}
              onChange={(e) => setOkrForm({ ...okrForm, department: e.target.value })}
              options={['Engineering', 'Design & UX', 'Strategy & Consulting', 'Human Resources', 'Quality Assurance', 'Infrastructure']}
            />
            <InputField
              label="Cycle"
              value={okrForm.cycle}
              onChange={(e) => setOkrForm({ ...okrForm, cycle: e.target.value })}
            />
          </div>
          <InputField
            label="Primary Key Result"
            required
            placeholder="e.g., Reduce manual invoice reconciliation hours"
            value={okrForm.kr1}
            onChange={(e) => setOkrForm({ ...okrForm, kr1: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Target Value"
              type="number"
              value={okrForm.target1}
              onChange={(e) => setOkrForm({ ...okrForm, target1: e.target.value })}
            />
            <InputField
              label="Unit"
              value={okrForm.unit1}
              onChange={(e) => setOkrForm({ ...okrForm, unit1: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewOkrOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Publish Objective</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
