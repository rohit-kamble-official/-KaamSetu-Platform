import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../services/api.client';
import { useToast } from '../../providers/ToastProvider';

const STEPS = [
  { id: 'aadhaar', label: 'Aadhaar', icon: '🪪', desc: 'Link your Aadhaar number' },
  { id: 'face',    label: 'Face',    icon: '🤳', desc: 'Verify via selfie' },
  { id: 'bank',    label: 'Bank',    icon: '🏦', desc: 'Add bank account' },
  { id: 'done',    label: 'Done',    icon: '✅', desc: 'KYC complete!' },
];

export default function KYCPage() {
  const nav = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [step, setStep] = useState('aadhaar');
  const [aadhaar, setAadhaar] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [account, setAccount] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [upi, setUpi] = useState('');
  const [faceImage, setFaceImage] = useState(null);

  const { data: kycStatus } = useQuery({
    queryKey: ['kyc-status'],
    queryFn: async () => { const r = await apiClient.get('/kyc/status'); return r.data.data; },
  });

  // Determine current step from server status
  const currentStep = kycStatus?.kyc_status === 'complete' ? 'done'
    : kycStatus?.kyc_status === 'bank_pending' ? 'bank'
    : kycStatus?.kyc_status === 'face_pending' ? 'face'
    : 'aadhaar';

  const sendOTPMut = useMutation({
    mutationFn: async () => { await apiClient.post('/kyc/aadhaar/send-otp', { aadhaarNumber: aadhaar.replace(/\s/g,'') }); },
    onSuccess: () => { setOtpSent(true); toast('OTP sent to Aadhaar-linked mobile', 'success'); },
    onError: e => toast(e.response?.data?.error?.message || 'Failed to send OTP', 'error'),
  });

  const verifyAadhaarMut = useMutation({
    mutationFn: async () => { const r = await apiClient.post('/kyc/aadhaar/verify', { aadhaarNumber: aadhaar.replace(/\s/g,''), otp }); return r.data.data; },
    onSuccess: () => { toast('Aadhaar verified!', 'success'); setStep('face'); qc.invalidateQueries(['kyc-status','me']); },
    onError: e => toast(e.response?.data?.error?.message || 'Verification failed', 'error'),
  });

  const verifyFaceMut = useMutation({
    mutationFn: async () => {
      const r = await apiClient.post('/kyc/face/verify', { imageBase64: faceImage });
      return r.data.data;
    },
    onSuccess: () => { toast('Face verified!', 'success'); setStep('bank'); qc.invalidateQueries(['kyc-status','me']); },
    onError: e => toast(e.response?.data?.error?.message || 'Face verification failed', 'error'),
  });

  const verifyBankMut = useMutation({
    mutationFn: async () => { const r = await apiClient.post('/kyc/bank/verify', { accountNumber: account, ifsc: ifsc.toUpperCase(), upiId: upi||undefined }); return r.data.data; },
    onSuccess: () => { toast('KYC Complete! +150 KaamScore 🎉', 'success'); setStep('done'); qc.invalidateQueries(['kyc-status','me']); },
    onError: e => toast(e.response?.data?.error?.message || 'Bank verification failed', 'error'),
  });

  const handleCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = 240;
      setTimeout(() => {
        canvas.getContext('2d').drawImage(video, 0, 0, 320, 240);
        stream.getTracks().forEach(t => t.stop());
        setFaceImage(canvas.toDataURL('image/jpeg', 0.8).split(',')[1]);
        toast('Photo captured!', 'success');
      }, 2000);
    } catch { toast('Camera access required for face verification', 'error'); }
  };

  const stepIndex = STEPS.findIndex(s => s.id === (step || currentStep));

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 text-white px-4 pt-12 pb-6">
        <button onClick={() => nav(-1)} className="text-white/80 text-xl mb-4">←</button>
        <h1 className="text-2xl font-bold">KYC Verification</h1>
        <p className="text-indigo-100 text-sm mt-1">Complete verification to unlock all features</p>
        {/* Progress */}
        <div className="flex items-center mt-4 gap-1">
          {STEPS.map((s, i) => (
            <div key={s.id} className={`h-2 rounded-full flex-1 transition-all ${i <= stepIndex ? 'bg-white' : 'bg-white/30'}`} />
          ))}
        </div>
      </div>

      <div className="px-4 py-6">
        {/* Step indicators */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {STEPS.map((s, i) => (
            <div key={s.id} className={`flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl text-sm ${i <= stepIndex ? 'bg-indigo-100 text-indigo-700 font-semibold' : 'bg-white text-gray-400 border border-gray-100'}`}>
              <span>{s.icon}</span><span>{s.label}</span>
            </div>
          ))}
        </div>

        {/* Aadhaar Step */}
        {(step || currentStep) === 'aadhaar' && (
          <div className="bg-white rounded-2xl p-5 shadow-sm">
            <h2 className="font-bold text-gray-900 text-lg mb-1">🪪 Aadhaar Verification</h2>
            <p className="text-gray-500 text-sm mb-4">Enter your 12-digit Aadhaar number. We will send an OTP to your linked mobile.</p>
            <input type="tel" maxLength={14} value={aadhaar} onChange={e => setAadhaar(e.target.value.replace(/[^0-9\s]/g,''))} placeholder="XXXX XXXX XXXX" className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-4 text-center text-lg tracking-widest focus:outline-none focus:border-indigo-500" />
            {!otpSent ? (
              <button onClick={() => sendOTPMut.mutate()} disabled={aadhaar.replace(/\s/g,'').length !== 12 || sendOTPMut.isPending} className="w-full bg-indigo-600 text-white font-bold py-3 rounded-xl disabled:opacity-50">
                {sendOTPMut.isPending ? 'Sending...' : 'Send OTP'}
              </button>
            ) : (
              <div>
                <input type="tel" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g,''))} placeholder="Enter 6-digit OTP" className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-3 text-center text-2xl tracking-widest focus:outline-none focus:border-indigo-500" />
                <button onClick={() => verifyAadhaarMut.mutate()} disabled={otp.length !== 6 || verifyAadhaarMut.isPending} className="w-full bg-indigo-600 text-white font-bold py-3 rounded-xl disabled:opacity-50">
                  {verifyAadhaarMut.isPending ? 'Verifying...' : 'Verify OTP'}
                </button>
                <p className="text-center text-sm text-gray-500 mt-2">
                  <button onClick={() => { setOtpSent(false); setOtp(''); }} className="text-indigo-600 underline">Resend OTP</button>
                </p>
                <p className="text-xs text-gray-400 mt-3 text-center">📋 Dev mode OTP: 123456</p>
              </div>
            )}
            <p className="text-xs text-gray-400 mt-4 text-center">🔒 Aadhaar number is encrypted and never stored in plain text</p>
          </div>
        )}

        {/* Face Step */}
        {(step || currentStep) === 'face' && (
          <div className="bg-white rounded-2xl p-5 shadow-sm">
            <h2 className="font-bold text-gray-900 text-lg mb-1">🤳 Face Verification</h2>
            <p className="text-gray-500 text-sm mb-4">Take a selfie to match with your Aadhaar photo. Ensure good lighting.</p>
            {faceImage ? (
              <div className="text-center mb-4">
                <img src={`data:image/jpeg;base64,${faceImage}`} alt="Captured" className="w-48 h-36 object-cover rounded-2xl mx-auto mb-2" />
                <button onClick={() => setFaceImage(null)} className="text-sm text-indigo-600 underline">Retake</button>
              </div>
            ) : (
              <button onClick={handleCamera} className="w-full border-2 border-dashed border-gray-300 rounded-2xl py-8 text-center text-gray-500 mb-4 hover:border-indigo-400">
                <span className="text-4xl block mb-2">📷</span>
                <span className="text-sm">Tap to take selfie (2 second timer)</span>
              </button>
            )}
            <button onClick={() => verifyFaceMut.mutate()} disabled={!faceImage || verifyFaceMut.isPending} className="w-full bg-indigo-600 text-white font-bold py-3 rounded-xl disabled:opacity-50">
              {verifyFaceMut.isPending ? 'Verifying...' : 'Verify Face'}
            </button>
            <p className="text-xs text-gray-400 mt-3 text-center">🔒 Photo is processed and deleted immediately</p>
          </div>
        )}

        {/* Bank Step */}
        {(step || currentStep) === 'bank' && (
          <div className="bg-white rounded-2xl p-5 shadow-sm">
            <h2 className="font-bold text-gray-900 text-lg mb-1">🏦 Bank Account</h2>
            <p className="text-gray-500 text-sm mb-4">Add your bank account to receive payments. We do a ₹1 penny drop to verify.</p>
            <input value={account} onChange={e => setAccount(e.target.value.replace(/\D/g,''))} placeholder="Account Number" className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-3 focus:outline-none focus:border-indigo-500" />
            <input value={ifsc} onChange={e => setIfsc(e.target.value.toUpperCase())} placeholder="IFSC Code (e.g. SBIN0001234)" maxLength={11} className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-3 focus:outline-none focus:border-indigo-500" />
            <input value={upi} onChange={e => setUpi(e.target.value)} placeholder="UPI ID (optional, for fast withdrawal)" className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-4 focus:outline-none focus:border-indigo-500" />
            <button onClick={() => verifyBankMut.mutate()} disabled={!account || !ifsc || verifyBankMut.isPending} className="w-full bg-indigo-600 text-white font-bold py-3 rounded-xl disabled:opacity-50">
              {verifyBankMut.isPending ? 'Verifying...' : 'Verify Bank Account'}
            </button>
          </div>
        )}

        {/* Done */}
        {(step || currentStep) === 'done' && (
          <div className="bg-white rounded-2xl p-8 shadow-sm text-center">
            <span className="text-6xl block mb-4">🎉</span>
            <h2 className="font-bold text-gray-900 text-2xl mb-2">KYC Complete!</h2>
            <p className="text-gray-500 mb-6">Your identity is verified. You now have access to all KaamSetu features and better job matches.</p>
            <div className="bg-green-50 border border-green-200 rounded-2xl p-4 mb-6">
              <p className="text-green-700 font-semibold">+150 KaamScore Bonus Added!</p>
            </div>
            <button onClick={() => nav('/worker/home')} className="w-full bg-green-600 text-white font-bold py-3 rounded-xl">Go to Home →</button>
          </div>
        )}
      </div>
    </div>
  );
}
