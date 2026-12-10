import React, { useState, useMemo } from 'react';
import { Laptop, ShieldAlert, Plus, Server, LifeBuoy, LogOut } from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import {
  Card,
  StatCard,
  SectionHeader,
  Badge,
  Button,
  Modal,
  InputField,
  SelectField,
} from '../components/UI';
import { DonutChart, BarChart } from '../components/Charts';

export default function ItAdminModule() {
  const {
    assets,
    tickets,
    staffEmployees,
    employees,
    isAdminOrHr,
    isPrivileged,
    notify,
    refreshData,
    navigateTo,
    theme,
  } = useHrms();
  const isDark = theme === 'dark';

  const [assetModal, setAssetModal] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category: 'Laptop',
    serial: '',
    assignedTo: staffEmployees[0]?.id || '',
    condition: 'New',
  });

  const itTickets = tickets.filter((t) => t.category === 'IT & Assets');
  const openItTickets = itTickets.filter((t) => t.status !== 'Resolved');
  const activeAccounts = employees.filter((e) => e.isActive !== false).length;
  const deactivatedAccounts = employees.filter((e) => e.isActive === false).length;

  const assetsByCategory = useMemo(() => {
    const map = {};
    assets.forEach((a) => {
      map[a.category] = (map[a.category] || 0) + 1;
    });
    const palette = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];
    return Object.entries(map).map(([cat, count], i) => ({
      label: cat,
      value: count,
      color: palette[i % palette.length],
    }));
  }, [assets]);

  const handleAssignAsset = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      const res = await api('/api/assets', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      await refreshData();
      notify(`Provisioned asset ${form.name} (${res.id})`);
      setAssetModal(false);
      setForm({
        name: '',
        category: 'Laptop',
        serial: '',
        assignedTo: staffEmployees[0]?.id || '',
        condition: 'New',
      });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleRevokeSession = async (emp) => {
    try {
      await api(`/api/employees/${emp.id}/revoke-session`, { method: 'POST' });
      notify(`Revoked active JWT session for ${emp.name}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Dashboards • Infrastructure"
        title="IT Admin & Asset Control"
        subtitle="Manage hardware provisioning, IT support tickets, active sessions, and Turso Cloud health"
        actions={
          <>
            <Button variant="secondary" onClick={() => navigateTo('tickets')}>
              <LifeBuoy className="w-4 h-4" /> IT Tickets ({openItTickets.length})
            </Button>
            {isPrivileged && (
              <Button onClick={() => setAssetModal(true)}>
                <Plus className="w-4 h-4" /> Provision Hardware
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Managed Hardware" value={assets.length} hint="Laptops, monitors & keys" icon={Laptop} tone="terracotta" />
        <StatCard label="Open IT Requests" value={openItTickets.length} hint={`${itTickets.length} total IT tickets`} icon={LifeBuoy} tone="sky" />
        <StatCard label="Active Portal Accounts" value={activeAccounts} hint={`${deactivatedAccounts} deactivated / kicked`} icon={ShieldAlert} tone="emerald" />
        <StatCard label="Database Engine" value="Turso Cloud" hint="libSQL Edge • Active" icon={Server} tone="purple" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 p-6 space-y-3">
          <h3 className="text-sm font-semibold">Hardware Inventory by Category</h3>
          <DonutChart
            size={156}
            centerLabel="Assets"
            centerValue={assets.length}
            data={assetsByCategory}
          />
        </Card>

        <Card className="lg:col-span-7 p-6 space-y-3">
          <h3 className="text-sm font-semibold">IT Support Queue & Device Health</h3>
          <BarChart
            height={156}
            data={[
              { label: 'Active Assets', value: assets.length, gradient: 'linear-gradient(135deg, #6366f1, #8b5cf6)' },
              { label: 'Open IT Tkts', value: openItTickets.length, gradient: 'linear-gradient(135deg, #f59e0b, #f97316)' },
              { label: 'Active Users', value: activeAccounts, gradient: 'linear-gradient(135deg, #10b981, #14b8a6)' },
              { label: 'Offboarded', value: deactivatedAccounts, gradient: 'linear-gradient(135deg, #f43f5e, #ec4899)' },
            ]}
          />
        </Card>
      </div>

      {/* Hardware Asset Registry */}
      <Card className="overflow-x-auto">
        <div className="px-6 py-4 border-b border-indigo-200/60 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">Company Hardware & Device Registry</h3>
            <p className="text-xs text-slate-500">Serial numbers, assigned employees, condition, and warranty status</p>
          </div>
          <Badge tone="terracotta">{assets.length} Devices</Badge>
        </div>
        <table className="w-full text-left text-xs">
          <thead className={`border-b ${isDark ? 'bg-[#101425] border-indigo-400/20' : 'bg-indigo-50/50 border-indigo-200/70'}`}>
            <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
              <th className="px-4 py-3">Device & ID</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Serial</th>
              <th className="px-4 py-3">Assigned Employee</th>
              <th className="px-4 py-3">Warranty End</th>
              <th className="px-4 py-3">Condition</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60">
            {assets.map((ast) => {
              const owner = employees.find((e) => e.id === ast.assignedTo);
              return (
                <tr key={ast.id} className="hover:bg-indigo-500/5">
                  <td className="px-4 py-3">
                    <p className="font-semibold">{ast.name}</p>
                    <p className="text-[11px] font-mono text-slate-500">{ast.id}</p>
                  </td>
                  <td className="px-4 py-3"><Badge tone="sky">{ast.category}</Badge></td>
                  <td className="px-4 py-3 font-mono text-slate-500">{ast.serial}</td>
                  <td className="px-4 py-3 font-medium">{owner?.name || ast.assignedTo}</td>
                  <td className="px-4 py-3 font-mono">{ast.warrantyEnd}</td>
                  <td className="px-4 py-3"><Badge tone="emerald">{ast.condition}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {/* Endpoint Session Control (Owner / HR) */}
      {isAdminOrHr && (
        <Card className="overflow-x-auto">
          <div className="px-6 py-4 border-b border-indigo-200/60 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold">Employee Access & Active Sessions</h3>
              <p className="text-xs text-slate-500">Force-sign-out compromised sessions immediately across the workspace</p>
            </div>
            <Badge tone="emerald">{activeAccounts} Active</Badge>
          </div>
          <table className="w-full text-left text-xs">
            <thead className={`border-b ${isDark ? 'bg-[#101425] border-indigo-400/20' : 'bg-indigo-50/50 border-indigo-200/70'}`}>
              <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Work Mode</th>
                <th className="px-4 py-3">Account State</th>
                <th className="px-4 py-3 text-right">Session Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60">
              {staffEmployees.map((emp) => (
                <tr key={emp.id} className="hover:bg-indigo-500/5">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold">{emp.name}</p>
                    <p className="text-[11px] text-slate-500">{emp.email}</p>
                  </td>
                  <td className="px-4 py-2.5"><Badge tone="neutral">{emp.rbacRole}</Badge></td>
                  <td className="px-4 py-2.5">{emp.workMode}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={emp.isActive !== false ? 'emerald' : 'rose'}>
                      {emp.isActive !== false ? 'Active' : 'Deactivated'}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Button size="sm" variant="secondary" onClick={() => handleRevokeSession(emp)}>
                      <LogOut className="w-3.5 h-3.5" /> Revoke Session
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={assetModal}
        onClose={() => setAssetModal(false)}
        title="Provision & Assign Hardware Asset"
        subtitle="Assign laptop, monitor, or security key to an employee"
      >
        <form onSubmit={handleAssignAsset} className="space-y-4">
          <InputField
            label="Device Name"
            required
            placeholder="e.g., MacBook Pro 14 M4"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <SelectField
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              options={['Laptop', 'Monitor', 'Security Key', 'Access Badge', 'Mobile Device']}
            />
            <InputField
              label="Serial Number"
              placeholder="Auto-generated if blank"
              value={form.serial}
              onChange={(e) => setForm({ ...form, serial: e.target.value })}
            />
          </div>
          <SelectField
            label="Assign To Employee"
            value={form.assignedTo}
            onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
            options={staffEmployees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAssetModal(false)}>Cancel</Button>
            <Button type="submit">Assign Asset</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
