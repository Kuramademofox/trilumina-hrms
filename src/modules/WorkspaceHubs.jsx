import React from 'react';
import { CalendarClock, Activity, ReceiptIndianRupee, Landmark, FolderLock, Target, LifeBuoy, ShieldCheck } from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { SegmentedTabs } from '../components/UI';
import AttendanceLeaveModule from './AttendanceLeaveModule';
import TrackingModule from './TrackingModule';
import PayrollTaxModule from './PayrollTaxModule';
import StatutoryBankModule from './StatutoryBankModule';
import DocumentVaultModule from './DocumentVaultModule';
import PerformanceModule from './PerformanceModule';
import TicketingModule from './TicketingModule';
import RbacSecurityModule from './RbacSecurityModule';

export function TimeTrackingHub() {
  const { subTabs, setSubTabs, isPrivileged } = useHrms();
  const tab = subTabs.time || 'attendance';
  const setTab = (next) => setSubTabs((prev) => ({ ...prev, time: next }));

  return (
    <div>
      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'attendance', label: 'Attendance & Leave', icon: CalendarClock },
          {
            id: 'tracking',
            label: isPrivileged ? 'Timesheets, Onboarding & Assets' : 'Daily Work Tracking',
            icon: Activity,
          },
        ]}
      />
      {tab === 'attendance' ? <AttendanceLeaveModule /> : <TrackingModule />}
    </div>
  );
}

export function PayrollVaultHub({ globalSearch }) {
  const { subTabs, setSubTabs } = useHrms();
  const tab = subTabs.payroll || 'payslips';
  const setTab = (next) => setSubTabs((prev) => ({ ...prev, payroll: next }));

  return (
    <div>
      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'payslips', label: 'Payslips & Tax', icon: ReceiptIndianRupee },
          { id: 'statutory', label: 'Statutory & Bank', icon: Landmark },
          { id: 'vault', label: 'Document Vault', icon: FolderLock },
        ]}
      />
      {tab === 'payslips' && <PayrollTaxModule />}
      {tab === 'statutory' && <StatutoryBankModule />}
      {tab === 'vault' && <DocumentVaultModule globalSearch={globalSearch} />}
    </div>
  );
}

export function GoalsSupportHub({ globalSearch }) {
  const { subTabs, setSubTabs } = useHrms();
  const tab = subTabs.growth || 'okrs';
  const setTab = (next) => setSubTabs((prev) => ({ ...prev, growth: next }));

  return (
    <div>
      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'okrs', label: 'Performance & OKRs', icon: Target },
          { id: 'tickets', label: 'HR Helpdesk Tickets', icon: LifeBuoy },
        ]}
      />
      {tab === 'okrs' ? <PerformanceModule /> : <TicketingModule globalSearch={globalSearch} />}
    </div>
  );
}

export function SecurityRbacHub() {
  return (
    <div>
      <RbacSecurityModule />
    </div>
  );
}
