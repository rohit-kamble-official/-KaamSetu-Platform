import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../services/api.client';

export default function WorkersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [kyc, setKyc] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-workers', search, kyc, page],
    queryFn: async () => {
      const r = await apiClient.get('/admin/workers', { params: { search, kyc, page, limit: 20 } });
      return r.data;
    },
  });

  const banMut = useMutation({
    mutationFn: async (id) => { await apiClient.patch(`/admin/users/${id}/ban`, { reason: 'Admin action' }); },
    onSuccess: () => qc.invalidateQueries(['admin-workers']),
  });
  const unbanMut = useMutation({
    mutationFn: async (id) => { await apiClient.patch(`/admin/users/${id}/unban`); },
    onSuccess: () => qc.invalidateQueries(['admin-workers']),
  });

  const kycBadge = s => ({ none:'bg-gray-100 text-gray-600', aadhaar_pending:'bg-yellow-100 text-yellow-700', face_pending:'bg-blue-100 text-blue-700', bank_pending:'bg-purple-100 text-purple-700', complete:'bg-green-100 text-green-700' }[s] || 'bg-gray-100 text-gray-600');

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-black text-gray-900">Workers</h1>
        <span className="text-gray-500 text-sm">{data?.meta?.total || 0} total</span>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5 flex-wrap">
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search name / phone..." className="border border-gray-200 rounded-xl px-4 py-2 text-sm w-64 focus:outline-none focus:border-orange-500" />
        <select value={kyc} onChange={e => { setKyc(e.target.value); setPage(1); }} className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-500">
          <option value="">All KYC Status</option>
          {['none','aadhaar_pending','face_pending','bank_pending','complete'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Name','Phone','Trade','City','KaamScore','KYC','Status','Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 font-semibold text-gray-700">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && Array.from({length:5}).map((_,i) => (
              <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
            ))}
            {data?.data?.map(w => (
              <tr key={w.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{w.name}</td>
                <td className="px-4 py-3 text-gray-600">{w.phone}</td>
                <td className="px-4 py-3 text-gray-600">{w.trade_category || '—'}</td>
                <td className="px-4 py-3 text-gray-600">{w.location_city || '—'}</td>
                <td className="px-4 py-3">
                  <span className={`font-bold ${w.kaam_score >= 700 ? 'text-green-700' : w.kaam_score >= 500 ? 'text-amber-600' : 'text-red-600'}`}>{w.kaam_score}</span>
                </td>
                <td className="px-4 py-3"><span className={`text-xs font-semibold px-2 py-1 rounded-full ${kycBadge(w.kyc_status)}`}>{w.kyc_status}</span></td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full ${w.is_active !== false ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {w.is_active !== false ? 'Active' : 'Banned'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {w.is_active !== false
                    ? <button onClick={() => banMut.mutate(w.id)} className="text-red-600 text-xs font-semibold hover:underline">Ban</button>
                    : <button onClick={() => unbanMut.mutate(w.id)} className="text-green-600 text-xs font-semibold hover:underline">Unban</button>
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
          <span className="text-sm text-gray-500">Page {page} of {Math.ceil((data?.meta?.total||0)/20)}</span>
          <div className="flex gap-2">
            <button disabled={page===1} onClick={() => setPage(p=>p-1)} className="px-3 py-1 border border-gray-200 rounded-xl text-sm disabled:opacity-40">← Prev</button>
            <button disabled={data?.data?.length < 20} onClick={() => setPage(p=>p+1)} className="px-3 py-1 border border-gray-200 rounded-xl text-sm disabled:opacity-40">Next →</button>
          </div>
        </div>
      </div>
    </div>
  );
}
