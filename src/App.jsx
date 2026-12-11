import React, { useState } from 'react';
import { HrmsProvider, useHrms } from './context/HrmsContext';
import Layout from './components/Layout';
import LoginPage from './components/LoginPage';
import OverviewModule from './modules/OverviewModule';
import PeopleHubModule from './modules/PeopleHubModule';
import HolidaysModule from './modules/HolidaysModule';
import AttendanceLeaveModule from './modules/AttendanceLeaveModule';
import AttendanceDashboardModule from './modules/AttendanceDashboardModule';
import OwnerAttendanceSheet from './modules/OwnerAttendanceSheet';
import TrackingModule from './modules/TrackingModule';
import PayrollTaxModule from './modules/PayrollTaxModule';
import PerformanceModule from './modules/PerformanceModule';
import TicketingModule from './modules/TicketingModule';
import TodoListModule from './modules/TodoListModule';
import LeadsDbModule from './modules/LeadsDbModule';
import TaskSheetModule from './modules/TaskSheetModule';
import ItAdminModule from './modules/ItAdminModule';
import {
  PayrollVaultHub,
  SecurityRbacHub,
} from './modules/WorkspaceHubs';
import { Card, Button } from './components/UI';
import { Lock } from 'lucide-react';

const SPACE_PERM_MAP = {
  overview: 'dashboard',
  people: 'directory',
  todos: 'dashboard',
  leads: 'dashboard',
  tasksheet: 'dashboard',
  attdashboard: 'attendance',
  ownersheet: 'attendance',
  itadmin: 'tracking',
  holidays: 'attendance',
  attendance: 'attendance',
  tracking: 'tracking',
  screentime: 'tracking',
  payroll: 'payroll',
  vault: 'vault',
  performance: 'performance',
  tickets: 'tickets',
  security: 'rbac',
};

function PortalRouter() {
  const { authLoading, authenticated, activeSpace, setActiveSpace, can, activeRole, isOwner } = useHrms();
  const [globalSearch, setGlobalSearch] = useState('');

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-600">
        Connecting to Trilumina PeopleOS Database...
      </div>
    );
  }

  if (!authenticated) {
    return <LoginPage />;
  }

  const permMod = SPACE_PERM_MAP[activeSpace] || 'dashboard';
  if (!can(permMod, 'view') || (activeSpace === 'ownersheet' && !isOwner)) {
    return (
      <Layout globalSearch={globalSearch} setGlobalSearch={setGlobalSearch}>
        <Card className="p-12 text-center max-w-lg mx-auto mt-10 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-serif font-medium">Access Restricted by RBAC Policy</h2>
          <p className="text-xs text-slate-500">
            Your account role (<strong>{activeRole}</strong>) does not have permission to open this workspace.
          </p>
          <Button onClick={() => setActiveSpace('overview')}>Return to Overview</Button>
        </Card>
      </Layout>
    );
  }

  const renderSpace = () => {
    switch (activeSpace) {
      case 'overview':
        return <OverviewModule />;
      case 'people':
        return <PeopleHubModule globalSearch={globalSearch} />;
      case 'todos':
        return <TodoListModule />;
      case 'leads':
        return <LeadsDbModule />;
      case 'tasksheet':
        return <TaskSheetModule />;
      case 'attdashboard':
        return <AttendanceDashboardModule />;
      case 'ownersheet':
        return <OwnerAttendanceSheet />;
      case 'itadmin':
        return <ItAdminModule />;
      case 'holidays':
        return <HolidaysModule />;
      case 'attendance':
        return <AttendanceLeaveModule />;
      case 'tracking':
        return <TrackingModule initialTab="timesheets" />;
      case 'screentime':
        return <TrackingModule initialTab="wfh" />;
      case 'payroll':
        return <PayrollTaxModule />;
      case 'vault':
        return <PayrollVaultHub globalSearch={globalSearch} />;
      case 'performance':
        return <PerformanceModule />;
      case 'tickets':
        return <TicketingModule globalSearch={globalSearch} />;
      case 'security':
        return <SecurityRbacHub />;
      default:
        return <OverviewModule />;
    }
  };

  return (
    <Layout globalSearch={globalSearch} setGlobalSearch={setGlobalSearch}>
      {renderSpace()}
    </Layout>
  );
}

export default function App() {
  return (
    <HrmsProvider>
      <PortalRouter />
    </HrmsProvider>
  );
}
