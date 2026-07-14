import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../services/api.client';

export default function SOS Monitoring() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-sos'],
    queryFn: async () => { const r = await apiClient.get('/admin/sos'); return r.data.data || r.data; },
  });

  return (
    <div>
      <h1 className="text-2xl font-black text-gray-900 mb-6">SOS Monitoring</h1>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-400">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">User Name</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Phone</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Location Lat</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Location Lng</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Status</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Created At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(Array.isArray(data) ? data : []).map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-700">{String(row.user_name ?? "—")}</td>
                    <td className="px-4 py-3 text-gray-700">{String(row.phone ?? "—")}</td>
                    <td className="px-4 py-3 text-gray-700">{String(row.location_lat ?? "—")}</td>
                    <td className="px-4 py-3 text-gray-700">{String(row.location_lng ?? "—")}</td>
                    <td className="px-4 py-3 text-gray-700">{String(row.status ?? "—")}</td>
                    <td className="px-4 py-3 text-gray-700">{String(row.created_at ?? "—")}</td>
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
