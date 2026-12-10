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
import { useHrms } from '../context/HrmsContext';
import { MODULES } from '../data/mockData';
import { Card, SectionHeader, Badge, Button, Avatar, Modal, InputField } from '../components/UI';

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
    employees,
    isOwner,
    auditLogs,
    can,
    notify,
    refreshData,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const [selectedRoleTab, setSelectedRoleTab] = useState('HR');
  const [coOwnerOpen, setCoOwnerOpen] = useState(false);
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
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  selectedRoleTab === r
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
                    : isLight
                    ? 'bg-slate-100 text-slate-700 hover:bg-indigo-50'
                    : 'bg-[#1a1b21] text-slate-400 hover:text-white'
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
            placeholder="partner@trilumina.in"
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
