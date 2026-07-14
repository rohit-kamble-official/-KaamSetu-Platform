import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../services/api.client';

export default function Disputes() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-disputes'],
    queryFn: async () => { const r = await apiClient.get('/admin/disputes'); return r.data.data || r.data; },
  });

  return (
    <div>
      <h1 className="text-2xl font-black text-gray-900 mb-6">Disputes</h1>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-400">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Job Title</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Raised By Name</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Against Name</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Reason</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(Array.isArray(data) ? data : []).map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-700">{String(row.job_title ?? "—")}</td>
                    <td className="px-4 py-3 text-gray-700">{String(row.raised_by_name ?? "—")}</td>
                    <td className="px-4 py-3 text-gray-700">{String(row.against_name ?? "—")}</td>
                    <td className="px-4 py-3 text-gray-700">{String(row.reason ?? "—")}</td>
                    <td className="px-4 py-3 text-gray-700">{String(row.status ?? "—")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(!Array.isArray(data) || data.length === 0) && (
              <div className="p-8 text-center text-gray-400">No data found</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
