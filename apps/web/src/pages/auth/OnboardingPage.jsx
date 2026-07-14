import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../services/api.client';
import { useAuthStore } from '../../store/auth.store';
import { useToast } from '../../providers/ToastProvider';

const TRADES = ['electrician','plumber','painter','driver','welder','carpenter','mason','cleaner','delivery','labour','security_guard','cook','gardener','other'];
const TRADE_ICONS = { electrician:'⚡',plumber:'🔧',painter:'🎨',driver:'🚗',welder:'🔥',carpenter:'🪚',mason:'🧱',cleaner:'🧹',delivery:'📦',labour:'⛏️',security_guard:'🛡️',cook:'👨‍🍳',gardener:'🌿',other:'💼' };
const LANGUAGES = [['hi','हिंदी'],['mr','मराठी'],['en','English'],['ta','தமிழ்'],['te','తెలుగు'],['bn','বাংলা'],['kn','ಕನ್ನಡ'],['gu','ગુજરાતી'],['pa','ਪੰਜਾਬੀ']];

export default function OnboardingPage() {
  const nav = useNavigate(); const { user, updateUser } = useAuthStore(); const { toast } = useToast(); const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ language: 'hi', tradeCategory: '', name: '', locationCity: '', experienceYears: 0 });

  const updateMut = useMutation({
    mutationFn: async () => { await apiClient.patch('/users/me', form); },
    onSuccess: () => { updateUser({ language: form.language, name: form.name }); qc.invalidateQueries(['me']); nav(user?.role === 'worker' ? '/worker/home' : '/employer/dashboard'); },
    onError: () => toast('Profile setup failed', 'error'),
  });

  const steps = [
    { title:'Choose Language', content: (
      <div className="grid grid-cols-3 gap-2">
        {LANGUAGES.map(([code,name]) => (
          <button key={code} onClick={()=>setForm(f=>({...f,language:code}))} className={`py-3 rounded-2xl text-sm font-semibold border-2 transition-all ${form.language===code ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-gray-200 bg-white text-gray-700'}`}>{name}</button>
        ))}
      </div>
    )},
    { title:'Your Name', content: (
      <input type="text" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Full name" className="w-full border-2 border-gray-200 rounded-2xl px-4 py-4 text-lg focus:outline-none focus:border-orange-500" />
    )},
    ...(user?.role === 'worker' ? [
      { title:'Your Trade', content: (
        <div className="grid grid-cols-2 gap-2">
          {TRADES.map(t => (
            <button key={t} onClick={()=>setForm(f=>({...f,tradeCategory:t}))} className={`flex items-center gap-2 py-3 px-3 rounded-2xl text-sm font-medium border-2 ${form.tradeCategory===t?'border-orange-500 bg-orange-50 text-orange-700':'border-gray-200 bg-white text-gray-700'}`}>
              <span className="text-xl">{TRADE_ICONS[t]}</span>{t.replace('_',' ')}
            </button>
          ))}
        </div>
      )},
      { title:'Your City', content: (
        <div>
          {['Nagpur','Mumbai','Pune','Delhi','Hyderabad','Chennai','Bangalore','Kolkata','Ahmedabad','Jaipur'].map(c => (
            <button key={c} onClick={()=>setForm(f=>({...f,locationCity:c}))} className={`mr-2 mb-2 px-4 py-2 rounded-xl text-sm font-medium border-2 ${form.locationCity===c?'border-orange-500 bg-orange-50 text-orange-700':'border-gray-200 bg-white text-gray-700'}`}>{c}</button>
          ))}
          <input type="text" value={form.locationCity} onChange={e=>setForm(f=>({...f,locationCity:e.target.value}))} placeholder="Or type your city" className="mt-2 w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-orange-500" />
        </div>
      )},
    ] : []),
  ];

  const canNext = step===0 || (step===1&&form.name.trim().length>1) || (step===2&&(form.tradeCategory||user?.role==='employer')) || step===3;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white px-4 pt-12 pb-6">
        <div className="flex gap-1 mb-4">
          {steps.map((_,i) => <div key={i} className={`flex-1 h-1.5 rounded-full ${i<=step?'bg-white':'bg-white/30'}`} />)}
        </div>
        <h1 className="text-2xl font-bold">{steps[step]?.title}</h1>
        <p className="text-orange-100 text-sm mt-1">Step {step+1} of {steps.length}</p>
      </div>
      <div className="flex-1 px-4 py-6">{steps[step]?.content}</div>
      <div className="px-4 pb-8">
        <button
          onClick={() => step < steps.length-1 ? setStep(s=>s+1) : updateMut.mutate()}
          disabled={!canNext || updateMut.isPending}
          className="w-full bg-orange-500 text-white font-bold py-4 rounded-2xl text-lg disabled:opacity-50"
        >
          {updateMut.isPending ? 'Saving...' : step < steps.length-1 ? 'Continue →' : 'Get Started 🚀'}
        </button>
      </div>
    </div>
  );
}
