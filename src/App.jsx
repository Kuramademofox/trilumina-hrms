import React, { useState } from 'react';
import { HrmsProvider, useHrms } from './context/HrmsContext';
import Layout from './components/Layout';
import LoginPage from './components/LoginPage';
import OverviewModule from './modules/OverviewModule';
import PeopleHubModule from './modules/PeopleHubModule';
import {
  TimeTrackingHub,
  PayrollVaultHub,
  GoalsSupportHub,
  SecurityRbacHub,
} from './modules/WorkspaceHubs';
import { Card, Button } from './components/UI';
import { Lock } from 'lucide-react';

const SPACE_PERM_MAP = {
  overview: 'dashboard',
  people: 'directory',
  time: 'attendance',
  payroll: 'payroll',
  growth: 'performance',
  security: 'rbac',
};

function PortalRouter() {
  const { authLoading, authenticated, activeSpace, setActiveSpace, can, activeRole } = useHrms();
  const [globalSearch, setGlobalSearch] = useState('');

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-zinc-500">
        Connecting to Trilumina PeopleOS Database...
      </div>
    );
  }

  if (!authenticated) {
    return <LoginPage />;
  }

  const permMod = SPACE_PERM_MAP[activeSpace] || 'dashboard';
  if (!can(permMod, 'view')) {
    return (
      <Layout globalSearch={globalSearch} setGlobalSearch={setGlobalSearch}>
        <Card className="p-12 text-center max-w-lg mx-auto mt-10 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-serif font-medium">Access Restricted by RBAC Policy</h2>
          <p className="text-xs text-zinc-500">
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
      case 'time':
        return <TimeTrackingHub />;
      case 'payroll':
        return <PayrollVaultHub globalSearch={globalSearch} />;
      case 'growth':
        return <GoalsSupportHub globalSearch={globalSearch} />;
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
