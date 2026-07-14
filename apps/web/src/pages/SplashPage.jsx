import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';
export default function SplashPage() {
  const navigate = useNavigate();
  const { accessToken } = useAuthStore();
  useEffect(() => { const t = setTimeout(() => navigate(accessToken ? '/' : '/login'), 1800); return () => clearTimeout(t); }, []);
  return (
    <div style={{ minHeight:'100vh', background:'#1C2B6E', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', fontFamily:'Sora,sans-serif' }}>
      <div style={{ fontSize:52, fontWeight:800, color:'#fff', letterSpacing:-1, marginBottom:8 }}>Kaam<span style={{ color:'#E8470A' }}>Setu</span></div>
      <div style={{ fontSize:14, color:'rgba(255,255,255,0.45)', marginBottom:48 }}>Digitizing India's Labour Chowk</div>
      <div style={{ fontSize:64, marginBottom:48 }}>👷</div>
    </div>
  );
}
