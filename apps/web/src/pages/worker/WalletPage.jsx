import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiClient } from '../../services/api.client';
import { formatCurrency, timeAgo } from '@kaamsetu/shared-utils';
import { useToast } from '../../providers/ToastProvider';

export default function WalletPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState('wallet');
  const [amount, setAmount] = useState('');
  const [upiId, setUpiId] = useState('');
  const [advanceAmt, setAdvanceAmt] = useState('');
  const [showWithdraw, setShowWithdraw] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => { const r = await apiClient.get('/payments/wallet'); return r.data.data; },
  });

  const { data: profileData } = useQuery({
    queryKey: ['me'],
    queryFn: async () => { const r = await apiClient.get('/users/me'); return r.data.data; },
  });

  const withdrawMut = useMutation({
    mutationFn: async () => {
      const paise = Math.round(parseFloat(amount) * 100);
      const r = await apiClient.post('/payments/withdraw', { amount: paise, upiId });
      return r.data.data;
    },
    onSuccess: () => { toast('Withdrawal initiated! Funds arrive in 5–30 min.', 'success'); setShowWithdraw(false); setAmount(''); setUpiId(''); qc.invalidateQueries(['wallet']); },
    onError: e => toast(e.response?.data?.error?.message || 'Withdrawal failed', 'error'),
  });

  const advanceMut = useMutation({
    mutationFn: async () => {
      const paise = Math.round(parseFloat(advanceAmt) * 100);
      const r = await apiClient.post('/payments/advance', { amount: paise });
      return r.data.data;
    },
    onSuccess: d => { toast(d.message, 'success'); setAdvanceAmt(''); qc.invalidateQueries(['wallet']); },
    onError: e => toast(e.response?.data?.error?.message || 'Advance failed', 'error'),
  });

  const score = profileData?.worker_profile?.kaam_score || 0;
  const maxAdvance = score >= 800 ? 5000 : score >= 600 ? 3000 : 1000;
  const balance = (data?.balance || 0) / 100;

  const txType = (t) => {
    const map = { job_payment: { icon: '💰', label: 'Job Payment', color: 'text-green-700' }, withdrawal: { icon: '📤', label: 'Withdrawal', color: 'text-red-600' }, advance: { icon: '⚡', label: 'Salary Advance', color: 'text-blue-600' }, bonus: { icon: '🎁', label: 'Bonus', color: 'text-purple-600' } };
    return map[t] || { icon: '💳', label: t, color: 'text-gray-700' };
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-br from-green-600 to-emerald-700 text-white px-4 pt-12 pb-8">
        <div className="flex items-center gap-3 mb-6">
          <Link to="/worker/home" className="text-white/80 text-xl">←</Link>
          <h1 className="text-xl font-bold">Wallet & Payments</h1>
        </div>
        <div className="text-center">
          <p className="text-green-100 text-sm mb-1">Available Balance</p>
          <p className="text-4xl font-bold">{formatCurrency((data?.balance || 0))}</p>
          <p className="text-green-200 text-xs mt-1">KaamSetu Wallet</p>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={() => setShowWithdraw(true)} className="flex-1 bg-white text-green-700 font-bold py-3 rounded-2xl text-sm">
            📤 Withdraw
          </button>
          <button onClick={() => setTab('advance')} className="flex-1 bg-white/20 text-white font-bold py-3 rounded-2xl text-sm border border-white/30">
            ⚡ Advance
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 bg-white sticky top-0 z-10">
        {[['wallet','Transactions'], ['advance','Salary Advance']].map(([k,l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 py-3 text-sm font-semibold transition-colors ${tab===k ? 'text-green-700 border-b-2 border-green-700' : 'text-gray-500'}`}>{l}</button>
        ))}
      </div>

      <div className="px-4 py-4 pb-24">
        {tab === 'wallet' && (
          <div className="space-y-3">
            {isLoading && Array.from({length:5}).map((_,i) => <div key={i} className="bg-white rounded-2xl h-16 animate-pulse" />)}
            {data?.transactions?.length === 0 && (
              <div className="text-center py-12 text-gray-400">
                <p className="text-4xl mb-3">💳</p>
                <p className="font-semibold">No transactions yet</p>
                <p className="text-sm">Complete a job to receive payment</p>
              </div>
            )}
            {data?.transactions?.map(tx => {
              const info = txType(tx.type);
              return (
                <div key={tx.id} className="bg-white rounded-2xl p-4 flex items-center justify-between shadow-sm border border-gray-100">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{info.icon}</span>
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{info.label}</p>
                      <p className="text-xs text-gray-500">{tx.description || ''} · {timeAgo(tx.created_at)}</p>
                    </div>
                  </div>
                  <p className={`font-bold text-base ${tx.amount >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                    {tx.amount >= 0 ? '+' : ''}{formatCurrency(Math.abs(tx.amount))}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'advance' && (
          <div>
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-5">
              <h3 className="font-bold text-blue-800 mb-1">Salary Advance</h3>
              <p className="text-blue-600 text-sm">Get advance against your earnings. Repaid in 3 EMIs.</p>
              <div className="mt-3 flex items-center gap-2">
                <div className="flex-1 bg-blue-100 rounded-xl p-3 text-center">
                  <p className="text-xs text-blue-600">Your KaamScore</p>
                  <p className="text-2xl font-bold text-blue-800">{score}</p>
                </div>
                <div className="flex-1 bg-blue-100 rounded-xl p-3 text-center">
                  <p className="text-xs text-blue-600">Max Advance</p>
                  <p className="text-2xl font-bold text-blue-800">₹{maxAdvance}</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <label className="text-sm font-semibold text-gray-700 block mb-2">Advance Amount (₹)</label>
              <input type="number" value={advanceAmt} onChange={e => setAdvanceAmt(e.target.value)} placeholder={`Max ₹${maxAdvance}`} className="w-full border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:border-blue-500 mb-4" />
              <button onClick={() => advanceMut.mutate()} disabled={!advanceAmt || advanceMut.isPending} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl disabled:opacity-50">
                {advanceMut.isPending ? 'Processing...' : '⚡ Request Advance'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Withdraw Modal */}
      {showWithdraw && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
          <div className="bg-white rounded-t-3xl p-6 w-full">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Withdraw to UPI</h3>
            <p className="text-sm text-gray-500 mb-4">Available: {formatCurrency(data?.balance || 0)}</p>
            <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Amount in ₹" className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-3 focus:outline-none focus:border-green-500" />
            <input type="text" value={upiId} onChange={e => setUpiId(e.target.value)} placeholder="UPI ID (e.g. phone@upi)" className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-5 focus:outline-none focus:border-green-500" />
            <div className="flex gap-3">
              <button onClick={() => setShowWithdraw(false)} className="flex-1 border border-gray-300 text-gray-700 font-bold py-3 rounded-xl">Cancel</button>
              <button onClick={() => withdrawMut.mutate()} disabled={!amount || !upiId || withdrawMut.isPending} className="flex-1 bg-green-600 text-white font-bold py-3 rounded-xl disabled:opacity-50">
                {withdrawMut.isPending ? 'Processing...' : 'Withdraw'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex">
        {[['🏠','Home','/worker/home'],['💼','Jobs','/worker/jobs'],['💰','Wallet','/worker/wallet'],['👤','Profile','/worker/profile']].map(([i,l,t]) => (
          <Link key={l} to={t} className="flex-1 py-3 flex flex-col items-center gap-0.5">
            <span className="text-xl">{i}</span><span className="text-xs text-gray-600">{l}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
