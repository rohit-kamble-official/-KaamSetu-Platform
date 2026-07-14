import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiClient } from '../../services/api.client';
import { useToast } from '../../providers/ToastProvider';
import { formatCurrency } from '@kaamsetu/shared-utils';

export default function PayrollPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: history, isLoading } = useQuery({
    queryKey:['payment-history'],
    queryFn: async () => { const r = await apiClient.get('/payments/history'); return r.data.data; },
  });

  const { data: jobs } = useQuery({
    queryKey:['my-postings'],
    queryFn: async () => { const r = await apiClient.get('/jobs/my-postings'); return r.data.data; },
  });

  const createEscrowMut = useMutation({
    mutationFn: async (jobId) => { const r = await apiClient.post('/payments/escrow/create', { jobId }); return r.data.data; },
    onSuccess: (data) => {
      toast('Escrow order created. Completing payment...', 'info');
      // Razorpay checkout
      if (typeof window.Razorpay !== 'undefined') {
        const rz = new window.Razorpay({
          key: data.key,
          amount: data.amount,
          currency: 'INR',
          order_id: data.orderId,
          name: 'KaamSetu Escrow',
          description: 'Job payment escrow',
          handler: async (res) => {
            await apiClient.post('/payments/escrow/verify', { razorpayOrderId: res.razorpay_order_id, razorpayPaymentId: res.razorpay_payment_id, razorpaySignature: res.razorpay_signature });
            toast('Payment secured in escrow!', 'success');
            qc.invalidateQueries(['payment-history']);
          },
        });
        rz.open();
      } else {
        // Dev mode: auto-verify
        apiClient.post('/payments/escrow/verify', { razorpayOrderId: data.orderId, razorpayPaymentId: `dev_${Date.now()}`, razorpaySignature: 'dev_sig' })
          .then(() => { toast('Dev: Payment secured in escrow!', 'success'); qc.invalidateQueries(['payment-history']); })
          .catch(() => toast('Escrow created (dev mode)', 'info'));
      }
    },
    onError: e => toast(e.response?.data?.error?.message || 'Failed to create escrow', 'error'),
  });

  const releaseMut = useMutation({
    mutationFn: async (paymentId) => { await apiClient.post(`/payments/${paymentId}/release`); },
    onSuccess: () => { toast('Payment released to workers!', 'success'); qc.invalidateQueries(['payment-history']); },
    onError: e => toast(e.response?.data?.error?.message || 'Release failed', 'error'),
  });

  const readyToPay = jobs?.filter(j => j.workers_filled > 0 && !history?.find(p => p.job_id === j.id && ['held_escrow','released'].includes(p.status)));
  const statusColor = s => ({ pending:'text-amber-600 bg-amber-50', held_escrow:'text-blue-600 bg-blue-50', released:'text-green-600 bg-green-50', refunded:'text-gray-600 bg-gray-50', failed:'text-red-600 bg-red-50' }[s] || 'text-gray-600 bg-gray-50');

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-br from-green-700 to-emerald-800 text-white px-4 pt-12 pb-6">
        <div className="flex items-center gap-3 mb-4">
          <Link to="/employer/dashboard" className="text-white/80 text-xl">←</Link>
          <h1 className="text-xl font-bold">Payments & Payroll</h1>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            ['💰', formatCurrency(history?.filter(p=>p.status==='held_escrow').reduce((s,p)=>s+p.amount,0)||0), 'In Escrow'],
            ['✅', formatCurrency(history?.filter(p=>p.status==='released').reduce((s,p)=>s+p.amount,0)||0), 'Released'],
          ].map(([i,v,l]) => (
            <div key={l} className="bg-white/15 rounded-2xl p-3 text-center">
              <p className="text-xl">{i}</p><p className="text-lg font-bold">{v}</p><p className="text-xs text-green-200">{l}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="px-4 py-5 pb-24">
        {/* Jobs ready to fund */}
        {readyToPay?.length > 0 && (
          <div className="mb-6">
            <h2 className="font-bold text-gray-900 mb-3">⚡ Fund Escrow</h2>
            <div className="space-y-3">
              {readyToPay.map(job => {
                const total = job.daily_wage * job.workers_needed * job.duration_days;
                return (
                  <div key={job.id} className="bg-white rounded-2xl p-4 shadow-sm border border-orange-200">
                    <h3 className="font-semibold text-gray-900 text-sm">{job.title}</h3>
                    <p className="text-xs text-gray-500 mb-3">{job.workers_needed} workers · {job.duration_days} days · {formatCurrency(job.daily_wage)}/day</p>
                    <div className="flex items-center justify-between bg-orange-50 rounded-xl p-3 mb-3">
                      <p className="text-sm text-orange-800">Total Escrow Amount</p>
                      <p className="font-bold text-orange-700">{formatCurrency(total)}</p>
                    </div>
                    <button onClick={() => createEscrowMut.mutate(job.id)} disabled={createEscrowMut.isPending} className="w-full bg-orange-500 text-white font-bold py-3 rounded-xl disabled:opacity-50 text-sm">
                      {createEscrowMut.isPending ? 'Processing...' : '🔒 Fund Escrow'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Payment history */}
        <div>
          <h2 className="font-bold text-gray-900 mb-3">Payment History</h2>
          {isLoading && Array.from({length:3}).map((_,i)=><div key={i} className="bg-white rounded-2xl h-20 animate-pulse mb-3" />)}
          {history?.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              <p className="text-4xl mb-3">💸</p><p className="font-semibold">No payment history yet</p>
            </div>
          )}
          <div className="space-y-3">
            {history?.map(p => (
              <div key={p.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h3 className="font-semibold text-gray-900 text-sm">{p.job_title}</h3>
                    <p className="text-xs text-gray-500">{new Date(p.created_at).toLocaleDateString('en-IN')}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full ${statusColor(p.status)}`}>{p.status.replace('_',' ')}</span>
                </div>
                <div className="flex items-center justify-between">
                  <p className="font-bold text-gray-900">{formatCurrency(p.amount)}</p>
                  {p.status === 'held_escrow' && (
                    <button onClick={() => releaseMut.mutate(p.id)} disabled={releaseMut.isPending} className="bg-green-500 text-white text-sm font-bold px-4 py-2 rounded-xl disabled:opacity-50">
                      {releaseMut.isPending ? '...' : '💸 Release'}
                    </button>
                  )}
                </div>
                {p.status === 'released' && (
                  <p className="text-xs text-gray-500 mt-1">Platform fee: {formatCurrency(p.platform_fee)} · Workers received: {formatCurrency(p.worker_payout)}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
