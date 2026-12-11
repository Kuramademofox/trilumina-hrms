import React, { useState, useEffect } from 'react';
import {
  Printer,
  Download,
  Calculator,
  ReceiptIndianRupee,
  Lock,
  Save,
  Play,
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import { COMPANY_INFO } from '../data/mockData';
import {
  Card,
  SectionHeader,
  Badge,
  Button,
  Modal,
  SelectField,
  InputField,
  formatINR,
} from '../components/UI';
import { DonutChart, BarChart } from '../components/Charts';
import { getCurrentMonthLabelIst, getMonthEndIsoIst } from '../utils/istDate';

function calcTaxOld(gross, sec80c, sec80d, hraExempt) {
  const stdDed = 50000;
  const taxable = Math.max(0, gross - stdDed - Math.min(150000, sec80c) - Math.min(75000, sec80d) - hraExempt);
  let tax = 0;
  if (taxable > 1000000) tax += (taxable - 1000000) * 0.3 + 112500;
  else if (taxable > 500000) tax += (taxable - 500000) * 0.2 + 12500;
  else if (taxable > 250000) tax += (taxable - 250000) * 0.05;
  if (taxable <= 500000) tax = 0;
  return { taxable, totalTax: Math.round(tax * 1.04) };
}

function calcTaxNew(gross) {
  const stdDed = 75000;
  const taxable = Math.max(0, gross - stdDed);
  let tax = 0;
  if (taxable > 1500000) tax += (taxable - 1500000) * 0.3 + 140000;
  else if (taxable > 1200000) tax += (taxable - 1200000) * 0.2 + 80000;
  else if (taxable > 1000000) tax += (taxable - 1000000) * 0.15 + 50000;
  else if (taxable > 700000) tax += (taxable - 700000) * 0.1 + 20000;
  else if (taxable > 300000) tax += (taxable - 300000) * 0.05;
  if (taxable <= 700000) tax = 0;
  return { taxable, totalTax: Math.round(tax * 1.04) };
}

export default function PayrollTaxModule() {
  const {
    currentUser,
    employees,
    staffEmployees,
    attendanceLogs,
    isAdminOrHr,
    isPrivileged,
    payslips,
    refreshData,
    notify,
    logAudit,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const [selectedEmpId, setSelectedEmpId] = useState(
    currentUser.rbacRole === 'Owner' ? '' : currentUser.id
  );
  const [activeSlip, setActiveSlip] = useState(null);
  const [runModal, setRunModal] = useState(false);
  const [runForm, setRunForm] = useState({ month: getCurrentMonthLabelIst(), payDate: getMonthEndIsoIst() });
  const [runningPayroll, setRunningPayroll] = useState(false);

  const targetEmp =
    (isPrivileged
      ? staffEmployees.find((e) => e.id === selectedEmpId) || staffEmployees[0]
      : employees.find((e) => e.id === currentUser.id)) || currentUser;

  const canSeeSalaryAndPayslips = isAdminOrHr || targetEmp.id === currentUser.id;
  const canEditTax = isPrivileged; // Owner, HR, or Manager fixes tax; employees CANNOT change tax or salary!
  const effectiveCtc = Number(targetEmp.ctcAnnual || 0);

  const empSlips = canSeeSalaryAndPayslips ? payslips.filter((p) => p.employeeId === targetEmp.id) : [];

  // If an employee has no pre-seeded slips, synthesize one dynamically from their CTC!
  const displaySlips = !canSeeSalaryAndPayslips
    ? []
    : empSlips.length > 0
    ? empSlips
    : [
        {
          id: `PAY-2026-11-${targetEmp.id}`,
          employeeId: targetEmp.id,
          month: 'November 2026',
          payDate: '2026-11-30',
          paidDays: 22,
          lopDays: 0,
          bankRef: 'HDFC-NEFT-883920999',
          earnings: {
            basic: Math.round((effectiveCtc / 12) * 0.5),
            hra: Math.round((effectiveCtc / 12) * 0.25),
            specialAllowance: Math.round((effectiveCtc / 12) * 0.2),
            conveyanceAndLta: Math.round((effectiveCtc / 12) * 0.05),
          },
          deductions: {
            epfEmployee: Math.round((effectiveCtc / 12) * 0.06),
            professionalTax: 200,
            tdsIncomeTax: Math.round((effectiveCtc / 12) * 0.11),
            healthInsurance: 1000,
          },
        },
      ];

  const [sec80c, setSec80c] = useState(targetEmp.statutory?.taxDeclaration?.sec80c ?? 150000);
  const [sec80d, setSec80d] = useState(targetEmp.statutory?.taxDeclaration?.sec80d ?? 25000);
  const [hraExempt, setHraExempt] = useState(targetEmp.statutory?.taxDeclaration?.hraExempt ?? 180000);

  useEffect(() => {
    setSec80c(targetEmp.statutory?.taxDeclaration?.sec80c ?? 150000);
    setSec80d(targetEmp.statutory?.taxDeclaration?.sec80d ?? 25000);
    setHraExempt(targetEmp.statutory?.taxDeclaration?.hraExempt ?? 180000);
  }, [targetEmp.id, targetEmp.statutory?.taxDeclaration]);

  const oldSim = calcTaxOld(effectiveCtc, Number(sec80c), Number(sec80d), Number(hraExempt));
  const newSim = calcTaxNew(effectiveCtc);
  const recommendedRegime = newSim.totalTax <= oldSim.totalTax ? 'New' : 'Old';

  const handleRegimeSwitch = async (regime) => {
    if (!canEditTax) {
      notify('Only Management (Owner, HR, or Manager) can change tax settings', 'error');
      return;
    }
    try {
      await api(`/api/employees/${targetEmp.id}/tax`, {
        method: 'PATCH',
        body: JSON.stringify({
          taxRegime: regime,
          taxDeclaration: { sec80c: Number(sec80c), sec80d: Number(sec80d), hraExempt: Number(hraExempt) },
        }),
      });
      await refreshData();
      notify(`Tax regime set to ${regime} Regime for ${targetEmp.name}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveTaxDeclaration = async () => {
    if (!canEditTax) return;
    try {
      await api(`/api/employees/${targetEmp.id}/tax`, {
        method: 'PATCH',
        body: JSON.stringify({
          taxDeclaration: { sec80c: Number(sec80c), sec80d: Number(sec80d), hraExempt: Number(hraExempt) },
        }),
      });
      await refreshData();
      notify(`Saved tax declaration for ${targetEmp.name}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const sumObj = (obj) => Object.values(obj).reduce((a, b) => a + Number(b || 0), 0);

  const handleRunPayroll = async (e) => {
    e.preventDefault();
    setRunningPayroll(true);
    try {
      const res = await api('/api/payroll/run', {
        method: 'POST',
        body: JSON.stringify(runForm),
      });
      await refreshData();
      notify(`Generated ${res.count} payslips for ${res.month} (Absent LOP applied)`);
      setRunModal(false);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRunningPayroll(false);
    }
  };

  const latestSlip = displaySlips[0];
  const latestNet = latestSlip ? Math.max(0, sumObj(latestSlip.earnings) - sumObj(latestSlip.deductions)) : 0;
  const totalAbsentDays = attendanceLogs.filter((a) => a.status === 'Absent').length;
  const allStaffSlips = isAdminOrHr
    ? payslips.filter((p) => staffEmployees.some((e) => e.id === p.employeeId))
    : [];

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Compensation, Payroll Generator & Tax"
        title="Payroll Generation & Payslips"
        subtitle={
          canEditTax
            ? 'Generate monthly payroll batches with automatic LOP deductions, manage employee tax regimes, and print payslips'
            : 'View your monthly payslips and tax configuration (tax & salary are fixed by Management / HR)'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isAdminOrHr && (
              <Button size="sm" onClick={() => setRunModal(true)}>
                <Play className="w-3.5 h-3.5" /> Generate Monthly Payroll
              </Button>
            )}
            {isPrivileged && (
              <SelectField
                value={targetEmp.id}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                options={staffEmployees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` }))}
                className="min-w-[220px]"
              />
            )}
          </div>
        }
      />

      {/* Dedicated Payroll Generation Control Panel for Owner / HR */}
      {isAdminOrHr && (
        <Card className="p-6 border-l-4 border-l-emerald-500 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <ReceiptIndianRupee className="w-4 h-4 text-emerald-500" />
                Monthly Payroll Generator
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Generates itemized Basic/HRA/Allowances, EPF, Telangana PT, and TDS for all{' '}
                <strong>{staffEmployees.length} active employees</strong>, deducting{' '}
                <strong>4.55% per LOP day</strong> across <strong>{totalAbsentDays} unexcused absent day(s)</strong>{' '}
                (weekends &amp; late logins incur 0% deduction).
              </p>
            </div>
            <form onSubmit={handleRunPayroll} className="flex flex-wrap items-end gap-2.5">
              <InputField
                label="Payroll Month"
                value={runForm.month}
                onChange={(e) => setRunForm({ ...runForm, month: e.target.value })}
                className="w-40"
              />
              <InputField
                label="Credit Date"
                type="date"
                value={runForm.payDate}
                onChange={(e) => setRunForm({ ...runForm, payDate: e.target.value })}
                className="w-40"
              />
              <Button type="submit" disabled={runningPayroll}>
                <Play className="w-4 h-4" />
                {runningPayroll ? 'Generating...' : 'Generate Payroll'}
              </Button>
            </form>
          </div>

          {allStaffSlips.length > 0 && (
            <div className="overflow-x-auto border-t border-slate-200/70 pt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Generated Payroll Register ({allStaffSlips.length} payslips stored in Turso DB)
                </span>
              </div>
              <table className="w-full text-left text-xs">
                <thead className={`border-b ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#101115] border-[#25272e]'}`}>
                  <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
                    <th className="px-3 py-2">Employee</th>
                    <th className="px-3 py-2">Month</th>
                    <th className="px-3 py-2">Paid / LOP</th>
                    <th className="px-3 py-2">Gross</th>
                    <th className="px-3 py-2">Deductions</th>
                    <th className="px-3 py-2">Net Pay</th>
                    <th className="px-3 py-2 text-right">Payslip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                  {allStaffSlips.slice(0, 12).map((slip) => {
                    const emp = staffEmployees.find((e) => e.id === slip.employeeId);
                    const g = sumObj(slip.earnings);
                    const d = sumObj(slip.deductions);
                    return (
                      <tr key={slip.id} className="hover:bg-indigo-500/5">
                        <td className="px-3 py-2 font-semibold">{emp?.name || slip.employeeId}</td>
                        <td className="px-3 py-2">{slip.month}</td>
                        <td className="px-3 py-2">
                          {slip.paidDays}d{' '}
                          {slip.lopDays > 0 && (
                            <Badge tone="rose">
                              LOP {slip.lopDays}d ({(slip.lopDays * 4.55).toFixed(2)}%)
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2">{formatINR(g)}</td>
                        <td className="px-3 py-2 text-rose-500">-{formatINR(d)}</td>
                        <td className="px-3 py-2 font-bold text-emerald-600">{formatINR(g - d)}</td>
                        <td className="px-3 py-2 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSelectedEmpId(slip.employeeId);
                              setActiveSlip(slip);
                            }}
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Top Compensation Summary */}
      {canSeeSalaryAndPayslips ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5 border-t-4 border-t-indigo-500">
              <p className="text-xs text-zinc-500">Annual CTC Package</p>
              <p className="text-2xl font-bold mt-1">{formatINR(effectiveCtc)}</p>
              <p className="text-[11px] text-zinc-400 mt-1">Monthly Gross ~ {formatINR(effectiveCtc / 12)}</p>
            </Card>
            <Card className="p-5 border-t-4 border-t-violet-500">
              <p className="text-xs text-zinc-500">Selected Tax Regime</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-2xl font-bold">{targetEmp.statutory.taxRegime}</span>
                <Badge tone="terracotta">FY 2026-27</Badge>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">PAN: {targetEmp.statutory.pan}</p>
            </Card>
            <Card className="p-5 border-t-4 border-t-emerald-500">
              <p className="text-xs text-zinc-500">Projected Annual Tax</p>
              <p className="text-2xl font-bold mt-1">
                {formatINR(targetEmp.statutory.taxRegime === 'New' ? newSim.totalTax : oldSim.totalTax)}
              </p>
              <p className="text-[11px] text-emerald-500 mt-1">
                Recommended: {recommendedRegime} Regime
              </p>
            </Card>
            <Card className="p-5 border-t-4 border-t-cyan-500">
              <p className="text-xs text-zinc-500">Salary Disbursal Bank</p>
              <p className="text-lg font-bold mt-1">{targetEmp.statutory.bank.bankName}</p>
              <p className="text-[11px] text-zinc-400 mt-1">
                A/C {targetEmp.statutory.bank.accountMasked} • {targetEmp.statutory.bank.ifsc}
              </p>
            </Card>
          </div>

          {/* Salary Split & Tax Regime Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-6 p-6 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Latest Paycheck Allocation</h3>
                  <p className="text-xs text-slate-500">{latestSlip?.month || 'Current Cycle'} Net vs Statutory Deductions</p>
                </div>
                <Badge tone="emerald">{formatINR(latestNet)} Net</Badge>
              </div>
              {latestSlip && (
                <DonutChart
                  size={156}
                  centerLabel="Gross"
                  centerValue={formatINR(sumObj(latestSlip.earnings))}
                  formatValue={(v) => formatINR(v)}
                  data={[
                    { label: 'Net Take-Home', value: latestNet, color: '#10b981' },
                    { label: 'EPF Contribution', value: latestSlip.deductions.epfEmployee, color: '#6366f1' },
                    { label: 'TDS Income Tax', value: latestSlip.deductions.tdsIncomeTax, color: '#f59e0b' },
                    {
                      label: 'PT & Health Ins.',
                      value: (latestSlip.deductions.professionalTax || 0) + (latestSlip.deductions.healthInsurance || 0),
                      color: '#ec4899',
                    },
                  ]}
                />
              )}
            </Card>

            <Card className="lg:col-span-6 p-6 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Old vs New Tax Regime (Annual)</h3>
                  <p className="text-xs text-slate-500">Annual liability comparison with 4% cess</p>
                </div>
                <Badge tone="sky">Optimal: {recommendedRegime}</Badge>
              </div>
              <BarChart
                height={155}
                formatValue={(v) => formatINR(v)}
                data={[
                  {
                    label: 'New Regime',
                    value: newSim.totalTax,
                    gradient: 'linear-gradient(135deg, #06b6d4, #6366f1)',
                  },
                  {
                    label: 'Old Regime',
                    value: oldSim.totalTax,
                    gradient: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                  },
                  {
                    label: 'Tax Saved',
                    value: Math.abs(newSim.totalTax - oldSim.totalTax),
                    gradient: 'linear-gradient(135deg, #10b981, #14b8a6)',
                  },
                ]}
              />
            </Card>
          </div>

          {/* Payslips History */}
          <Card className="overflow-x-auto">
            <div className="px-6 py-4 border-b border-zinc-800/40 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ReceiptIndianRupee className="w-4 h-4 text-indigo-500" />
                <h2 className="text-base font-semibold">Monthly Payslips — {targetEmp.name}</h2>
              </div>
              <Badge tone="neutral">{displaySlips.length} statements</Badge>
            </div>
            <table className="w-full text-left text-xs">
              <thead className={`border-b ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
                <tr className="text-zinc-500 uppercase tracking-wider text-[10px]">
                  <th className="px-5 py-3">Pay Period</th>
                  <th className="px-5 py-3">Paid Days</th>
                  <th className="px-5 py-3">Gross Earnings</th>
                  <th className="px-5 py-3">Total Deductions</th>
                  <th className="px-5 py-3">Net Take-Home</th>
                  <th className="px-5 py-3">NEFT Reference</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/40">
                {displaySlips.map((slip) => {
                  const gross = sumObj(slip.earnings);
                  const ded = sumObj(slip.deductions);
                  const net = gross - ded;
                  return (
                    <tr key={slip.id} className="hover:bg-[#ea580c]/5">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold">{slip.month}</p>
                        <p className="text-[11px] text-zinc-500">Credited {slip.payDate}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        {slip.paidDays} days (LOP {slip.lopDays}
                        {slip.lopDays > 0 ? ` • ${(slip.lopDays * 4.55).toFixed(2)}%` : ''})
                      </td>
                      <td className="px-5 py-3.5 font-medium">{formatINR(gross)}</td>
                      <td className="px-5 py-3.5 text-rose-500">-{formatINR(ded)}</td>
                      <td className="px-5 py-3.5 font-bold text-emerald-500">{formatINR(net)}</td>
                      <td className="px-5 py-3.5 font-mono text-[11px] text-zinc-400">{slip.bankRef}</td>
                      <td className="px-5 py-3.5 text-right">
                        <Button size="sm" variant="secondary" onClick={() => setActiveSlip(slip)}>
                          View Payslip
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </>
      ) : (
        <Card className="p-5 flex items-center gap-3 text-xs text-zinc-500">
          <Lock className="w-4 h-4 text-[#ea580c] shrink-0" />
          <span>
            Salary & payslips for <strong>{targetEmp.name}</strong> are restricted to Owner and HR. As Manager, you can configure their Tax Regime & Tax Declarations below.
          </span>
        </Card>
      )}

      {/* Tax Regime Comparison & Declaration */}
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#fb923c]" />
              <h2 className="text-base font-semibold">FY 2026-27 Income Tax Declaration — {targetEmp.name}</h2>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              {canEditTax
                ? 'Set employee tax regime and Section 80C/80D/HRA declarations (saved to Turso DB)'
                : 'Read-only view: Tax regime and declarations are fixed by Owner / HR / Manager'}
            </p>
          </div>
          {canEditTax ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={targetEmp.statutory?.taxRegime === 'New' ? 'primary' : 'secondary'}
                onClick={() => handleRegimeSwitch('New')}
              >
                Choose New Regime
              </Button>
              <Button
                size="sm"
                variant={targetEmp.statutory?.taxRegime === 'Old' ? 'primary' : 'secondary'}
                onClick={() => handleRegimeSwitch('Old')}
              >
                Choose Old Regime
              </Button>
              <Button size="sm" variant="success" onClick={handleSaveTaxDeclaration}>
                <Save className="w-3.5 h-3.5" /> Save Declarations
              </Button>
            </div>
          ) : (
            <Badge tone="neutral">
              <Lock className="w-3 h-3" /> Active: {targetEmp.statutory?.taxRegime || 'New'} Regime (Locked)
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <InputField
              label="Section 80C (EPF, ELSS, PPF — max ₹1.5L)"
              type="number"
              disabled={!canEditTax}
              value={sec80c}
              onChange={(e) => setSec80c(e.target.value)}
            />
            <InputField
              label="Section 80D (Medical Insurance)"
              type="number"
              disabled={!canEditTax}
              value={sec80d}
              onChange={(e) => setSec80d(e.target.value)}
            />
            <InputField
              label="HRA Exemption Claimed (Annual)"
              type="number"
              disabled={!canEditTax}
              value={hraExempt}
              onChange={(e) => setHraExempt(e.target.value)}
            />
          </div>

          <div
            className={`p-5 rounded-xl border ${
              targetEmp.statutory?.taxRegime === 'New'
                ? 'border-indigo-500 bg-indigo-500/5'
                : isLight
                ? 'border-zinc-200 bg-zinc-50'
                : 'border-[#25272e] bg-[#101115]'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-sm">New Tax Regime (Default)</h3>
              {recommendedRegime === 'New' && <Badge tone="emerald">Best Savings</Badge>}
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-zinc-400">Standard Deduction</span><span>₹75,000</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Taxable Income</span><span>{formatINR(newSim.taxable)}</span></div>
              <div className="flex justify-between pt-2 border-t border-zinc-800/40 font-bold text-sm">
                <span>Annual Tax + Cess (4%)</span>
                <span className="text-indigo-500">{formatINR(newSim.totalTax)}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Est. Monthly TDS</span>
                <span>{formatINR(newSim.totalTax / 12)}/mo</span>
              </div>
            </div>
          </div>

          <div
            className={`p-5 rounded-xl border ${
              targetEmp.statutory?.taxRegime === 'Old'
                ? 'border-violet-500 bg-violet-500/5'
                : isLight
                ? 'border-zinc-200 bg-zinc-50'
                : 'border-[#25272e] bg-[#101115]'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-sm">Old Tax Regime (With Exemptions)</h3>
              {recommendedRegime === 'Old' && <Badge tone="emerald">Best Savings</Badge>}
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-zinc-400">Standard + 80C + 80D + HRA</span><span>{formatINR(50000 + Math.min(150000, Number(sec80c)) + Math.min(75000, Number(sec80d)) + Number(hraExempt))}</span></div>
              <div className="flex justify-between"><span className="text-zinc-400">Taxable Income</span><span>{formatINR(oldSim.taxable)}</span></div>
              <div className="flex justify-between pt-2 border-t border-zinc-800/40 font-bold text-sm">
                <span>Annual Tax + Cess (4%)</span>
                <span className="text-violet-500">{formatINR(oldSim.totalTax)}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Est. Monthly TDS</span>
                <span>{formatINR(oldSim.totalTax / 12)}/mo</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Itemized Payslip Modal */}
      <Modal
        open={Boolean(activeSlip)}
        onClose={() => setActiveSlip(null)}
        title={`Salary Payslip — ${activeSlip?.month || ''}`}
        subtitle={`${COMPANY_INFO.name} • ${COMPANY_INFO.address}`}
        maxWidth="max-w-3xl"
      >
        {activeSlip && (
          <div className="space-y-5">
            <div className={`p-4 rounded-xl border grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0e0f12] border-[#25272e]'}`}>
              <div><span className="text-zinc-500">Employee:</span> <strong>{targetEmp.name} ({targetEmp.id})</strong></div>
              <div><span className="text-zinc-500">Designation:</span> <strong>{targetEmp.role}</strong></div>
              <div><span className="text-zinc-500">PAN:</span> <strong className="font-mono">{targetEmp.statutory.pan}</strong></div>
              <div><span className="text-zinc-500">UAN:</span> <strong className="font-mono">{targetEmp.statutory.uan}</strong></div>
              <div><span className="text-zinc-500">Bank:</span> <strong>{targetEmp.statutory.bank.bankName} ({targetEmp.statutory.bank.accountMasked})</strong></div>
              <div>
                <span className="text-zinc-500">Paid Days:</span>{' '}
                <strong>
                  {activeSlip.paidDays} / LOP {activeSlip.lopDays}
                  {activeSlip.lopDays > 0 ? ` (${(activeSlip.lopDays * 4.55).toFixed(2)}% @ 4.55%/day)` : ''}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className={`p-4 rounded-xl border ${isLight ? 'border-zinc-200' : 'border-[#25272e]'}`}>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-3">Earnings</h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between"><span>Basic Salary</span><span>{formatINR(activeSlip.earnings.basic)}</span></div>
                  <div className="flex justify-between"><span>House Rent Allowance (HRA)</span><span>{formatINR(activeSlip.earnings.hra)}</span></div>
                  <div className="flex justify-between"><span>Special Allowance</span><span>{formatINR(activeSlip.earnings.specialAllowance)}</span></div>
                  <div className="flex justify-between"><span>Conveyance & LTA</span><span>{formatINR(activeSlip.earnings.conveyanceAndLta)}</span></div>
                  <div className="flex justify-between pt-2 border-t border-zinc-800/40 font-bold">
                    <span>Gross Earnings</span>
                    <span>{formatINR(sumObj(activeSlip.earnings))}</span>
                  </div>
                </div>
              </div>

              <div className={`p-4 rounded-xl border ${isLight ? 'border-zinc-200' : 'border-[#25272e]'}`}>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-400 mb-3">Deductions</h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between"><span>EPF (Employee Contribution)</span><span>{formatINR(activeSlip.deductions.epfEmployee)}</span></div>
                  <div className="flex justify-between"><span>Telangana Professional Tax</span><span>{formatINR(activeSlip.deductions.professionalTax)}</span></div>
                  <div className="flex justify-between"><span>Income Tax (TDS)</span><span>{formatINR(activeSlip.deductions.tdsIncomeTax)}</span></div>
                  <div className="flex justify-between"><span>Group Health Insurance</span><span>{formatINR(activeSlip.deductions.healthInsurance)}</span></div>
                  <div className="flex justify-between pt-2 border-t border-zinc-800/40 font-bold">
                    <span>Total Deductions</span>
                    <span>{formatINR(sumObj(activeSlip.deductions))}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-emerald-400 font-semibold uppercase">Net Pay Credited</p>
                <p className="text-xs text-zinc-400">Ref: {activeSlip.bankRef} • Paid on {activeSlip.payDate}</p>
              </div>
              <p className="text-2xl font-bold text-emerald-400">
                {formatINR(sumObj(activeSlip.earnings) - sumObj(activeSlip.deductions))}
              </p>
            </div>

            <div className="no-print flex justify-end gap-2">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="w-4 h-4" /> Print / Save PDF
              </Button>
              <Button
                onClick={() => {
                  notify(`Exported ${activeSlip.id} statement`);
                  logAudit(`Exported Payslip ${activeSlip.id}`, targetEmp.id, 'Sensitive');
                }}
              >
                <Download className="w-4 h-4" /> Form 16 Summary
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Run Monthly Payroll Modal (Owner / HR) */}
      <Modal
        open={runModal}
        onClose={() => setRunModal(false)}
        title="Run Monthly Payroll Batch"
        subtitle="Calculates Basic/HRA/Allowances, EPF, TDS and deducts 4.55% per LOP day for unexcused absences (0% deduction for weekends & late logins)"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRunPayroll} className="space-y-4">
          <InputField
            label="Payroll Month Label"
            required
            value={runForm.month}
            onChange={(e) => setRunForm({ ...runForm, month: e.target.value })}
            placeholder="December 2026"
          />
          <InputField
            label="Salary Credit Date"
            type="date"
            required
            value={runForm.payDate}
            onChange={(e) => setRunForm({ ...runForm, payDate: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRunModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={runningPayroll}>
              <Play className="w-4 h-4" />
              {runningPayroll ? 'Processing...' : 'Generate Payslips'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
