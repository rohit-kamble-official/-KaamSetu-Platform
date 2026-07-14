import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiClient } from '../../services/api.client';
import { useToast } from '../../providers/ToastProvider';
import { formatCurrency } from '@kaamsetu/shared-utils';

export default function ReferralPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [phone, setPhone] = useState('');

  const { data } = useQuery({
    queryKey: ['referrals'],
    queryFn: async () => { const r = await apiClient.get('/users/me/referrals'); return r.data.data; },
  });

  const referMut = useMutation({
    mutationFn: async () => { await apiClient.post('/users/me/refer', { phone: phone.replace(/\D/g,'') }); },
    onSuccess: () => { toast('Referral sent!', 'success'); setPhone(''); qc.invalidateQueries(['referrals']); },
    onError: e => toast(e.response?.data?.error?.message || 'Referral failed', 'error'),
  });

  const total = data?.totalBonusPaise || 0;
  const refs  = data?.referrals || [];

  const statusColor = s => ({ pending:'text-amber-600 bg-amber-50', registered:'text-blue-600 bg-blue-50', bonus_paid:'text-green-600 bg-green-50' }[s] || 'text-gray-500 bg-gray-50');

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-br from-pink-500 to-rose-600 text-white px-4 pt-12 pb-6">
        <Link to="/worker/home" className="text-white/80 text-xl mb-4 block">←</Link>
        <h1 className="text-2xl font-bold">Refer & Earn</h1>
        <p className="text-pink-100 text-sm mt-1">Earn ₹200 for every friend who joins KaamSetu</p>
        <div className="bg-white/20 rounded-2xl p-4 mt-4 text-center">
          <p className="text-pink-100 text-sm">Total Earned</p>
          <p className="text-3xl font-bold mt-1">{formatCurrency(total)}</p>
          <p className="text-pink-200 text-xs mt-1">from {refs.filter(r=>r.status==='bonus_paid').length} successful referrals</p>
        </div>
      </div>

      <div className="px-4 py-5 pb-24">
        {/* How it works */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-5">
          <h2 className="font-bold text-gray-900 mb-3">How it works</h2>
          {[['1','Share your invite','Enter a friend\'s phone number'],['2','They join KaamSetu','Friend registers and completes KYC'],['3','You both earn','₹200 bonus credited to both wallets']].map(([n,t,d]) => (
            <div key={n} className="flex items-start gap-3 mb-3">
              <div className="w-7 h-7 rounded-full bg-pink-100 text-pink-700 font-bold text-sm flex items-center justify-center flex-shrink-0">{n}</div>
              <div><p className="font-semibold text-gray-800 text-sm">{t}</p><p className="text-xs text-gray-500">{d}</p></div>
            </div>
          ))}
        </div>

        {/* Invite form */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-5">
          <h2 className="font-bold text-gray-900 mb-3">Invite a Friend</h2>
          <input type="tel" maxLength={10} value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g,''))} placeholder="Friend's mobile number" className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-3 focus:outline-none focus:border-pink-500" />
          <button onClick={() => referMut.mutate()} disabled={phone.length < 10 || referMut.isPending} className="w-full bg-pink-500 text-white font-bold py-3 rounded-xl disabled:opacity-50">
            {referMut.isPending ? 'Sending...' : '📲 Send Invite'}
          </button>
        </div>

        {/* My referrals */}
        {refs.length > 0 && (
          <div>
            <h2 className="font-bold text-gray-900 mb-3">My Referrals ({refs.length})</h2>
            <div className="space-y-2">
              {refs.map(r => (
                <div key={r.id} className="bg-white rounded-2xl p-4 flex items-center justify-between shadow-sm border border-gray-100">
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{r.referred_name || r.referred_phone}</p>
                    <p className="text-xs text-gray-500">{new Date(r.created_at).toLocaleDateString('en-IN')}</p>
                  </div>
                  <div className="text-right">
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${statusColor(r.status)}`}>{r.status.replace('_',' ')}</span>
                    {r.status === 'bonus_paid' && <p className="text-xs text-green-600 mt-1">+₹200 earned</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
