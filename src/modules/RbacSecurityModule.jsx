import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  EyeOff,
  FileWarning,
  KeyRound,
  Check,
  Crown,
  UserPlus,
} from 'lucide-react';
import { api } from '../api/client';
import { DEFAULT_MANAGER_POLICY, useHrms } from '../context/HrmsContext';
import { MODULES } from '../data/mockData';
import { Card, SectionHeader, Badge, Button, Avatar, Modal, InputField } from '../components/UI';

const MANAGER_SPACE_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'people', label: 'Employee Directory' },
  { id: 'todos', label: 'My To-Do List' },
  { id: 'attdashboard', label: 'Attendance Dashboard' },
  { id: 'tasksheet', label: 'Task Sheet' },
  { id: 'leads', label: 'Leads DB' },
  { id: 'itadmin', label: 'IT Admin' },
  { id: 'holidays', label: 'Holidays' },
  { id: 'attendance', label: 'Attendance & Leave' },
  { id: 'tracking', label: 'Working Hours' },
  { id: 'screentime', label: 'Screen Time (WFH)' },
  { id: 'payroll', label: 'Payroll & Tax' },
  { id: 'vault', label: 'Statutory & Vault' },
  { id: 'performance', label: 'Goals & Performance' },
  { id: 'tickets', label: 'HR Helpdesk' },
];

const MANAGER_CAPABILITY_FLAGS = [
  {
    key: 'canViewPersonalDetails',
    label: 'View Personal Details & KYC',
    desc: 'Allows viewing employees mobile numbers, emergency contacts, bank numbers & PAN/Aadhaar images.',
  },
  {
    key: 'canEditPersonalDetails',
    label: 'Edit Personal Profiles & KYC',
    desc: 'Allows updating employee profiles, uploading photos & verifying KYC (Owners remain protected).',
  },
  {
    key: 'canViewSalaries',
    label: 'View Salaries & Payslips',
    desc: 'Allows opening employee CTC figures and monthly payslips across team members.',
  },
  {
    key: 'canEditSalariesAndPayroll',
    label: 'Change Salaries, Tax & Run Payroll',
    desc: 'Allows modifying employee CTC/tax regime and generating monthly payroll batches.',
  },
  {
    key: 'canChangeWorkMode',
    label: 'Switch Work Mode (WFH / Hybrid / On-Site)',
    desc: 'Allows toggling employee WFH / Hybrid / On-Site assignments in Directory & Screen Time.',
  },
  {
    key: 'canApproveLeaves',
    label: 'Approve / Reject Leave Requests',
    desc: 'Allows Managers to approve (PL / L) or reject team leave requests alongside Owners.',
  },
  {
    key: 'canApproveEarlyLogout',
    label: 'Approve / Reject Early Logout',
    desc: 'Allows Managers to review and deduct/reject employee early logout requests.',
  },
  {
    key: 'canMarkAttendance',
    label: 'Mark Team Attendance / Absent',
    desc: 'Allows Managers to mark Present / Absent / Leave directly on team attendance.',
  },
];

const PERM_KEYS = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'approve', label: 'Approve' },
  { key: 'export', label: 'Export' },
  { key: 'viewPII', label: 'View PII' },
];

export default function RbacSecurityModule() {
  const {
    activeRole,
    rolesConfig,
    securitySettings,
    managerPolicy,
    employees,
    isOwner,
    auditLogs,
    can,
    notify,
    refreshData,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const [selectedRoleTab, setSelectedRoleTab] = useState('Manager');
  const [coOwnerOpen, setCoOwnerOpen] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [coOwnerForm, setCoOwnerForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Co-Founder & Managing Partner',
    phone: '+91 ',
  });
  const canEditRbac = can('rbac', 'edit');
  const ownerAccounts = employees.filter((e) => e.rbacRole === 'Owner');

  const handleAddCoOwner = async (e) => {
    e.preventDefault();
    if (!coOwnerForm.name.trim() || !coOwnerForm.email.trim()) return;
    try {
      const res = await api('/api/employees', {
        method: 'POST',
        body: JSON.stringify({
          ...coOwnerForm,
          rbacRole: 'Owner',
          department: 'Executive Leadership',
          workMode: 'Hybrid',
        }),
      });
      await refreshData();
      notify(`Added Workspace Owner: ${res.employee.name} (${res.employee.id})`);
      setCoOwnerOpen(false);
      setCoOwnerForm({
        name: '',
        email: '',
        password: '',
        role: 'Co-Founder & Managing Partner',
        phone: '+91 ',
      });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const togglePermission = async (roleName, modId, permKey) => {
    if (!canEditRbac) {
      notify('Only Owner can modify RBAC matrix rules', 'error');
      return;
    }
    if (roleName === 'Owner' && modId === 'rbac' && permKey === 'view') {
      notify('Cannot lock out Owner from RBAC Governance', 'error');
      return;
    }
    const nextPerms = {
      ...rolesConfig[roleName].permissions,
      [modId]: {
        ...rolesConfig[roleName].permissions[modId],
        [permKey]: !rolesConfig[roleName].permissions[modId][permKey],
      },
    };
    try {
      await api(`/api/rbac/${roleName}`, {
        method: 'PATCH',
        body: JSON.stringify({ permissions: nextPerms }),
      });
      await refreshData();
      notify(`Updated ${roleName} permission for ${modId}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const toggleSecurityFlag = async (key, label) => {
    if (!canEditRbac) {
      notify('Security controls require Owner privileges', 'error');
      return;
    }
    const nextSettings = { ...securitySettings, [key]: !securitySettings[key] };
    try {
      await api('/api/security-settings', {
        method: 'PATCH',
        body: JSON.stringify(nextSettings),
      });
      await refreshData();
      notify(`${label}: ${nextSettings[key] ? 'Enabled' : 'Disabled'}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const updateManagerPolicy = async (nextPolicy, toastMessage) => {
    if (!isOwner) {
      notify('Only Workspace Owners can change Manager visibility and restrictions', 'error');
      return;
    }
    setSavingPolicy(true);
    try {
      await api('/api/security-settings', {
        method: 'PATCH',
        body: JSON.stringify({
          ...securitySettings,
          managerPolicy: nextPolicy,
        }),
      });
      await refreshData();
      notify(toastMessage || 'Updated Manager access & visibility rules');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingPolicy(false);
    }
  };

  const roleDef = rolesConfig[selectedRoleTab] || Object.values(rolesConfig)[0] || {
    label: selectedRoleTab,
    badge: '',
    description: '',
    permissions: {},
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Zero-Trust Governance"
        title="RBAC, Security & Privacy Controls"
        subtitle="Granular role permissions across all 10 modules, India DPDP Act privacy masking, and immutable audit logs"
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="terracotta">Active Session: {activeRole}</Badge>
            {isOwner && (
              <Button size="sm" onClick={() => setCoOwnerOpen(true)}>
                <UserPlus className="w-3.5 h-3.5" /> Add Another Owner
              </Button>
            )}
          </div>
        }
      />

      {/* Workspace Owners & Co-Owners */}
      {isOwner && (
        <Card className="p-6 space-y-4 border-l-4 border-l-indigo-500">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                Workspace Owners & Co-Owners ({ownerAccounts.length})
              </h2>
              <p className="text-xs text-slate-500">
                Owners hold unrestricted governance access and remain excluded from Employee lists
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setCoOwnerOpen(true)}>
              <UserPlus className="w-3.5 h-3.5" /> Add Co-Owner
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ownerAccounts.map((ow) => (
              <div
                key={ow.id}
                className={`p-3.5 rounded-xl border flex items-center gap-3 ${
                  isLight ? 'bg-slate-50/70 border-indigo-200/70' : 'bg-[#101425] border-indigo-400/20'
                }`}
              >
                <Avatar name={ow.name} color={ow.avatarColor} src={ow.profileImage} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold truncate">{ow.name}</p>
                    <Badge tone="terracotta">Owner</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{ow.email}</p>
                  <p className="text-[10px] text-slate-400 truncate">{ow.role} • {ow.id}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Security & Privacy Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          {
            key: 'maskPiiByDefault',
            label: 'Mask PII (PAN / Bank / Phone) by Default',
            desc: 'Requires explicit unmask & RBAC View PII permission.',
            icon: EyeOff,
          },
          {
            key: 'enforce2FA',
            label: 'Enforce Hardware / TOTP 2FA',
            desc: 'Mandatory MFA for Payroll, Statutory, and Vault modules.',
            icon: KeyRound,
          },
          {
            key: 'auditAllBankViews',
            label: 'Log Every Bank & PAN Unmask Event',
            desc: 'Writes actor, IP, and timestamp to immutable security trail.',
            icon: FileWarning,
          },
          {
            key: 'documentWatermarking',
            label: 'Dynamic Document Watermarking',
            desc: 'Stamps viewer employee ID on Vault previews & exports.',
            icon: Lock,
          },
          {
            key: 'dpdpConsentRequired',
            label: 'DPDP Act 2023 Data Consent Gate',
            desc: 'Tracks employee consent for KYC & payroll data processing.',
            icon: ShieldCheck,
          },
          {
            key: 'ipAllowlistEnabled',
            label: 'Hyderabad Studio VPN / IP Allowlist',
            desc: 'Restrict payroll export actions to verified office IPs.',
            icon: Lock,
          },
        ].map((ctrl) => {
          const Icon = ctrl.icon;
          const active = securitySettings[ctrl.key];
          return (
            <Card key={ctrl.key} className="p-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-zinc-500/15 text-zinc-400'}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold">{ctrl.label}</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">{ctrl.desc}</p>
                </div>
              </div>
              <button
                onClick={() => toggleSecurityFlag(ctrl.key, ctrl.label)}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                  active ? 'bg-indigo-600' : 'bg-zinc-700'
                }`}
                aria-label={ctrl.label}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    active ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </Card>
          );
        })}
      </div>

      {/* Manager Visibility, Access & Restrictions (Owner-Only Control) */}
      {isOwner && (
        <Card className="p-6 space-y-5 border-l-4 border-l-emerald-500">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Manager Access, Visibility &amp; Restrictions
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Control exactly who Managers see, what pages appear in their sidebar, and which actions are Allowed or Restricted.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={savingPolicy}
              onClick={() => updateManagerPolicy(DEFAULT_MANAGER_POLICY, 'Reset Manager access to strict defaults')}
            >
              Reset to Strict Defaults
            </Button>
          </div>

          {/* 1. Roster Visibility Scope */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              1. Who Managers Can See in Directory &amp; Team Views (Owners Always Hidden)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {
                  val: 'employees_only',
                  title: 'Employees List Only',
                  desc: 'Sees only Employee accounts (hides HR, Owners & other Managers).',
                },
                {
                  val: 'department_only',
                  title: 'Own Department Employees',
                  desc: 'Sees only Employees in the Manager’s own department.',
                },
                {
                  val: 'all_non_owners',
                  title: 'All Non-Owners',
                  desc: 'Sees Employees, HR & other Managers (never Owners).',
                },
              ].map((opt) => {
                const active = managerPolicy.rosterScope === opt.val;
                return (
                  <button
                    key={opt.val}
                    type="button"
                    disabled={savingPolicy}
                    onClick={() =>
                      updateManagerPolicy(
                        { ...managerPolicy, rosterScope: opt.val },
                        `Manager roster visibility set to: ${opt.title}`
                      )
                    }
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40'
                        : isLight
                        ? 'border-slate-200 bg-slate-50/70 hover:border-indigo-300'
                        : 'border-[#25272e] bg-[#101115] hover:border-indigo-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{opt.title}</span>
                      {active && <Badge tone="emerald">Active</Badge>}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Manager Data & Action Allowances / Restrictions */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              2. Allowed Actions &amp; Restrictions for Managers
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MANAGER_CAPABILITY_FLAGS.map((flag) => {
                const allowed = Boolean(managerPolicy[flag.key]);
                return (
                  <div
                    key={flag.key}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                      isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#101115] border-[#25272e]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold">{flag.label}</p>
                        <Badge tone={allowed ? 'emerald' : 'rose'}>
                          {allowed ? 'Allowed' : 'Restricted'}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{flag.desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={savingPolicy}
                      onClick={() =>
                        updateManagerPolicy(
                          { ...managerPolicy, [flag.key]: !allowed },
                          `${flag.label}: ${!allowed ? 'Allowed for Managers' : 'Restricted from Managers'}`
                        )
                      }
                      aria-label={flag.label}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                        allowed ? 'bg-emerald-600' : 'bg-zinc-600'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          allowed ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Manager Workspace / Page Access */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              3. Pages &amp; Sidebar Tabs Managers Can Access
            </p>
            <div className="flex flex-wrap gap-2">
              {MANAGER_SPACE_ITEMS.map((sp) => {
                const enabled = managerPolicy.allowedSpaces?.[sp.id] !== false;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    disabled={savingPolicy}
                    onClick={() =>
                      updateManagerPolicy(
                        {
                          ...managerPolicy,
                          allowedSpaces: {
                            ...managerPolicy.allowedSpaces,
                            [sp.id]: !enabled,
                          },
                        },
                        `${sp.label} page ${!enabled ? 'enabled' : 'hidden'} for Managers`
                      )
                    }
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      enabled
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-500 line-through opacity-80'
                    }`}
                  >
                    {enabled ? <Check className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                    {sp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      {/* RBAC Matrix */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Role-Based Access Control (RBAC) Matrix</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Select a role to inspect or customize module-level capabilities. Use the sidebar switcher to test any role live.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.keys(rolesConfig).map((r) => (
              <button
                key={r}
                onClick={() => setSelectedRoleTab(r)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  selectedRoleTab === r
                    ? 'bg-[#2f4550] text-[#f4f1ea] border border-[#22333b] shadow-2xs'
                    : isLight
                    ? 'bg-[#ebe7de] border border-[#c6c0b2] text-[#45484c] hover:bg-[#e1dcd1]'
                    : 'bg-[#202328] border border-[#343840] text-[#9ca1a7] hover:text-[#e2e4e8]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
          <div>
            <strong className="text-sm">{roleDef.label}</strong>{' '}
            <span className="text-zinc-500">({roleDef.badge}) — {roleDef.description}</span>
          </div>
          <Badge tone="neutral">Sign out to test another account</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={`border-b ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
              <tr className="text-zinc-500 uppercase tracking-wider text-[10px]">
                <th className="px-4 py-3">HRMS Module</th>
                {PERM_KEYS.map((p) => (
                  <th key={p.key} className="px-4 py-3 text-center">
                    {p.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40">
              {MODULES.map((mod) => {
                const perms = roleDef.permissions[mod.id] || {};
                return (
                  <tr key={mod.id} className="hover:bg-indigo-500/5">
                    <td className="px-4 py-3 font-medium">{mod.label}</td>
                    {PERM_KEYS.map((p) => {
                      const on = Boolean(perms[p.key]);
                      return (
                        <td key={p.key} className="px-4 py-3 text-center">
                          <button
                            onClick={() => togglePermission(selectedRoleTab, mod.id, p.key)}
                            className={`w-7 h-7 rounded-lg inline-flex items-center justify-center border transition-all cursor-pointer ${
                              on
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                                : 'bg-zinc-800/30 border-zinc-700/40 text-zinc-600'
                            }`}
                          >
                            {on ? <Check className="w-3.5 h-3.5" /> : '—'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Immutable Audit Trail */}
      <Card className="overflow-x-auto">
        <div className="px-6 py-4 border-b border-zinc-800/40 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Security & Privacy Audit Trail</h2>
            <p className="text-xs text-zinc-500">Live log of PII accesses, role switches, approvals, and policy updates</p>
          </div>
          <Badge tone="neutral">{auditLogs.length} events</Badge>
        </div>
        <table className="w-full text-left text-xs">
          <thead className={`border-b ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
            <tr className="text-zinc-500 uppercase tracking-wider text-[10px]">
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-4 py-3">Source IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/40">
            {auditLogs.slice(0, 15).map((a) => (
              <tr key={a.id} className="hover:bg-indigo-500/5">
                <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">{a.timestamp}</td>
                <td className="px-4 py-3 font-medium">{a.actor}</td>
                <td className="px-4 py-3">{a.action}</td>
                <td className="px-4 py-3 text-zinc-400">{a.target}</td>
                <td className="px-4 py-3">
                  <Badge tone={a.severity === 'Sensitive' ? 'amber' : a.severity === 'Security' ? 'rose' : 'sky'}>
                    {a.severity}
                  </Badge>
                </td>
                <td className="px-4 py-3 font-mono text-zinc-500">{a.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Add Co-Owner Modal */}
      <Modal
        open={coOwnerOpen}
        onClose={() => setCoOwnerOpen(false)}
        title="Add Another Workspace Owner"
        subtitle="Grants full Owner governance, RBAC, payroll, and employee management privileges"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddCoOwner} className="space-y-4">
          <InputField
            label="Full Name"
            required
            placeholder="e.g., Siddharth Verma"
            value={coOwnerForm.name}
            onChange={(e) => setCoOwnerForm({ ...coOwnerForm, name: e.target.value })}
          />
          <InputField
            label="Work Email (Login ID)"
            type="email"
            required
            placeholder="partner@techinfo.co"
            value={coOwnerForm.email}
            onChange={(e) => setCoOwnerForm({ ...coOwnerForm, email: e.target.value })}
          />
          <InputField
            label="Initial Password (min 6 chars)"
            type="password"
            placeholder="Default: Trilumina@2026"
            value={coOwnerForm.password}
            onChange={(e) => setCoOwnerForm({ ...coOwnerForm, password: e.target.value })}
          />
          <InputField
            label="Executive Title"
            value={coOwnerForm.role}
            onChange={(e) => setCoOwnerForm({ ...coOwnerForm, role: e.target.value })}
          />
          <InputField
            label="Phone Number"
            value={coOwnerForm.phone}
            onChange={(e) => setCoOwnerForm({ ...coOwnerForm, phone: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCoOwnerOpen(false)}>Cancel</Button>
            <Button type="submit"><UserPlus className="w-4 h-4" /> Create Owner Account</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
