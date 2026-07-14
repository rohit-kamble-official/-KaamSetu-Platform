// ============================================================
// KaamSetu — Worker Home Screen (React Native + Expo)
// apps/mobile/src/screens/worker/HomeScreen.tsx
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, Alert, Animated, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import *  from 'expo-location';
import *  from 'expo-haptics';
import { jobAPI, userAPI } from '../../services/api.client';
import { useAuthStore } from '../../store/auth.store';
import { useSocket } from '../../providers/SocketProvider';
import { Colors } from '../../theme/colors';

const QUICK_ACTIONS = [
  { icon: '🔍', label: 'Find Jobs', screen: 'Jobs' },
  { icon: '💰', label: 'Wallet', screen: 'Wallet' },
  { icon: '📅', label: 'Schedule', screen: 'Schedule' },
  { icon: '💬', label: 'Chat', screen: 'Chat' },
];

export default function WorkerHomeScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { subscribeJobs } = useSocket();

  const [location, setLocation] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [newJobBanner, setNewJobBanner] = useState(null);
  const bannerAnim = useState(new Animated.Value(-60))[0];

  // ── Get location ──────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
    })();
  }, []);

  // ── Nearby jobs ───────────────────────────────────────────
  const { data: jobs, isLoading } = useQuery({
    queryKey: ['nearby-jobs', location?.lat, location?.lng],
    queryFn: async () => {
      const res = await jobAPI.getNearby(location!.lat, location!.lng, { limit: 10 });
      return res.data.data[];
    },
    enabled: !!location,
    staleTime: 60_000,
  });

  // ── Profile/KaamScore ─────────────────────────────────────
  const { data: profile } = useQuery({
    queryKey: ['worker-profile'],
    queryFn: async () => (await userAPI.getProfile()).data.data,
    staleTime: 300_000,
  });

  // ── Subscribe to live job alerts ──────────────────────────
  useEffect(() => {
    if (location) subscribeJobs(location.lat, location.lng, 'all');
  }, [location, subscribeJobs]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e ).detail;
      showBanner(detail.message || 'New job nearby!');
      queryClient.invalidateQueries({ queryKey: ['nearby-jobs'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };
    window?.addEventListener?.('ks:job_match', handler);
    return () => window?.removeEventListener?.('ks:job_match', handler);
  }, [queryClient]);

  function showBanner(msg) {
    setNewJobBanner(msg);
    Animated.spring(bannerAnim, { toValue: 0, useNativeDriver: true }).start();
    setTimeout(() => {
      Animated.timing(bannerAnim, { toValue: -60, duration: 300, useNativeDriver: true }).start(() => setNewJobBanner(null));
    }, 4000);
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['nearby-jobs'] });
    setRefreshing(false);
  }, [queryClient]);

  const score = profile?.kaamScore?.total || 847;
  const wallet = profile?.walletBalance || 425000; // paise

  return (
    <SafeAreaView style={styles.safe}>
      {/* Live job alert banner */}
      {newJobBanner && (
        <Animated.View style={[styles.banner, { transform: [{ translateY: bannerAnim }] }]}>
          <Text style={styles.bannerText}>🔔 {newJobBanner}</Text>
        </Animated.View>
      )}

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('Profile')} style={styles.avatarBtn}>
          <Text style={{ fontSize: 22 }}>👷</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.greeting}>Namaste, {user?.name?.split(' ')[0] || 'Worker'} 🙏</Text>
          <Text style={styles.subGreeting}>Find work near you</Text>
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
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.saffron} />}
      >
        {/* Hero card */}
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            {[
              { label: 'KaamScore', value: String(score), sub: score >= 800 ? 'Expert' : 'Trusted' },
              { label: 'Today', value: '₹650', sub: '1 job left' },
              { label: 'Wallet', value: `₹${(wallet / 100).toLocaleString('en-IN')}`, sub: 'Tap → withdraw', onPress: () => navigation.navigate('Wallet') },
            ].map(chip => (
              <TouchableOpacity key={chip.label} style={styles.heroChip} onPress={chip.onPress} activeOpacity={chip.onPress ? 0.7 : 1}>
                <Text style={styles.heroChipLabel}>{chip.label}</Text>
                <Text style={styles.heroChipVal}>{chip.value}</Text>
                <Text style={styles.heroChipSub}>{chip.sub}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Voice search */}
        <TouchableOpacity
          style={styles.voiceBar}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            Alert.alert('Voice Search', 'Say your job need in Hindi or English\n\n"Kal electrician ka kaam chahiye"');
          }}
          activeOpacity={0.85}
        >
          <View style={styles.micDot}><Text style={{ fontSize: 18, color: '#fff' }}>🎤</Text></View>
          <View>
            <Text style={styles.voiceMain}>Voice search — बोलकर ढूंढें</Text>
            <Text style={styles.voiceSub}>"Kal electrician ka kaam chahiye"</Text>
          </View>
          <Text style={styles.aiTag}>AI</Text>
        </TouchableOpacity>

        {/* Quick actions */}
        <View style={styles.quickRow}>
          {QUICK_ACTIONS.map(action => (
            <TouchableOpacity
              key={action.label}
              style={styles.quickItem}
              onPress={() => {
                Haptics.selectionAsync();
                navigation.navigate(action.screen);
              }}
              activeOpacity={0.7}
            >
              <View style={styles.quickIcon}><Text style={{ fontSize: 22 }}>{action.icon}</Text></View>
              <Text style={styles.quickLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* KaamScore ring */}
        <View style={styles.kaamCard}>
          <View style={styles.kaamRingWrap}>
            {/* SVG ring not natively supported - use progress indicator */}
            <View style={styles.kaamRingOuter}>
              <View style={[styles.kaamRingInner, { borderColor: Colors.saffron }]}>
                <Text style={styles.kaamRingNum}>{score}</Text>
                <Text style={styles.kaamRingLbl}>Score</Text>
              </View>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.kaamTitle}>KaamScore™ breakdown</Text>
            {[
              { label: 'Attendance', pct: 0.92, color: Colors.jade },
              { label: 'Rating', pct: 0.88, color: Colors.saffron },
              { label: 'Punctuality', pct: 0.79, color: Colors.saffron },
              { label: 'Completion', pct: 0.96, color: Colors.jade },
            ].map(bar => (
              <View key={bar.label} style={styles.kaamBarRow}>
                <Text style={styles.kaamBarLabel}>{bar.label}</Text>
                <View style={styles.kaamBarTrack}>
                  <View style={[styles.kaamBarFill, { width: `${bar.pct * 100}%` , backgroundColor: bar.color }]} />
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Nearby jobs */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Nearby jobs</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Jobs')}>
            <Text style={styles.seeAll}>See all →</Text>
          </TouchableOpacity>
        </View>

        {!location && (
          <View style={styles.locationWarn}>
            <Text style={styles.locationWarnText}>📍 Enable GPS to see nearby jobs</Text>
          </View>
        )}

        {isLoading ? (
          [1, 2, 3].map(i => <JobCardSkeleton key={i} />)
        ) : (
          jobs?.slice(0, 5).map(job => (
            <JobCardMobile
              key={job.id}
              job={job }
              onPress={() => navigation.navigate('JobDetail', { jobId: job.id })}
            />
          ))
        )}

        {!isLoading && jobs?.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 36, marginBottom: 10 }}>🔍</Text>
            <Text style={styles.emptyTitle}>No jobs nearby</Text>
            <Text style={styles.emptySub}>Try expanding search radius or change trade</Text>
          </View>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ── JobCard (mobile) ──────────────────────────────────────────
function JobCardMobile({ job, onPress }) {
  const ICONS = {
    electrician: '⚡', plumber: '🔧', painter: '🎨', driver: '🚗',
    welder: '🔥', carpenter: '🪚', mason: '🧱', cleaner: '🧹', other: '💼',
  };

  return (
    <TouchableOpacity style={styles.jobCard} onPress={() => { Haptics.selectionAsync(); onPress(); }} activeOpacity={0.88}>
      <View style={styles.jobCardTop}>
        <View style={styles.jobAvatarWrap}>
          <Text style={{ fontSize: 18 }}>{ICONS[job.tradeCategory] || '💼'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.jobEmployer} numberOfLines={1}>{job.employerName || 'Verified Employer'}</Text>
          <Text style={styles.jobTitle} numberOfLines={1}>{job.title}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.jobWage, job.isUrgent && { color: Colors.crimson }]}>₹{(job.dailyWage / 100).toLocaleString('en-IN')}</Text>
          <Text style={styles.jobWageSub}>/day</Text>
        </View>
      </View>

      {/* Pills */}
      <View style={styles.pillRow}>
        {job.isUrgent && <Pill label="🚨 Urgent" color="crimson" />}
        <Pill label={job.tradeCategory} color="indigo" />
        {job.employerVerified && <Pill label="✓ Verified" color="jade" />}
        {job.distanceKm != null && <Pill label={`📍 ${job.distanceKm.toFixed(1)} km`} color="saffron" />}
        {job.isWomenSafe && <Pill label="👩 Women-safe" color="jade" />}
      </View>

      {/* Footer */}
      <View style={styles.jobCardFooter}>
        <View>
          <Text style={styles.jobMeta}>📅 {new Date(job.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {job.durationDays} day{job.durationDays > 1 ? 's' : ''}</Text>
          <View style={styles.escrowBadge}>
            <Text style={styles.escrowText}>🔒 Escrow protected</Text>
          </View>
        </View>
        <TouchableOpacity
          style={[styles.applyBtn, job.isUrgent && { backgroundColor: Colors.crimson }]}
          onPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); onPress(); }}
        >
          <Text style={styles.applyBtnText}>{job.isUrgent ? 'Urgent!' : 'Apply'}</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

function Pill({ label, color }) {
  const map = {
    indigo: { bg: '#EEF1FB', text: '#2D3F8F' },
    jade: { bg: '#E8F7F2', text: '#0E7F5A' },
    saffron: { bg: '#FDF1EC', text: '#E8470A' },
    crimson: { bg: '#FEE2E2', text: '#B91C1C' },
    amber: { bg: '#FEF3C7', text: '#B45309' },
  };
  const c = map[color];
  return <View style={{ backgroundColor: c.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, marginRight: 5, marginBottom: 5 }}><Text style={{ fontSize: 11, fontWeight: '600', color: c.text }}>{label}</Text></View>;
}

function JobCardSkeleton() {
  return (
    <View style={[styles.jobCard, { opacity: 0.5 }]}>
      <View style={{ height: 16, backgroundColor: '#F1F5F9', borderRadius: 4, marginBottom: 8, width: '60%' }} />
      <View style={{ height: 12, backgroundColor: '#F1F5F9', borderRadius: 4, width: '40%' }} />
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderBottomWidth: 0.5, borderBottomColor: '#CBD5E1' },
  avatarBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FDF1EC', alignItems: 'center', justifyContent: 'center' },
  greeting: { fontSize: 14, fontWeight: '700', color: '#0F172A', fontFamily: Platform.OS === 'ios' ? 'Sora-Bold' : 'sans-serif-medium' },
  subGreeting: { fontSize: 11, color: '#94A3B8', marginTop: 1 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F8FAFC', borderWidth: 0.5, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', marginLeft: 8, position: 'relative' },
  badge: { position: 'absolute', top: -3, right: -3, width: 14, height: 14, borderRadius: 7, backgroundColor: '#E8470A', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#fff' },
  badgeText: { fontSize: 8, fontWeight: '700', color: '#fff' },
  sosBtn: { marginLeft: 8, height: 30, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#B91C1C', alignItems: 'center', justifyContent: 'center' },
  sosBtnText: { fontSize: 11, fontWeight: '700', color: '#fff' },
  scroll: { flex: 1 },
  banner: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100, backgroundColor: '#E8470A', padding: 12, alignItems: 'center' },
  bannerText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  hero: { backgroundColor: '#1C2B6E', margin: 14, borderRadius: 22, padding: 18 },
  heroRow: { flexDirection: 'row', gap: 7 },
  heroChip: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 10, borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.13)' },
  heroChipLabel: { fontSize: 9, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 3 },
  heroChipVal: { fontSize: 17, fontWeight: '800', color: '#fff' },
  heroChipSub: { fontSize: 9, color: 'rgba(255,255,255,0.4)', marginTop: 1 },
  voiceBar: { marginHorizontal: 18, marginBottom: 14, backgroundColor: '#FDF1EC', borderWidth: 0.5, borderColor: '#F9C4AA', borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 11 },
  micDot: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E8470A', alignItems: 'center', justifyContent: 'center' },
  voiceMain: { fontSize: 12, fontWeight: '700', color: '#E8470A' },
  voiceSub: { fontSize: 10, color: '#475569', marginTop: 1 },
  aiTag: { marginLeft: 'auto', fontSize: 10, color: '#94A3B8', backgroundColor: '#fff', borderWidth: 0.5, borderColor: '#CBD5E1', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  quickRow: { flexDirection: 'row', paddingHorizontal: 18, marginBottom: 16, justifyContent: 'space-between' },
  quickItem: { alignItems: 'center', gap: 5 },
  quickIcon: { width: 52, height: 52, borderRadius: 14, borderWidth: 0.5, borderColor: '#CBD5E1', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontSize: 10, fontWeight: '600', color: '#475569' },
  kaamCard: { marginHorizontal: 18, marginBottom: 14, backgroundColor: '#fff', borderWidth: 0.5, borderColor: '#CBD5E1', borderRadius: 16, padding: 15, flexDirection: 'row', gap: 15, alignItems: 'center' },
  kaamRingWrap: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center' },
  kaamRingOuter: { width: 80, height: 80, borderRadius: 40, borderWidth: 7, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  kaamRingInner: { width: 66, height: 66, borderRadius: 33, borderWidth: 7, alignItems: 'center', justifyContent: 'center' },
  kaamRingNum: { fontSize: 19, fontWeight: '800', color: '#E8470A' },
  kaamRingLbl: { fontSize: 8, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.3 },
  kaamTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A', marginBottom: 9 },
  kaamBarRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 5 },
  kaamBarLabel: { fontSize: 10, color: '#94A3B8', width: 60 },
  kaamBarTrack: { flex: 1, height: 5, backgroundColor: '#E2E8F0', borderRadius: 3, overflow: 'hidden' },
  kaamBarFill: { height: '100%', borderRadius: 3 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  seeAll: { fontSize: 12, fontWeight: '600', color: '#E8470A' },
  locationWarn: { marginHorizontal: 18, marginBottom: 12, backgroundColor: '#FEF3C7', borderWidth: 0.5, borderColor: '#FCD34D', borderRadius: 10, padding: 12 },
  locationWarnText: { fontSize: 12, color: '#B45309', fontWeight: '600' },
  jobCard: { backgroundColor: '#fff', borderWidth: 0.5, borderColor: '#CBD5E1', borderRadius: 16, padding: 14, marginHorizontal: 18, marginBottom: 10 },
  jobCardTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 9 },
  jobAvatarWrap: { width: 38, height: 38, borderRadius: 9, borderWidth: 0.5, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  jobEmployer: { fontSize: 10, color: '#94A3B8', marginBottom: 2 },
  jobTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  jobWage: { fontSize: 19, fontWeight: '800', color: '#0E7F5A' },
  jobWageSub: { fontSize: 10, color: '#94A3B8', textAlign: 'right' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 9 },
  jobCardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 9, borderTopWidth: 0.5, borderTopColor: '#E2E8F0' },
  jobMeta: { fontSize: 10, color: '#94A3B8' },
  escrowBadge: { backgroundColor: '#E8F7F2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 5, marginTop: 4, alignSelf: 'flex-start' },
  escrowText: { fontSize: 10, fontWeight: '600', color: '#0E7F5A' },
  applyBtn: { paddingHorizontal: 16, paddingVertical: 9, backgroundColor: '#E8470A', borderRadius: 8 },
  applyBtnText: { fontSize: 12, fontWeight: '700', color: '#fff' },
  emptyState: { alignItems: 'center', padding: 32, marginHorizontal: 18 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#475569' },
  emptySub: { fontSize: 12, color: '#94A3B8', marginTop: 4, textAlign: 'center' },
});
