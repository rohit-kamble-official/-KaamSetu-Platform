import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../services/api.client';
import { useAuthStore } from '../../store/auth.store';
import { formatCurrency, timeAgo } from '@kaamsetu/shared-utils';

export default function EmployerDashboard() {
  const { user } = useAuthStore();

  const { data: meData } = useQuery({
    queryKey:['me'],
    queryFn: async () => { const r = await apiClient.get('/users/me'); return r.data.data; },
  });

  const { data: jobsData, isLoading } = useQuery({
    queryKey:['my-postings'],
    queryFn: async () => { const r = await apiClient.get('/jobs/my-postings'); return r.data.data; },
  });

  const ep = meData?.employer_profile;
  const activeJobs  = jobsData?.filter(j => j.status==='active') || [];
  const totalHired  = jobsData?.reduce((s,j) => s + (parseInt(j.hired_count)||0), 0) || 0;
  const totalApps   = jobsData?.reduce((s,j) => s + (parseInt(j.applicant_count)||0), 0) || 0;

  const statusColor = s => ({ active:'text-green-700 bg-green-100', paused:'text-amber-700 bg-amber-100', filled:'text-blue-700 bg-blue-100', completed:'text-gray-600 bg-gray-100', cancelled:'text-red-700 bg-red-100', disputed:'text-orange-700 bg-orange-100' }[s] || 'text-gray-600 bg-gray-100');

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-br from-indigo-700 to-indigo-800 text-white px-4 pt-12 pb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-indigo-200 text-sm">Welcome back</p>
            <h1 className="text-xl font-bold">{ep?.company_name || meData?.name}</h1>
            {ep?.is_verified && <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">✓ Verified</span>}
          </div>
          <Link to="/chat" className="bg-white/20 rounded-2xl p-3">💬</Link>
        </div>
        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[['💼', activeJobs.length, 'Active Jobs'], ['👥', totalHired, 'Hired'], ['📋', totalApps, 'Applications']].map(([i,n,l]) => (
            <div key={l} className="bg-white/15 rounded-2xl p-3 text-center">
              <p className="text-xl">{i}</p><p className="text-2xl font-bold">{n}</p><p className="text-xs text-indigo-200">{l}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="px-4 mt-4 grid grid-cols-2 gap-3">
        <Link to="/employer/post-job" className="bg-orange-500 text-white rounded-2xl p-4 flex items-center gap-3 shadow-md">
          <span className="text-3xl">➕</span>
          <div><p className="font-bold">Post a Job</p><p className="text-orange-100 text-xs">Find workers fast</p></div>
        </Link>
        <Link to="/employer/payroll" className="bg-white rounded-2xl p-4 flex items-center gap-3 shadow-sm border border-gray-100">
          <span className="text-3xl">💰</span>
          <div><p className="font-bold text-gray-900">Payments</p><p className="text-gray-500 text-xs">Manage escrow</p></div>
        </Link>
      </div>

      {/* My Jobs */}
      <div className="px-4 mt-5 pb-24">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-gray-900">My Job Postings</h2>
          <Link to="/employer/post-job" className="text-orange-600 text-sm font-semibold">+ New</Link>
        </div>
        {isLoading && Array.from({length:3}).map((_,i) => <div key={i} className="bg-white rounded-2xl h-28 animate-pulse mb-3" />)}
        {jobsData?.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <p className="text-5xl mb-3">💼</p>
            <p className="font-semibold">No jobs posted yet</p>
            <Link to="/employer/post-job" className="mt-3 inline-block bg-orange-500 text-white px-6 py-2 rounded-xl text-sm font-bold">Post First Job</Link>
          </div>
        )}
        <div className="space-y-3">
          {jobsData?.map(job => (
            <div key={job.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900">{job.title}</h3>
                  <p className="text-xs text-gray-500">{job.location_city} · {formatCurrency(job.daily_wage)}/day · {job.duration_days}d</p>
                </div>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${statusColor(job.status)}`}>{job.status}</span>
              </div>
              <div className="flex items-center gap-4 text-xs text-gray-600 mb-3">
                <span>👥 {job.workers_filled}/{job.workers_needed} filled</span>
                <span>📋 {job.applicant_count} applied</span>
                <span>✅ {job.hired_count} hired</span>
              </div>
              {/* Fill bar */}
              <div className="w-full bg-gray-100 rounded-full h-1.5 mb-3">
                <div className="bg-green-500 h-1.5 rounded-full" style={{ width: `${(job.workers_filled/job.workers_needed)*100}%` }} />
              </div>
              <div className="flex gap-2">
                <Link to={`/employer/jobs/${job.id}/applicants`} className="flex-1 text-center bg-indigo-50 text-indigo-700 font-semibold py-2 rounded-xl text-sm">View Applicants</Link>
                {job.status === 'active' && <Link to={`/employer/tracker/${job.id}`} className="flex-1 text-center bg-gray-50 text-gray-700 font-semibold py-2 rounded-xl text-sm">Track</Link>}
                {job.workers_filled >= job.workers_needed && <Link to="/employer/payroll" className="flex-1 text-center bg-green-50 text-green-700 font-semibold py-2 rounded-xl text-sm">Pay</Link>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex">
        {[['🏠','Dashboard','/employer/dashboard'],['➕','Post Job','/employer/post-job'],['💰','Payroll','/employer/payroll'],['💬','Chat','/chat']].map(([i,l,t]) => (
          <Link key={l} to={t} className="flex-1 py-3 flex flex-col items-center gap-0.5">
            <span className="text-xl">{i}</span><span className="text-xs text-gray-600">{l}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
