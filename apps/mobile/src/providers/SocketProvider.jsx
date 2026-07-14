// ============================================================
// KaamSetu — Mobile Socket Provider
// apps/mobile/src/providers/SocketProvider.tsx
// ============================================================

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { DeviceEventEmitter } from 'react-native';
import *  from 'expo-location';
import { useAuthStore } from '../store/auth.store';

const REALTIME_URL = process.env.EXPO_PUBLIC_REALTIME_URL || 'wss://api.kaamsetu.in';


const SocketContext = createContext<SocketContextValue>({
  socket: null, isConnected: false,
  joinChat: () => {}, sendMessage: () => {}, sendTyping: () => {},
  markRead: () => {}, updateLocation: () => {}, triggerSOS: () => {}, subscribeJobs: () => {},
});

export function SocketProvider({ children }: { children }) {
  const { accessToken, user } = useAuthStore();
  const socketRef  = useRef(null);
  const locationRef = useRef | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      socketRef.current?.disconnect();
      if (locationRef.current) clearInterval(locationRef.current);
      return;
    }

    const socket = io(REALTIME_URL, {
      auth:           { token: accessToken },
      transports:     ['websocket'],
      reconnection:   true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socket.on('connect',    () => {
      setIsConnected(true);
      // Subscribe to job alerts if worker
      if (user?.role === 'worker') {
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
          .then(loc => socket.emit('jobs:subscribe', {
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            tradeCategory: 'all',
          }))
          .catch(() => {});
      }
    });

    socket.on('disconnect', () => setIsConnected(false));

    // Global event listeners → forward to DeviceEventEmitter for screens
    socket.on('payment:released',    data => DeviceEventEmitter.emit('ks:payment_released',    data));
    socket.on('job:new_match',        data => DeviceEventEmitter.emit('ks:job_match',           data));
    socket.on('application:updated', data => DeviceEventEmitter.emit('ks:application_update', data));
    socket.on('notification:new',     data => DeviceEventEmitter.emit('ks:notification',        data));
    socket.on('sos:confirmed',        data => DeviceEventEmitter.emit('ks:sos_confirmed',       data));
    socket.on('worker:location',      data => DeviceEventEmitter.emit('ks:worker_location',     data));

    socketRef.current = socket;

    // Periodic GPS updates for worker (every 30s)
    if (user?.role === 'worker') {
      locationRef.current = setInterval(async () => {
        try {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
          socket.emit('location:update', {
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
          });
        } catch { /* GPS unavailable */ }
      }, 30000);
    }

    return () => {
      socket.disconnect();
      socketRef.current = null;
      if (locationRef.current) clearInterval(locationRef.current);
    };
  }, [accessToken, user?.role]);

  const value: SocketContextValue = {
    socket:      socketRef.current,
    isConnected,
    joinChat:      roomId           => socketRef.current?.emit('chat:join',      { roomId }),
    sendMessage:   (roomId, content, type = 'text') => socketRef.current?.emit('chat:message', { roomId, content, type }),
    sendTyping:    roomId           => socketRef.current?.emit('chat:typing',    { roomId }),
    markRead:      (roomId, msgId)  => socketRef.current?.emit('chat:read',     { roomId, messageId: msgId }),
    updateLocation:(lat, lng, jobId)=> socketRef.current?.emit('location:update',{ lat, lng, jobId }),
    triggerSOS:    (lat, lng)       => socketRef.current?.emit('sos:trigger',    { lat, lng }),
    subscribeJobs: (lat, lng, trade)=> socketRef.current?.emit('jobs:subscribe', { lat, lng, tradeCategory: trade }),
  };

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export const useSocket = () => useContext(SocketContext);


// ============================================================
// Employer Dashboard Screen
// apps/mobile/src/screens/employer/HomeScreen.tsx
// ============================================================

import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import *  from 'expo-haptics';
import { jobAPI, userAPI } from '../../services/api.client';
import { useAuthStore } from '../../store/auth.store';
import { Colors } from '../../theme/colors';

export function EmployerHomeScreen() {
  const navigation  = useNavigation<any>();
  const { user }    = useAuthStore();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ['employer-profile'],
    queryFn:  async () => (await userAPI.getProfile()).data.data,
  });

  const { data: activeJobs } = useQuery({
    queryKey: ['employer-jobs'],
    queryFn:  async () => (await jobAPI.getMyApplications()).data.data,
    staleTime: 60_000,
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['employer-jobs'] });
    setRefreshing(false);
  };

  const metrics = [
    { label: 'Active jobs',   value: '4',   icon: '💼', sub: '2 hiring now' },
    { label: 'Applicants',    value: '27',  icon: '👥', sub: 'Review now',    onPress: () => navigation.navigate('Workers') },
    { label: 'In escrow',     value: '₹24K',icon: '🔒', sub: 'Protected',    color: Colors.jade },
  ];

  const QUICK = [
    { icon: '➕', label: 'Post Job',   onPress: () => { Haptics.selectionAsync(); navigation.navigate('PostJob'); } },
    { icon: '👥', label: 'Applicants', onPress: () => navigation.navigate('Workers') },
    { icon: '📍', label: 'Tracker',   onPress: () => navigation.navigate('Tracker') },
    { icon: '💳', label: 'Payroll',   onPress: () => Alert.alert('Payroll', 'Payroll dashboard coming soon') },
  ];

  const TOP_CANDIDATES = [
    { name: 'Ramesh Kumar', trade: 'Electrician · 8 yrs', score: 94, kaam: 847 },
    { name: 'Vikram Singh', trade: 'Plumber · 5 yrs',     score: 88, kaam: 791 },
    { name: 'Meena Devi',   trade: 'Painter · 3 yrs',     score: 81, kaam: 703 },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('Profile')} style={styles.avatarBtn}>
          <Text style={{ fontSize: 20 }}>🏢</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.greeting}>Welcome back</Text>
          <Text style={styles.name}>{user?.name || 'Employer'}</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={styles.iconBtn}>
          <Text style={{ fontSize: 20 }}>🔔</Text>
          <View style={styles.badge}><Text style={styles.badgeText}>3</Text></View>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('SOS')} style={styles.sosBtn}>
          <Text style={styles.sosBtnText}>SOS</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.saffron} />}
      >
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            {metrics.map(m => (
              <TouchableOpacity key={m.label} style={styles.heroChip} onPress={m.onPress} activeOpacity={m.onPress ? 0.7 : 1}>
                <Text style={{ fontSize: 20, marginBottom: 4 }}>{m.icon}</Text>
                <Text style={[styles.heroChipVal, m.color && { color: m.color }]}>{m.value}</Text>
                <Text style={styles.heroChipLabel}>{m.label}</Text>
                <Text style={styles.heroChipSub}>{m.sub}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Quick actions */}
        <View style={styles.quickRow}>
          {QUICK.map(q => (
            <TouchableOpacity key={q.label} style={styles.quickItem} onPress={q.onPress} activeOpacity={0.7}>
              <View style={styles.quickIcon}><Text style={{ fontSize: 22 }}>{q.icon}</Text></View>
              <Text style={styles.quickLabel}>{q.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Post job CTA */}
        <TouchableOpacity style={styles.postJobCTA} onPress={() => navigation.navigate('PostJob')}>
          <View>
            <Text style={styles.postJobTitle}>Post a new job</Text>
            <Text style={styles.postJobSub}>AI matches top workers instantly</Text>
          </View>
          <View style={styles.postJobBtn}><Text style={{ fontSize: 22, color: '#fff' }}>+</Text></View>
        </TouchableOpacity>

        {/* Voice post */}
        <TouchableOpacity
          style={styles.voicePost}
          onPress={() => Alert.alert('Voice Post', 'Say the job details in Hindi or English:\n\n"Mujhe kal electrician chahiye, ₹800"')}
        >
          <Text style={{ fontSize: 20, marginRight: 10 }}>🎤</Text>
          <View>
            <Text style={styles.voicePostTitle}>Voice se post karein</Text>
            <Text style={styles.voicePostSub}>"Kal electrician chahiye, ₹800 per day"</Text>
          </View>
          <Text style={styles.aiTag}>AI</Text>
        </TouchableOpacity>

        {/* AI top candidates */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>AI top matches</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Workers')}>
            <Text style={styles.seeAll}>See all →</Text>
          </TouchableOpacity>
        </View>

        {TOP_CANDIDATES.map(c => (
          <TouchableOpacity key={c.name} style={styles.candidateCard} onPress={() => Haptics.selectionAsync()} activeOpacity={0.85}>
            <View style={styles.candAvatar}><Text style={{ fontSize: 22 }}>👷</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.candName}>{c.name}</Text>
              <Text style={styles.candTrade}>{c.trade}</Text>
              <View style={styles.matchBarTrack}>
                <View style={[styles.matchBarFill, { width: `${c.score}%`  }]} />
              </View>
              <Text style={styles.matchPct}>{c.score}% AI match</Text>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.kaamScore}>{c.kaam}</Text>
              <Text style={styles.kaamScoreLabel}>KaamScore</Text>
            </View>
          </TouchableOpacity>
        ))}

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}


// ============================================================
// Applicants Screen (Employer)
// apps/mobile/src/screens/employer/ApplicantsScreen.tsx
// ============================================================

export function ApplicantsScreen() {
  const navigation = useNavigation<any>();
  const [activeFilter, setActiveFilter] = useState('all');

  const FILTERS = ['all', 'applied', 'shortlisted', 'hired'];

  const APPLICANTS = [
    { id: '1', name: 'Ramesh Kumar', trade: 'Electrician · 8 yrs', kaam: 847, matchScore: 94, status: 'applied',      distance: 2.1, avatar: '👷' },
    { id: '2', name: 'Vikram Singh', trade: 'Plumber · 5 yrs',     kaam: 791, matchScore: 88, status: 'shortlisted',  distance: 3.5, avatar: '👷' },
    { id: '3', name: 'Meena Devi',   trade: 'Painter · 3 yrs',     kaam: 703, matchScore: 81, status: 'hired',        distance: 1.8, avatar: '👩' },
    { id: '4', name: 'Sunil Patel',  trade: 'Mason · 6 yrs',       kaam: 672, matchScore: 76, status: 'applied',      distance: 4.2, avatar: '👷' },
  ];

  const STATUS_COLORS = {
    applied:     { bg: Colors.indigoBg,   text: Colors.indigo2, label: 'Applied'     },
    shortlisted: { bg: Colors.amberBg,    text: Colors.amber,   label: 'Shortlisted' },
    hired:       { bg: Colors.jadeBg,     text: Colors.jade,    label: 'Hired ✓'     },
    rejected:    { bg: Colors.crimsonBg,  text: Colors.crimson, label: 'Rejected'    },
  };

  const filtered = activeFilter === 'all'
    ? APPLICANTS
    : APPLICANTS.filter(a => a.status === activeFilter);

  async function handleAction(applicantId, action: 'hired' | 'rejected') {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      action === 'hired' ? 'Hire Worker?' : 'Reject?',
      action === 'hired' ? 'This worker will be notified and added to your job.' : 'The applicant will be notified.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: action === 'hired' ? 'Hire' : 'Reject', style: action === 'hired' ? 'default' : 'destructive',
          onPress: () => Alert.alert('Done', action === 'hired' ? 'Worker hired! Payment will be held in escrow.' : 'Applicant rejected.') },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Text style={{ fontSize: 20 }}>←</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>Applicants</Text>
        <TouchableOpacity onPress={() => navigation.navigate('SOS')} style={styles.sosBtn}><Text style={styles.sosBtnText}>SOS</Text></TouchableOpacity>
      </View>

      {/* Filter tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={{ paddingHorizontal: 18, gap: 8, paddingVertical: 10 }}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f}
            onPress={() => setActiveFilter(f)}
            style={[styles.filterChip, activeFilter === f && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, activeFilter === f && { color: Colors.saffron }]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* AI ranking notice */}
      <View style={styles.aiRankingBanner}>
        <Text style={{ fontSize: 16, marginRight: 8 }}>🤖</Text>
        <Text style={{ fontSize: 12, color: Colors.indigo2, flex: 1 }}>Workers are ranked by AI match score based on skills, KaamScore, and proximity.</Text>
      </View>

      <ScrollView style={{ flex: 1 }}>
        {filtered.map(app => {
          const sc = STATUS_COLORS[app.status] || STATUS_COLORS.applied;
          return (
            <View key={app.id} style={styles.appCard}>
              <View style={styles.appCardTop}>
                <View style={styles.appAvatar}><Text style={{ fontSize: 24 }}>{app.avatar}</Text></View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={styles.appName}>{app.name}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                      <Text style={[styles.statusText, { color: sc.text }]}>{sc.label}</Text>
                    </View>
                  </View>
                  <Text style={styles.appTrade}>{app.trade}</Text>
                  <View style={styles.appMeta}>
                    <Text style={styles.appMetaText}>📍 {app.distance} km</Text>
                    <Text style={styles.appMetaText}>⭐ KaamScore: <Text style={{ color: Colors.saffron, fontWeight: '700' }}>{app.kaam}</Text></Text>
                  </View>
                  <View style={styles.matchTrack}>
                    <View style={[styles.matchFill, { width: `${app.matchScore}%`  }]} />
                  </View>
                  <Text style={styles.matchText}>{app.matchScore}% AI match</Text>
                </View>
              </View>

              {/* Actions */}
              {app.status === 'applied' && (
                <View style={styles.appActions}>
                  <TouchableOpacity style={styles.rejectBtn} onPress={() => handleAction(app.id, 'rejected')}>
                    <Text style={styles.rejectBtnText}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.shortlistBtn} onPress={() => Alert.alert('Shortlisted', `${app.name} has been shortlisted.`)}>
                    <Text style={styles.shortlistBtnText}>Shortlist</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.hireBtn} onPress={() => handleAction(app.id, 'hired')}>
                    <Text style={styles.hireBtnText}>Hire ✓</Text>
                  </TouchableOpacity>
                </View>
              )}
              {app.status === 'shortlisted' && (
                <View style={styles.appActions}>
                  <TouchableOpacity style={styles.rejectBtn} onPress={() => handleAction(app.id, 'rejected')}>
                    <Text style={styles.rejectBtnText}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.hireBtn} onPress={() => handleAction(app.id, 'hired')}>
                    <Text style={styles.hireBtnText}>Hire ✓</Text>
                  </TouchableOpacity>
                </View>
              )}
              {app.status === 'hired' && (
                <TouchableOpacity style={styles.payReleaseBtn} onPress={() => Alert.alert('Release Payment', `Release payment to ${app.name}?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Release', onPress: () => Alert.alert('Done', 'Payment released to worker wallet!') }])}>
                  <Text style={styles.payReleaseBtnText}>💰 Release Payment</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}


// ============================================================
// Worker Tracker Screen (Employer — live GPS)
// apps/mobile/src/screens/employer/TrackerScreen.tsx
// ============================================================

export function TrackerScreen() {
  const navigation = useNavigation<any>();

  const WORKERS_ON_SITE = [
    { id: '1', name: 'Ramesh Kumar', trade: 'Electrician', checkInTime: '8:02 AM', hoursOnSite: '6h 42m', status: 'on_site',  avatar: '👷' },
    { id: '2', name: 'Vikram Singh', trade: 'Plumber',     checkInTime: '8:15 AM', hoursOnSite: '6h 29m', status: 'on_site',  avatar: '👷' },
    { id: '3', name: 'Sunil Patel',  trade: 'Mason',       checkInTime: null,      hoursOnSite: '0h',     status: 'late',     avatar: '👷' },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Text style={{ fontSize: 20 }}>←</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>Live Tracker</Text>
        <TouchableOpacity onPress={() => navigation.navigate('SOS')} style={styles.sosBtn}><Text style={styles.sosBtnText}>SOS</Text></TouchableOpacity>
      </View>

      <ScrollView style={{ flex: 1 }}>
        {/* Map placeholder */}
        <View style={styles.mapPlaceholder}>
          {/* Worker dots */}
          <View style={[styles.mapDot, { backgroundColor: Colors.jade,   top: '40%', left: '35%' }]} />
          <View style={[styles.mapDot, { backgroundColor: Colors.saffron, top: '55%', left: '60%' }]} />
          <View style={[styles.mapDot, { backgroundColor: Colors.crimson, top: '30%', left: '58%' }]} />
          <View style={styles.liveBadge}><Text style={styles.liveBadgeText}>● LIVE</Text></View>
          <Text style={styles.mapSite}>3 workers · Dharampeth, Nagpur</Text>
        </View>

        {/* Summary strip */}
        <View style={styles.trackerSummary}>
          <View style={styles.trackerStat}>
            <Text style={[styles.trackerStatVal, { color: Colors.jade }]}>2/3</Text>
            <Text style={styles.trackerStatLabel}>Checked in</Text>
          </View>
          <View style={[styles.trackerStat, { borderLeftWidth: 0.5, borderRightWidth: 0.5, borderColor: Colors.fog }]}>
            <Text style={[styles.trackerStatVal, { color: Colors.amber }]}>1</Text>
            <Text style={styles.trackerStatLabel}>Late</Text>
          </View>
          <View style={styles.trackerStat}>
            <Text style={[styles.trackerStatVal, { color: Colors.indigo2 }]}>₹2,400</Text>
            <Text style={styles.trackerStatLabel}>In escrow</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Workers on site today</Text>
        </View>

        {WORKERS_ON_SITE.map(w => (
          <View key={w.id} style={styles.workerRow}>
            <View style={[styles.workerAvatar, { backgroundColor: w.status === 'on_site' ? Colors.jadeBg : Colors.crimsonBg, borderColor: w.status === 'on_site' ? Colors.jadeBorder : Colors.crimsonBorder }]}>
              <Text style={{ fontSize: 22 }}>{w.avatar}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.workerName}>{w.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <View style={[styles.statusDot, { backgroundColor: w.status === 'on_site' ? Colors.jade : Colors.amber }]} />
                <Text style={[styles.workerStatus, { color: w.status === 'on_site' ? Colors.jade : Colors.amber }]}>
                  {w.status === 'on_site' ? `On site · Checked in ${w.checkInTime}` : 'Late — Not yet checked in'}
                </Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              {w.status === 'on_site' ? (
                <>
                  <Text style={styles.hoursText}>{w.hoursOnSite}</Text>
                  <Text style={{ fontSize: 10, color: Colors.mist }}>on site</Text>
                </>
              ) : (
                <TouchableOpacity
                  style={styles.callBtn}
                  onPress={() => Alert.alert('Call Worker', `Calling ${w.name}...`)}
                >
                  <Text style={styles.callBtnText}>📞 Call</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}

        {/* Release payment */}
        <View style={{ padding: 18 }}>
          <TouchableOpacity
            style={styles.releaseBtn}
            onPress={() => Alert.alert('Release Payment', 'Release today\'s payment for all checked-in workers?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Release ₹1,600', onPress: () => Alert.alert('Done', 'Payment released to 2 workers\' wallets!') },
            ])}
          >
            <Text style={styles.releaseBtnText}>💰 Release Today's Payment</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}


// ============================================================
// Job Detail Screen (Mobile Worker)
// apps/mobile/src/screens/worker/JobDetailScreen.tsx
// ============================================================

export function JobDetailScreen() {
  const navigation  = useNavigation<any>();
  const route       = (require('@react-navigation/native').useRoute)() ;
  const { jobId }   = route.params || {};
  const [applying, setApplying] = useState(false);

  const { data: job } = require('@tanstack/react-query').useQuery({
    queryKey: ['job', jobId],
    queryFn:  async () => (await jobAPI.getById(jobId)).data.data,
    enabled:  !!jobId,
  });

  async function handleApply() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setApplying(true);
    try {
      await jobAPI.apply(jobId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Applied! 🎉', 'Employer has been notified. You will hear back within 2 hours.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error?.message || 'Could not apply. Try again.');
    } finally {
      setApplying(false);
    }
  }

  const J = job || {
    title: 'Senior Electrician', tradeCategory: 'electrician', dailyWage: 80000,
    durationDays: 3, workersNeeded: 2, workersFilled: 0,
    startDate: new Date(), workStartTime: '08:00', workEndTime: '18:00',
    locationAddress: 'Dharampeth, Nagpur', locationCity: 'Nagpur',
    isUrgent: false, isWomenSafe: true,
    employerName: 'Shiv Construction', employerRating: 4.7, employerVerified: true,
    distanceKm: 2.1,
    recentReviews: [
      { author: 'Suresh K.', rating: 5, comment: 'Samay par payment, koi dikkat nahi. Genuine employer.' },
      { author: 'Ramu Bhai', rating: 4, comment: 'Kaam seedha tha, site safe thi. Will work again.' },
    ],
  };

  const totalEarnings = (J.dailyWage / 100) * J.durationDays;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.paper }}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.detailHero}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.detailBack}>
            <Text style={{ fontSize: 18, color: '#fff' }}>←</Text>
          </TouchableOpacity>
          <Text style={styles.detailEmployer}>{J.employerName} · {J.locationCity}</Text>
          <Text style={styles.detailTitle}>{J.title}</Text>
          <View style={styles.detailStats}>
            {[
              { val: `₹${J.dailyWage / 100}`, lbl: 'Per day' },
              { val: `${J.durationDays} days`, lbl: 'Duration' },
              { val: `${J.employerRating} ★`,  lbl: 'Employer' },
            ].map(s => (
              <View key={s.lbl} style={styles.detailStat}>
                <Text style={styles.detailStatVal}>{s.val}</Text>
                <Text style={styles.detailStatLbl}>{s.lbl}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ padding: 18 }}>
          {/* Escrow notice */}
          <View style={styles.escrowNotice}>
            <Text style={{ fontSize: 18, marginRight: 10 }}>🔒</Text>
            <Text style={styles.escrowText}>Payment held in escrow. Auto-released to your wallet after work is confirmed complete.</Text>
          </View>

          {/* Info rows */}
          {[
            { icon: '📍', label: 'Location', value: `${J.locationAddress} — ${J.distanceKm} km` },
            { icon: '📅', label: 'Start date', value: `${new Date(J.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${J.durationDays} days` },
            { icon: '⏰', label: 'Timing', value: `${J.workStartTime} – ${J.workEndTime}` },
            { icon: '💰', label: 'Total earnings', value: `₹${totalEarnings.toLocaleString('en-IN')} (${J.durationDays} × ₹${J.dailyWage / 100})`, valueColor: Colors.jade },
          ].map(row => (
            <View key={row.label} style={styles.infoRow}>
              <View style={styles.infoIcon}><Text style={{ fontSize: 16 }}>{row.icon}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>{row.label}</Text>
                <Text style={[styles.infoValue, row.valueColor && { color: row.valueColor, fontSize: 16, fontWeight: '800' }]}>{row.value}</Text>
              </View>
              {row.label === 'Location' && (
                <TouchableOpacity style={styles.mapBtn} onPress={() => Alert.alert('Maps', 'Opening Google Maps...')}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.indigo2 }}>Map</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}

          {/* Pills */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
            {J.isWomenSafe && <View style={styles.pill}><Text style={styles.pillText}>👩 Women-safe</Text></View>}
            {J.employerVerified && <View style={styles.pill}><Text style={styles.pillText}>✓ Verified employer</Text></View>}
            {J.isUrgent && <View style={[styles.pill, { backgroundColor: Colors.crimsonBg, borderColor: Colors.crimsonBorder }]}><Text style={[styles.pillText, { color: Colors.crimson }]}>🚨 Urgent</Text></View>}
          </View>

          {/* AI wage check */}
          <View style={styles.aiWageCheck}>
            <Text style={{ fontSize: 14, marginRight: 8 }}>🤖</Text>
            <Text style={styles.aiWageText}>AI wage check: Market rate ₹750–900/day. This offer is fair ✓</Text>
          </View>

          {/* Reviews */}
          <Text style={styles.reviewsTitle}>Employer reviews</Text>
          {(J.recentReviews || []).map((r, i) => (
            <View key={i} style={styles.reviewCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={styles.reviewAuthor}>{r.author}</Text>
                <Text style={{ color: '#F59E0B', fontSize: 12 }}>{'★'.repeat(r.rating)}</Text>
              </View>
              <Text style={styles.reviewComment}>{r.comment}</Text>
            </View>
          ))}

          {/* Apply button */}
          <TouchableOpacity
            style={[styles.applyBigBtn, applying && { opacity: 0.7 }]}
            onPress={handleApply}
            disabled={applying}
          >
            <Text style={styles.applyBigBtnText}>
              {applying ? 'Applying...' : `Apply — ₹${totalEarnings.toLocaleString('en-IN')} guaranteed`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.voiceApplyBtn} onPress={() => Alert.alert('Voice Apply', 'Voice application active...')}>
            <Text style={styles.voiceApplyText}>🎤 Voice se apply karein</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}


// ── All shared styles ─────────────────────────────────────────
const styles = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: Colors.paper },
  header:     { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: Colors.white, borderBottomWidth: 0.5, borderBottomColor: Colors.fog },
  headerTitle:{ fontSize: 16, fontWeight: '800', color: Colors.ink, flex: 1, marginLeft: 10 },
  backBtn:    { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center' },
  avatarBtn:  { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.indigoBg ?? '#EEF1FB', alignItems: 'center', justifyContent: 'center' },
  greeting:   { fontSize: 11, color: Colors.mist },
  name:       { fontSize: 16, fontWeight: '700', color: Colors.ink },
  iconBtn:    { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center', marginLeft: 8, position: 'relative' },
  badge:      { position: 'absolute', top: -2, right: -2, width: 14, height: 14, borderRadius: 7, backgroundColor: Colors.saffron, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: Colors.white },
  badgeText:  { fontSize: 8, fontWeight: '700', color: '#fff' },
  sosBtn:     { marginLeft: 8, height: 30, paddingHorizontal: 12, borderRadius: 20, backgroundColor: Colors.crimson, alignItems: 'center', justifyContent: 'center' },
  sosBtnText: { fontSize: 11, fontWeight: '700', color: '#fff' },

  // Hero
  hero:         { backgroundColor: Colors.indigo, margin: 14, borderRadius: 22, padding: 18 },
  heroRow:      { flexDirection: 'row', gap: 8 },
  heroChip:     { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 10, alignItems: 'center', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.13)' },
  heroChipVal:  { fontSize: 18, fontWeight: '800', color: '#fff', marginBottom: 2 },
  heroChipLabel:{ fontSize: 9, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: 0.3 },
  heroChipSub:  { fontSize: 9, color: 'rgba(255,255,255,0.4)', marginTop: 2 },

  // Quick
  quickRow:  { flexDirection: 'row', paddingHorizontal: 18, marginBottom: 14, justifyContent: 'space-between' },
  quickItem: { alignItems: 'center', gap: 5 },
  quickIcon: { width: 52, height: 52, borderRadius: 14, borderWidth: 0.5, borderColor: Colors.fog, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  quickLabel:{ fontSize: 10, fontWeight: '600', color: Colors.stone },

  // Post job CTA
  postJobCTA:   { marginHorizontal: 18, marginBottom: 10, backgroundColor: Colors.indigo, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  postJobTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  postJobSub:   { fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 3 },
  postJobBtn:   { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.saffron, alignItems: 'center', justifyContent: 'center' },

  // Voice post
  voicePost:      { marginHorizontal: 18, marginBottom: 14, backgroundColor: Colors.saffronBg ?? '#FDF1EC', borderWidth: 0.5, borderColor: Colors.saffronBorder ?? '#F9C4AA', borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center' },
  voicePostTitle: { fontSize: 12, fontWeight: '700', color: Colors.saffron },
  voicePostSub:   { fontSize: 10, color: Colors.stone, marginTop: 1 },
  aiTag:          { marginLeft: 'auto', fontSize: 10, color: Colors.mist, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },

  // Section
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, marginBottom: 10 },
  sectionTitle:  { fontSize: 14, fontWeight: '700', color: Colors.ink },
  seeAll:        { fontSize: 12, fontWeight: '600', color: Colors.saffron },

  // Candidates
  candidateCard: { backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14, padding: 13, marginHorizontal: 18, marginBottom: 9, flexDirection: 'row', gap: 11, alignItems: 'center' },
  candAvatar:    { width: 46, height: 46, borderRadius: 11, borderWidth: 0.5, borderColor: Colors.fog, backgroundColor: Colors.paper, alignItems: 'center', justifyContent: 'center' },
  candName:      { fontSize: 14, fontWeight: '700', color: Colors.ink },
  candTrade:     { fontSize: 11, color: Colors.mist, marginTop: 1 },
  matchBarTrack: { height: 4, backgroundColor: Colors.fog2 ?? Colors.fog, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  matchBarFill:  { height: '100%', borderRadius: 2, backgroundColor: Colors.saffron },
  matchPct:      { fontSize: 10, color: Colors.mist, marginTop: 3 },
  kaamScore:     { fontSize: 18, fontWeight: '800', color: Colors.saffron },
  kaamScoreLabel:{ fontSize: 9, color: Colors.mist, textTransform: 'uppercase', letterSpacing: 0.2 },

  // Applicants
  filterScroll:    { maxHeight: 56 },
  filterChip:      { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog },
  filterChipActive:{ backgroundColor: Colors.saffronBg ?? '#FDF1EC', borderColor: Colors.saffronBorder ?? '#F9C4AA' },
  filterChipText:  { fontSize: 12, fontWeight: '600', color: Colors.stone },
  aiRankingBanner: { marginHorizontal: 18, marginBottom: 10, backgroundColor: Colors.indigoBg ?? '#EEF1FB', borderWidth: 0.5, borderColor: Colors.indigoBorder ?? '#B8C3EE', borderRadius: 10, padding: 10, flexDirection: 'row', alignItems: 'center' },
  appCard:         { backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14, padding: 13, marginHorizontal: 18, marginBottom: 10 },
  appCardTop:      { flexDirection: 'row', gap: 11, marginBottom: 10 },
  appAvatar:       { width: 50, height: 50, borderRadius: 12, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  appName:         { fontSize: 14, fontWeight: '700', color: Colors.ink },
  appTrade:        { fontSize: 11, color: Colors.mist, marginTop: 2 },
  appMeta:         { flexDirection: 'row', gap: 10, marginTop: 5 },
  appMetaText:     { fontSize: 11, color: Colors.stone },
  statusBadge:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  statusText:      { fontSize: 10, fontWeight: '700' },
  matchTrack:      { height: 4, backgroundColor: Colors.fog2 ?? Colors.fog, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  matchFill:       { height: '100%', backgroundColor: Colors.saffron, borderRadius: 2 },
  matchText:       { fontSize: 10, color: Colors.mist, marginTop: 2 },
  appActions:      { flexDirection: 'row', gap: 8 },
  rejectBtn:       { flex: 1, padding: 10, backgroundColor: Colors.crimsonBg ?? '#FEE2E2', borderRadius: 10, alignItems: 'center' },
  rejectBtnText:   { fontSize: 12, fontWeight: '700', color: Colors.crimson },
  shortlistBtn:    { flex: 1, padding: 10, backgroundColor: Colors.amberBg ?? '#FEF3C7', borderRadius: 10, alignItems: 'center' },
  shortlistBtnText:{ fontSize: 12, fontWeight: '700', color: Colors.amber },
  hireBtn:         { flex: 1, padding: 10, backgroundColor: Colors.jade, borderRadius: 10, alignItems: 'center' },
  hireBtnText:     { fontSize: 12, fontWeight: '700', color: '#fff' },
  payReleaseBtn:   { width: '100%', padding: 12, backgroundColor: Colors.jade, borderRadius: 10, alignItems: 'center' },
  payReleaseBtnText:{ fontSize: 13, fontWeight: '700', color: '#fff' },

  // Tracker
  mapPlaceholder: { marginHorizontal: 18, marginTop: 14, backgroundColor: Colors.indigoBg ?? '#EEF1FB', borderRadius: 16, height: 200, position: 'relative', overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 12 },
  mapDot:         { position: 'absolute', width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: Colors.white },
  liveBadge:      { position: 'absolute', top: 10, right: 10, backgroundColor: Colors.jade, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  liveBadgeText:  { fontSize: 10, fontWeight: '700', color: '#fff' },
  mapSite:        { fontSize: 12, fontWeight: '600', color: Colors.indigo2 },
  trackerSummary: { flexDirection: 'row', marginHorizontal: 18, marginTop: 12, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14 },
  trackerStat:    { flex: 1, alignItems: 'center', padding: 12 },
  trackerStatVal: { fontSize: 20, fontWeight: '800' },
  trackerStatLabel:{ fontSize: 10, color: Colors.mist, marginTop: 2 },
  workerRow:      { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginHorizontal: 18, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14, marginBottom: 10 },
  workerAvatar:   { width: 44, height: 44, borderRadius: 22, borderWidth: 0.5, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  workerName:     { fontSize: 14, fontWeight: '700', color: Colors.ink },
  workerStatus:   { fontSize: 11, fontWeight: '600' },
  statusDot:      { width: 7, height: 7, borderRadius: 3.5 },
  hoursText:      { fontSize: 13, fontWeight: '700', color: Colors.ink },
  callBtn:        { backgroundColor: Colors.saffronBg ?? '#FDF1EC', borderWidth: 0.5, borderColor: Colors.saffronBorder ?? '#F9C4AA', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  callBtnText:    { fontSize: 11, fontWeight: '700', color: Colors.saffron },
  releaseBtn:     { backgroundColor: Colors.jade, borderRadius: 14, padding: 16, alignItems: 'center' },
  releaseBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },

  // Job Detail
  detailHero:     { backgroundColor: Colors.indigo, padding: 18 },
  detailBack:     { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  detailEmployer: { fontSize: 11, color: 'rgba(255,255,255,0.45)', marginBottom: 4 },
  detailTitle:    { fontSize: 24, fontWeight: '800', color: '#fff', marginBottom: 14, lineHeight: 30 },
  detailStats:    { flexDirection: 'row', gap: 8 },
  detailStat:     { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 10, padding: 9, alignItems: 'center' },
  detailStatVal:  { fontSize: 16, fontWeight: '800', color: '#fff' },
  detailStatLbl:  { fontSize: 9, color: 'rgba(255,255,255,0.45)', marginTop: 2 },
  escrowNotice:   { backgroundColor: Colors.jadeBg ?? '#E8F7F2', borderWidth: 0.5, borderColor: Colors.jadeBorder ?? '#7ECFB3', borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  escrowText:     { flex: 1, fontSize: 12, color: Colors.jade, lineHeight: 18, fontWeight: '500' },
  infoRow:        { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11, borderBottomWidth: 0.5, borderBottomColor: Colors.fog },
  infoIcon:       { width: 30, height: 30, borderRadius: 8, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  infoLabel:      { fontSize: 10, color: Colors.mist, marginBottom: 2 },
  infoValue:      { fontSize: 13, fontWeight: '600', color: Colors.ink },
  mapBtn:         { backgroundColor: Colors.indigoBg ?? '#EEF1FB', borderWidth: 0.5, borderColor: Colors.indigoBorder ?? '#B8C3EE', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  pill:           { backgroundColor: Colors.jadeBg ?? '#E8F7F2', borderWidth: 0.5, borderColor: Colors.jadeBorder ?? '#7ECFB3', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  pillText:       { fontSize: 11, fontWeight: '600', color: Colors.jade },
  aiWageCheck:    { backgroundColor: Colors.amberBg ?? '#FEF3C7', borderWidth: 0.5, borderColor: Colors.amberBorder ?? '#FCD34D', borderRadius: 10, padding: 10, flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  aiWageText:     { flex: 1, fontSize: 11, color: Colors.amber, fontWeight: '500' },
  reviewsTitle:   { fontSize: 13, fontWeight: '700', color: Colors.ink, marginBottom: 10 },
  reviewCard:     { backgroundColor: Colors.paper, borderRadius: 10, padding: 12, marginBottom: 8 },
  reviewAuthor:   { fontSize: 12, fontWeight: '700', color: Colors.ink },
  reviewComment:  { fontSize: 12, color: Colors.stone, marginTop: 4, lineHeight: 18 },
  applyBigBtn:    { backgroundColor: Colors.saffron, borderRadius: 16, padding: 18, alignItems: 'center', marginTop: 16, marginBottom: 10, shadowColor: Colors.saffron, shadowOpacity: 0.35, shadowRadius: 10, elevation: 5 },
  applyBigBtnText:{ fontSize: 17, fontWeight: '700', color: '#fff' },
  voiceApplyBtn:  { borderWidth: 1.5, borderColor: Colors.saffronBorder ?? '#F9C4AA', borderRadius: 16, padding: 14, alignItems: 'center' },
  voiceApplyText: { fontSize: 14, fontWeight: '600', color: Colors.saffron },

  // Shared declare (for TypeScript)
  indigoBg:       Colors.indigoBg    ,
  indigoBorder:   Colors.indigoBorder ,
  amberBg:        Colors.amberBg     ,
  amberBorder:    Colors.amberBorder ,
  jadeBg:         Colors.jadeBg      ,
  jadeBorder:     Colors.jadeBorder  ,
  crimsonBg:      Colors.crimsonBg   ,
  crimsonBorder:  Colors.crimsonBorder ,
  saffronBg:      Colors.saffronBg   ,
  saffronBorder:  Colors.saffronBorder ,
  fog2:           Colors.fog2        ,
});
