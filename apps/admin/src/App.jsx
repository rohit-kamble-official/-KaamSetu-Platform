import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { apiClient } from './services/api.client';

// Pages
import OverviewPage    from './pages/dashboard/OverviewPage';
import WorkersPage     from './pages/workers/WorkersPage';
import EmployersPage   from './pages/employers/EmployersPage';
import JobsPage        from './pages/jobs/JobsPage';
import PaymentsPage    from './pages/payments/PaymentsPage';
import FraudPage       from './pages/fraud/FraudPage';
import SOSPage         from './pages/sos/SOSPage';
import KYCPage         from './pages/kyc/KYCPage';
import DisputesPage    from './pages/disputes/DisputesPage';
import AuditPage       from './pages/audit/AuditPage';
import SettingsPage    from './pages/settings/SettingsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 20000, refetchInterval: 30000 } } });

const NAV = [
  { path: '/',           icon: '📊', label: 'Overview'   },
  { path: '/workers',    icon: '👷', label: 'Workers'    },
  { path: '/employers',  icon: '🏢', label: 'Employers'  },
  { path: '/jobs',       icon: '💼', label: 'Jobs'       },
  { path: '/payments',   icon: '💰', label: 'Payments'   },
  { path: '/fraud',      icon: '🚨', label: 'Fraud'      },
  { path: '/sos',        icon: '🆘', label: 'SOS'        },
  { path: '/kyc',        icon: '🪪', label: 'KYC'        },
  { path: '/disputes',   icon: '⚖️', label: 'Disputes'   },
  { path: '/audit',      icon: '📋', label: 'Audit Logs' },
  { path: '/settings',   icon: '⚙️', label: 'Settings'   },
];

function Sidebar({ collapsed, setCollapsed }) {
  const loc = useLocation();
  return (
    <aside className={`${collapsed ? 'w-16' : 'w-60'} bg-gray-900 min-h-screen flex flex-col transition-all duration-200 flex-shrink-0`}>
      <div className="p-4 flex items-center justify-between border-b border-gray-800">
        {!collapsed && <h1 className="text-orange-500 font-black text-lg">KaamSetu</h1>}
        <button onClick={() => setCollapsed(c => !c)} className="text-gray-400 hover:text-white p-1">{collapsed ? '→' : '←'}</button>
      </div>
      <nav className="flex-1 py-3">
        {NAV.map(n => {
          const active = n.path === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.path);
          return (
            <Link key={n.path} to={n.path} className={`flex items-center gap-3 px-4 py-3 text-sm transition-colors ${active ? 'bg-orange-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}>
              <span className="text-xl flex-shrink-0">{n.icon}</span>
              {!collapsed && <span className="font-medium">{n.label}</span>}
            </Link>
          );
        })}
      </nav>
      {!collapsed && (
        <div className="p-4 border-t border-gray-800">
          <p className="text-gray-500 text-xs">KaamSetu Admin v2.0</p>
        </div>
      )}
    </aside>
  );
}

function Layout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <main className="flex-1 overflow-auto">
        <div className="p-6">{children}</div>
      </main>
    </div>
  );
}

export default function AdminApp() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/"          element={<OverviewPage />} />
            <Route path="/workers"   element={<WorkersPage />} />
            <Route path="/employers" element={<EmployersPage />} />
            <Route path="/jobs"      element={<JobsPage />} />
            <Route path="/payments"  element={<PaymentsPage />} />
            <Route path="/fraud"     element={<FraudPage />} />
            <Route path="/sos"       element={<SOSPage />} />
            <Route path="/kyc"       element={<KYCPage />} />
            <Route path="/disputes"  element={<DisputesPage />} />
            <Route path="/audit"     element={<AuditPage />} />
            <Route path="/settings"  element={<SettingsPage />} />
            <Route path="*"          element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
