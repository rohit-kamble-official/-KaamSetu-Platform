import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../services/api.client';
import { useToast } from '../../providers/ToastProvider';
import { useSocketStore } from '../../providers/SocketProvider';

export default function SOSPage() {
  const nav = useNavigate();
  const { toast } = useToast();
  const { socket } = useSocketStore();
  const [triggered, setTriggered] = useState(false);
  const [alertId, setAlertId] = useState(null);

  const { data: contacts } = useQuery({
    queryKey: ['emergency-contacts'],
    queryFn: async () => { const r = await apiClient.get('/users/me/emergency-contacts'); return r.data.data; },
  });

  const sosMut = useMutation({
    mutationFn: async () => {
      return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          pos => {
            const { latitude: lat, longitude: lng } = pos.coords;
            if (socket?.connected) {
              socket.emit('sos:trigger', { lat, lng });
              socket.once('sos:confirmed', d => resolve(d));
            } else {
              // fallback via HTTP
              apiClient.post('/realtime/sos', { lat, lng }).then(r => resolve(r.data.data)).catch(reject);
            }
          },
          err => reject(new Error('Location required for SOS'))
        );
      });
    },
    onSuccess: d => { setTriggered(true); setAlertId(d.alertId); toast('🆘 Emergency alert sent! Help is coming.', 'error'); },
    onError: e => toast(e.message || 'SOS failed — call 112 directly', 'error'),
  });

  if (triggered) {
    return (
      <div className="min-h-screen bg-red-600 flex flex-col items-center justify-center text-white p-6 text-center">
        <div className="text-8xl mb-6 animate-pulse">🆘</div>
        <h1 className="text-3xl font-bold mb-2">Alert Sent!</h1>
        <p className="text-red-100 mb-8">Our team and your emergency contacts have been notified. Stay where you are if safe.</p>
        <div className="w-full bg-white/20 rounded-2xl p-4 mb-6 text-left">
          <p className="font-semibold mb-2">Emergency Contacts Notified:</p>
          {contacts?.length ? contacts.map(c => <p key={c.id} className="text-sm text-red-100">{c.name} ({c.contact_phone})</p>) : <p className="text-sm text-red-100">No contacts added. Go to Profile to add.</p>}
        </div>
        <div className="w-full space-y-3">
          <a href="tel:112" className="block w-full bg-white text-red-600 font-bold py-4 rounded-2xl text-lg">📞 Call Police (112)</a>
          <a href="tel:108" className="block w-full bg-white/20 text-white font-bold py-4 rounded-2xl border border-white/30">🚑 Call Ambulance (108)</a>
          <button onClick={() => { socket?.emit('sos:resolve',{ alertId }); setTriggered(false); nav('/worker/home'); }} className="w-full bg-white/10 text-white py-3 rounded-2xl text-sm border border-white/20">
            I am safe — Cancel Alert
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="bg-red-600 text-white px-4 pt-12 pb-6">
        <button onClick={() => nav(-1)} className="text-white/80 text-xl mb-4">←</button>
        <h1 className="text-2xl font-bold">SOS Emergency</h1>
        <p className="text-red-100 text-sm mt-1">Press and hold the button to send emergency alert</p>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-6">
        {/* Big SOS Button */}
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-30" />
          <button
            onPointerDown={() => {}}
            onClick={() => sosMut.mutate()}
            disabled={sosMut.isPending}
            className="relative w-48 h-48 bg-red-600 hover:bg-red-700 active:bg-red-800 rounded-full text-white font-black text-4xl shadow-2xl transition-transform active:scale-95 disabled:opacity-50 border-8 border-red-400"
          >
            {sosMut.isPending ? '...' : '🆘\nSOS'}
          </button>
        </div>

        <p className="text-gray-500 text-sm text-center mb-8">Your location and emergency contacts will be shared with KaamSetu admins immediately.</p>

        {/* Quick call buttons */}
        <div className="w-full space-y-3">
          <a href="tel:112" className="flex items-center gap-3 bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <span className="text-3xl">👮</span>
            <div><p className="font-bold text-gray-900">Police</p><p className="text-2xl font-black text-blue-600">112</p></div>
          </a>
          <a href="tel:108" className="flex items-center gap-3 bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <span className="text-3xl">🚑</span>
            <div><p className="font-bold text-gray-900">Ambulance</p><p className="text-2xl font-black text-red-600">108</p></div>
          </a>
          <a href="tel:1098" className="flex items-center gap-3 bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <span className="text-3xl">👩</span>
            <div><p className="font-bold text-gray-900">Women Helpline</p><p className="text-2xl font-black text-purple-600">1098</p></div>
          </a>
        </div>

        {/* Emergency contacts */}
        {contacts?.length > 0 && (
          <div className="w-full mt-5">
            <h2 className="font-bold text-gray-700 mb-2 text-sm">Your Emergency Contacts</h2>
            {contacts.map(c => (
              <a key={c.id} href={`tel:${c.contact_phone}`} className="flex items-center gap-3 bg-white rounded-xl p-3 mb-2 border border-gray-100">
                <span className="text-2xl">👤</span>
                <div className="flex-1"><p className="font-semibold text-sm">{c.name}</p><p className="text-xs text-gray-500">{c.relationship}</p></div>
                <span className="text-orange-600 font-bold">{c.contact_phone} 📞</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
