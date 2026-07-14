import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/auth.store';
import { SocketProvider } from './providers/SocketProvider';
import { ToastProvider } from './providers/ToastProvider';

// Auth
import LoginPage       from './pages/auth/LoginPage';
import OnboardingPage  from './pages/auth/OnboardingPage';

// Worker
import WorkerHome      from './pages/worker/HomePage';
import WorkerJobs      from './pages/worker/JobsPage';
import WorkerProfile   from './pages/worker/ProfilePage';
import WorkerWallet    from './pages/worker/WalletPage';
import WorkerKYC       from './pages/worker/KYCPage';
import WorkerTraining  from './pages/worker/TrainingPage';
import WorkerReferral  from './pages/worker/ReferralPage';

// Employer
import EmployerDash    from './pages/employer/DashboardPage';
import PostJob         from './pages/employer/PostJobPage';
import Applicants      from './pages/employer/ApplicantsPage';
import Payroll         from './pages/employer/PayrollPage';
import Tracker         from './pages/employer/TrackerPage';

// Shared
import JobDetailPage   from './pages/shared/JobDetailPage';
import ChatPage        from './pages/chat/ChatPage';
import ChatRoom        from './pages/chat/ChatRoomPage';
import SOSPage         from './pages/shared/SOSPage';
import DisputePage     from './pages/shared/DisputePage';
import NotFoundPage    from './pages/NotFoundPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry:2, staleTime: 30000 } } });

function Protected({ children, role }) {
  const { user, accessToken } = useAuthStore();
  if (!accessToken || !user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function PublicOnly({ children }) {
  const { accessToken } = useAuthStore();
  return accessToken ? <Navigate to="/" replace /> : children;
}

function RoleRoot() {
  const { user } = useAuthStore();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'worker')   return <Navigate to="/worker/home" replace />;
  if (user.role === 'employer') return <Navigate to="/employer/dashboard" replace />;
  if (['admin','super_admin'].includes(user.role)) return <Navigate to="http://localhost:5174" replace />;
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <BrowserRouter>
          <SocketProvider>
            <Routes>
              <Route path="/" element={<RoleRoot />} />
              <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
              <Route path="/onboarding" element={<Protected><OnboardingPage /></Protected>} />

              {/* Worker */}
              <Route path="/worker/home"     element={<Protected role="worker"><WorkerHome /></Protected>} />
              <Route path="/worker/jobs"     element={<Protected role="worker"><WorkerJobs /></Protected>} />
              <Route path="/worker/profile"  element={<Protected role="worker"><WorkerProfile /></Protected>} />
              <Route path="/worker/wallet"   element={<Protected role="worker"><WorkerWallet /></Protected>} />
              <Route path="/worker/kyc"      element={<Protected role="worker"><WorkerKYC /></Protected>} />
              <Route path="/worker/training" element={<Protected role="worker"><WorkerTraining /></Protected>} />
              <Route path="/worker/referral" element={<Protected role="worker"><WorkerReferral /></Protected>} />

              {/* Employer */}
              <Route path="/employer/dashboard"        element={<Protected role="employer"><EmployerDash /></Protected>} />
              <Route path="/employer/post-job"         element={<Protected role="employer"><PostJob /></Protected>} />
              <Route path="/employer/jobs/:id/applicants" element={<Protected role="employer"><Applicants /></Protected>} />
              <Route path="/employer/payroll"          element={<Protected role="employer"><Payroll /></Protected>} />
              <Route path="/employer/tracker/:jobId"   element={<Protected role="employer"><Tracker /></Protected>} />

              {/* Shared */}
              <Route path="/jobs/:id"    element={<Protected><JobDetailPage /></Protected>} />
              <Route path="/chat"        element={<Protected><ChatPage /></Protected>} />
              <Route path="/chat/:roomId" element={<Protected><ChatRoom /></Protected>} />
              <Route path="/sos"         element={<Protected><SOSPage /></Protected>} />
              <Route path="/dispute/:jobId" element={<Protected><DisputePage /></Protected>} />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </SocketProvider>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
