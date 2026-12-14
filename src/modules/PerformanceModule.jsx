import React, { useMemo, useState } from 'react';
import {
  Target,
  Plus,
  Star,
  Award,
  TrendingUp,
  Trash2,
  ClipboardCheck,
  Download,
  Table2,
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
import { summarizeLogs } from './AttendancePeriodView';

function downloadPerformanceCsv(rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['Employee', 'Email', 'Department', 'Present', 'Late', 'Absent', 'Attendance %', 'Hours Worked', 'OKR Progress %', 'Rating (/5)', 'Grade'];
  const lines = [
    header.map(esc).join(','),
    ...rows.map((r) =>
      [
        r.emp.name,
        r.emp.email,
        r.emp.department,
        r.att.present + r.att.grace,
        r.att.late,
        r.att.absent,
        `${r.att.attendancePct}%`,
        r.att.hoursLabel,
        `${r.okrAvg}%`,
        r.rating || 'Pending',
        r.grade.label,
      ]
        .map(esc)
        .join(',')
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'techinfo-performance-sheet-2026-12.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export default function PerformanceModule() {
  const {
    objectives,
    reviews,
    attendanceLogs,
    timesheets,
    employees,
    staffEmployees,
    currentUser,
    isAdminOrHr,
    isManager,
    isPrivileged,
    canViewTeamRecord,
    canAccessPrivate,
    can,
    notify,
    refreshData,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const [empFilter, setEmpFilter] = useState('ALL');

  const baseObjectives = isAdminOrHr
    ? objectives
    : objectives.filter(
        (o) => o.ownerId === currentUser.id || o.department === currentUser.department
      );
  const visibleObjectives =
    isPrivileged && empFilter !== 'ALL'
      ? baseObjectives.filter((o) => o.ownerId === empFilter)
      : baseObjectives;

  const baseReviews = reviews.filter(
    (r) =>
      canAccessPrivate(r.employeeId) ||
      (isManager && r.reviewerId === currentUser.id)
  );
  const visibleReviews =
    isPrivileged && empFilter !== 'ALL'
      ? baseReviews.filter((r) => r.employeeId === empFilter)
      : baseReviews;

  const [tab, setTab] = useState('okrs');
  const [newOkrOpen, setNewOkrOpen] = useState(false);
  const [newRevOpen, setNewRevOpen] = useState(false);

  const sheetRows = useMemo(() => {
    const visibleStaff = staffEmployees.filter(
      (e) =>
        canViewTeamRecord(e.id) &&
        (!isPrivileged || empFilter === 'ALL' || e.id === empFilter)
    );
    return visibleStaff.map((emp) => {
      const empLogs = attendanceLogs.filter((l) => l.employeeId === emp.id);
      const att = summarizeLogs(empLogs);
      const empOkrs = objectives.filter((o) => o.ownerId === emp.id);
      const okrAvg =
        empOkrs.length > 0
          ? Math.round(empOkrs.reduce((s, o) => s + Number(o.progress || 0), 0) / empOkrs.length)
          : 0;
      const empRevs = reviews.filter((r) => r.employeeId === emp.id);
      const latestRev = empRevs[0];
      const rating = latestRev ? Number(latestRev.overallRating) : null;
      const tsHours = timesheets
        .filter((t) => t.employeeId === emp.id)
        .reduce((s, t) => s + Number(t.hours || 0), 0);

      let grade = { label: 'On Track', tone: 'sky' };
      if (rating !== null) {
        if (rating >= 4.5 && att.attendancePct >= 85) grade = { label: 'Outstanding', tone: 'emerald' };
        else if (rating >= 4.0) grade = { label: 'Strong', tone: 'sky' };
        else if (rating >= 3.5) grade = { label: 'Satisfactory', tone: 'amber' };
        else grade = { label: 'Needs Review', tone: 'rose' };
      } else if (att.attendancePct < 75) {
        grade = { label: 'Watchlist', tone: 'rose' };
      }

      return { emp, att, empOkrs, okrAvg, latestRev, rating, tsHours, grade };
    });
  }, [staffEmployees, canViewTeamRecord, isPrivileged, empFilter, attendanceLogs, objectives, reviews, timesheets]);

  const defaultTargetEmp = staffEmployees[0] || currentUser;

  const [okrForm, setOkrForm] = useState({
    ownerId: defaultTargetEmp.id,
    title: '',
    department: defaultTargetEmp.department,
    cycle: 'Q4 2026',
    kr1: '',
    current1: 0,
    target1: 100,
    unit1: '%',
  });

  const [revForm, setRevForm] = useState({
    employeeId: defaultTargetEmp.id,
    cycle: 'H2 2026',
    execution: 4.3,
    architecture: 4.2,
    ownership: 4.5,
    collaboration: 4.4,
    selfSummary: '',
    managerNotes: '',
    finalize: false,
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
      const assignee = staffEmployees.find((em) => em.id === res.ownerId) || currentUser;
      notify(`Assigned goal ${res.id} to ${assignee.name}`);
      setNewOkrOpen(false);
      setOkrForm({
        ownerId: defaultTargetEmp.id,
        title: '',
        department: defaultTargetEmp.department,
        cycle: 'Q4 2026',
        kr1: '',
        current1: 0,
        target1: 100,
        unit1: '%',
      });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteOkr = async (okrId) => {
    try {
      await api(`/api/objectives/${okrId}`, { method: 'DELETE' });
      await refreshData();
      notify(`Removed goal ${okrId}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateReview = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/reviews', {
        method: 'POST',
        body: JSON.stringify(revForm),
      });
      await refreshData();
      notify(`Saved performance review ${res.id}`);
      setNewRevOpen(false);
      setTab('reviews');
      setRevForm({
        employeeId: defaultTargetEmp.id,
        cycle: 'H2 2026',
        execution: 4.3,
        architecture: 4.2,
        ownership: 4.5,
        collaboration: 4.4,
        selfSummary: '',
        managerNotes: '',
        finalize: false,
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
        eyebrow="Growth, Goals & Appraisals"
        title="Goals & Performance Tracker"
        subtitle={
          isPrivileged
            ? 'Assign quarterly goals (OKRs) to individual employees, track progress sliders, and submit appraisal reviews'
            : 'Track your assigned quarterly OKRs, update key results, and review performance feedback'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isPrivileged && (
              <SelectField
                value={empFilter}
                onChange={(e) => setEmpFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'All Team Members' },
                  ...staffEmployees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` })),
                ]}
                className="min-w-[190px]"
              />
            )}
            {isPrivileged && (
              <Button variant="secondary" onClick={() => setNewRevOpen(true)}>
                <ClipboardCheck className="w-4 h-4" /> New Review
              </Button>
            )}
            {can('performance', 'create') && (
              <Button onClick={() => setNewOkrOpen(true)}>
                <Plus className="w-4 h-4" /> {isPrivileged ? 'Assign Goal (OKR)' : 'New Goal'}
              </Button>
            )}
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'okrs', label: `Objectives & Key Results (${visibleObjectives.length})` },
          { id: 'reviews', label: `Appraisal Reviews (${visibleReviews.length})` },
          { id: 'sheet', label: `Team Performance Summary (${sheetRows.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-[#2f4550] text-[#f4f1ea] border border-[#22333b] shadow-2xs'
                : isLight
                ? 'bg-[#ebe7de] border border-[#c6c0b2] text-[#45484c] hover:bg-[#e1dcd1]'
                : 'bg-[#202328] border border-[#343840] text-[#9ca1a7]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'sheet' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-[11px] text-slate-500">Employees Tracked</p>
              <p className="text-xl font-bold text-indigo-500 mt-0.5">{sheetRows.length}</p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] text-slate-500">Avg Attendance Rate</p>
              <p className="text-xl font-bold text-emerald-500 mt-0.5">
                {sheetRows.length > 0
                  ? Math.round(sheetRows.reduce((s, r) => s + r.att.attendancePct, 0) / sheetRows.length)
                  : 100}%
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] text-slate-500">Avg OKR Progress</p>
              <p className="text-xl font-bold text-cyan-500 mt-0.5">
                {sheetRows.filter((r) => r.empOkrs.length > 0).length > 0
                  ? Math.round(
                      sheetRows
                        .filter((r) => r.empOkrs.length > 0)
                        .reduce((s, r) => s + r.okrAvg, 0) /
                        sheetRows.filter((r) => r.empOkrs.length > 0).length
                    )
                  : 0}%
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] text-slate-500">Avg Review Rating</p>
              <p className="text-xl font-bold text-amber-500 mt-0.5">
                {sheetRows.filter((r) => r.rating !== null).length > 0
                  ? (
                      sheetRows
                        .filter((r) => r.rating !== null)
                        .reduce((s, r) => s + r.rating, 0) /
                      sheetRows.filter((r) => r.rating !== null).length
                    ).toFixed(1)
                  : '—'}{' '}
                / 5.0
              </p>
            </Card>
          </div>

          <Card className="overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-indigo-200/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Table2 className="w-4 h-4 text-indigo-500" />
                <div>
                  <h3 className="text-sm font-semibold">Employee Attendance & Performance Sheet</h3>
                  <p className="text-xs text-slate-500">
                    Consolidated attendance consistency, hours logged, OKR progress, and appraisal scores
                  </p>
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => downloadPerformanceCsv(sheetRows)}>
                <Download className="w-3.5 h-3.5" /> Export Sheet CSV
              </Button>
            </div>

            <table className="w-full text-left text-xs">
              <thead className={`border-b ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0f1324] border-indigo-400/20'}`}>
                <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-3 py-3 text-center">Present (P)</th>
                  <th className="px-3 py-3 text-center">Late</th>
                  <th className="px-3 py-3 text-center">Absent (AB)</th>
                  <th className="px-3 py-3">Attendance %</th>
                  <th className="px-3 py-3 text-right">Hours Worked</th>
                  <th className="px-3 py-3 text-center">OKR %</th>
                  <th className="px-3 py-3 text-center">Rating</th>
                  <th className="px-4 py-3 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/40">
                {sheetRows.map(({ emp, att, okrAvg, empOkrs, rating, grade }) => (
                  <tr key={emp.id} className="hover:bg-indigo-500/5">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={emp.name} color={emp.avatarColor} src={emp.profileImage} size="sm" />
                        <div>
                          <p className="font-semibold">{emp.name}</p>
                          <p className="text-[10px] text-slate-500">{emp.email} • {emp.department}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-emerald-500">{att.present + att.grace}</td>
                    <td className="px-3 py-3 text-center font-semibold text-amber-500">{att.late}</td>
                    <td className="px-3 py-3 text-center">
                      <Badge tone={att.absent > 0 ? 'rose' : 'neutral'}>{att.absent}</Badge>
                    </td>
                    <td className="px-3 py-3 min-w-[120px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              att.attendancePct >= 85
                                ? 'bg-emerald-500'
                                : att.attendancePct >= 70
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${att.attendancePct}%` }}
                          />
                        </div>
                        <span className="font-mono font-semibold text-[11px]">{att.attendancePct}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-indigo-500">{att.hoursLabel}</td>
                    <td className="px-3 py-3 text-center font-semibold">
                      {empOkrs.length > 0 ? `${okrAvg}%` : '—'}
                    </td>
                    <td className="px-3 py-3 text-center font-bold">
                      {rating !== null ? (
                        <span className="inline-flex items-center gap-1 text-amber-500">
                          <Star className="w-3.5 h-3.5 fill-amber-400" /> {rating.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge tone={grade.tone}>{grade.label}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      ) : tab === 'okrs' ? (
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
          {visibleObjectives.length === 0 ? (
            <Card className="lg:col-span-2 p-8 text-center text-xs text-slate-500">
              No quarterly goals (OKRs) logged yet. Click &ldquo;Assign Goal (OKR)&rdquo; above when ready to create new goals.
            </Card>
          ) : (
            visibleObjectives.map((okr) => {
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
                  <div className="flex items-start gap-2 shrink-0">
                    <span className="text-2xl font-bold text-indigo-500">{okr.progress}%</span>
                    {isPrivileged && (
                      <button
                        type="button"
                        onClick={() => handleDeleteOkr(okr.id)}
                        title="Delete Goal"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Overall Progress Bar */}
                <div className={`h-2 rounded overflow-hidden ${isLight ? 'bg-[#dcd6c8]' : 'bg-[#282b32]'}`}>
                  <div
                    className="h-full rounded bg-[#465b68] transition-all"
                    style={{ width: `${okr.progress}%` }}
                  />
                </div>

                {/* Key Results */}
                <div className="space-y-3 pt-1">
                  {okr.keyResults.map((kr) => (
                    <div
                      key={kr.id}
                      className={`p-3 rounded-xl border text-xs ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#101115] border-[#24262f]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-medium">{kr.label}</span>
                        <span className="font-mono text-indigo-500 font-semibold shrink-0">
                          {kr.current} / {kr.target} {kr.unit}
                        </span>
                      </div>
                      {can('performance', 'edit') && (
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min="0"
                            max={Math.max(kr.target, kr.current)}
                            step={kr.target < 10 ? 0.1 : 1}
                            value={kr.current}
                            onChange={(e) => handleUpdateKr(okr.id, kr.id, e.target.value)}
                            className="flex-1 accent-indigo-600 cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateKr(
                                okr.id,
                                kr.id,
                                Math.min(kr.target, Number(kr.current) + Math.max(1, Math.round(kr.target * 0.1)))
                              )
                            }
                            className="px-2 py-0.5 rounded-md bg-indigo-600/15 text-indigo-600 text-[10px] font-bold hover:bg-indigo-600 hover:text-white cursor-pointer"
                          >
                            +10%
                          </button>
                        </div>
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
          })
          )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleReviews.length === 0 ? (
            <Card className="lg:col-span-2 p-8 text-center text-xs text-slate-500">
              No appraisal reviews logged yet. Click &ldquo;New Review&rdquo; above when ready to start a review cycle.
            </Card>
          ) : (
            visibleReviews.map((rev) => {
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
          })
          )}
        </div>
      )}

      {/* Assign Goal (OKR) Modal */}
      <Modal
        open={newOkrOpen}
        onClose={() => setNewOkrOpen(false)}
        title={isPrivileged ? 'Assign Goal (OKR) to Employee' : 'Create Objective (OKR)'}
        subtitle="Set clear quarterly targets and track completion in real time"
      >
        <form onSubmit={handleCreateOkr} className="space-y-4">
          {isPrivileged && (
            <SelectField
              label="Assign To Employee"
              value={okrForm.ownerId}
              onChange={(e) => {
                const picked = staffEmployees.find((em) => em.id === e.target.value);
                setOkrForm({
                  ...okrForm,
                  ownerId: e.target.value,
                  department: picked?.department || okrForm.department,
                });
              }}
              options={staffEmployees.map((e) => ({
                value: e.id,
                label: `${e.name} — ${e.department} (${e.id})`,
              }))}
            />
          )}
          <InputField
            label="Goal / Objective Title"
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
              options={['Talent Acquisition', 'Bench Sales', 'Human Resources', 'Engineering', 'Finance & Payroll']}
            />
            <InputField
              label="Cycle"
              value={okrForm.cycle}
              onChange={(e) => setOkrForm({ ...okrForm, cycle: e.target.value })}
            />
          </div>
          <InputField
            label="Measurable Key Result"
            required
            placeholder="e.g., Reduce manual invoice reconciliation hours"
            value={okrForm.kr1}
            onChange={(e) => setOkrForm({ ...okrForm, kr1: e.target.value })}
          />
          <div className="grid grid-cols-3 gap-3">
            <InputField
              label="Starting Value"
              type="number"
              value={okrForm.current1}
              onChange={(e) => setOkrForm({ ...okrForm, current1: e.target.value })}
            />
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
            <Button type="submit">Assign & Publish Goal</Button>
          </div>
        </form>
      </Modal>

      {/* New Performance Appraisal Review Modal */}
      <Modal
        open={newRevOpen}
        onClose={() => setNewRevOpen(false)}
        title="Create Employee Performance Review"
        subtitle="Score competencies (1.0 – 5.0) and record appraisal feedback"
      >
        <form onSubmit={handleCreateReview} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Employee"
              value={revForm.employeeId}
              onChange={(e) => setRevForm({ ...revForm, employeeId: e.target.value })}
              options={staffEmployees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` }))}
            />
            <InputField
              label="Review Cycle"
              value={revForm.cycle}
              onChange={(e) => setRevForm({ ...revForm, cycle: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <InputField label="Execution" type="number" step="0.1" min="1" max="5" value={revForm.execution} onChange={(e) => setRevForm({ ...revForm, execution: e.target.value })} />
            <InputField label="Architecture" type="number" step="0.1" min="1" max="5" value={revForm.architecture} onChange={(e) => setRevForm({ ...revForm, architecture: e.target.value })} />
            <InputField label="Ownership" type="number" step="0.1" min="1" max="5" value={revForm.ownership} onChange={(e) => setRevForm({ ...revForm, ownership: e.target.value })} />
            <InputField label="Collaboration" type="number" step="0.1" min="1" max="5" value={revForm.collaboration} onChange={(e) => setRevForm({ ...revForm, collaboration: e.target.value })} />
          </div>
          <InputField
            label="Employee / Project Highlights"
            placeholder="Key milestones achieved during cycle..."
            value={revForm.selfSummary}
            onChange={(e) => setRevForm({ ...revForm, selfSummary: e.target.value })}
          />
          <InputField
            label="Manager Evaluation Notes"
            required
            placeholder="Strengths, growth areas, and next-quarter expectations..."
            value={revForm.managerNotes}
            onChange={(e) => setRevForm({ ...revForm, managerNotes: e.target.value })}
          />
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={revForm.finalize}
              onChange={(e) => setRevForm({ ...revForm, finalize: e.target.checked })}
              className="accent-indigo-600"
            />
            <span>Sign off & finalize review immediately</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewRevOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Performance Review</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
