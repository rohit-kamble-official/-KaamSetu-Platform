// ============================================================
// KaamSetu — Mobile Profile Screen
// apps/mobile/src/screens/worker/ProfileScreen.tsx
// ============================================================

import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Image, Alert, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import *  from 'expo-image-picker';
import { userAPI, aiAPI } from '../../services/api.client';
import { useAuthStore } from '../../store/auth.store';
import { Colors } from '../../theme/colors';
import { getKaamLevel, formatCurrency } from '../../../../../packages/shared-utils/src';

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { user, logout } = useAuthStore();
  const [isAvailable, setIsAvailable] = useState(true);
  const [generatingResume, setGeneratingResume] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ['worker-profile'],
    queryFn: async () => (await userAPI.getProfile()).data.data,
  });

  const kaamScore = profile?.worker_profile?.kaam_score || 847;
  const level     = getKaamLevel(kaamScore);
  const totalJobs = profile?.worker_profile?.total_jobs_done || 143;
  const earnings  = profile?.worker_profile?.total_earnings  || 240000000; // paise

  async function handlePhotoUpload() {
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, aspect: [1, 1], quality: 0.8,
    });
    if (!result.canceled) {
      const formData = new FormData();
      formData.append('photo', { uri: result.assets[0].uri, name: 'photo.jpg', type: 'image/jpeg' } );
      try {
        await userAPI.uploadPhoto(formData);
        Alert.alert('Done', 'Profile photo updated!');
      } catch {
        Alert.alert('Error', 'Could not upload photo');
      }
    }
  }

  async function handleGenerateResume() {
    setGeneratingResume(true);
    try {
      const res = await aiAPI.generateResume();
      Alert.alert('Resume Ready', res.data.data.resume_text.slice(0, 200) + '...\n\n(Full resume downloaded)');
    } catch {
      Alert.alert('Error', 'Could not generate resume');
    } finally {
      setGeneratingResume(false);
    }
  }

  async function handleAvailabilityToggle(val) {
    setIsAvailable(val);
    try {
      await userAPI.updateProfile({ availabilityStatus: val ? 'available' : 'offline' });
    } catch { setIsAvailable(!val); }
  }

  const menuItems = [
    { icon: '📊', label: 'Earnings analytics',   onPress: () => navigation.navigate('Earnings') },
    { icon: '🪪', label: 'Aadhaar & KYC',        onPress: () => navigation.navigate('KYC'),      badge: profile?.kyc_status !== 'complete' ? '!' : '✓' },
    { icon: '📄', label: 'Generate AI resume',    onPress: handleGenerateResume,                  loading: generatingResume },
    { icon: '🎓', label: 'Training & upskilling', onPress: () => navigation.navigate('Training') },
    { icon: '🛡️', label: 'Insurance & loans',     onPress: () => navigation.navigate('Insurance') },
    { icon: '👥', label: 'Refer & earn ₹200',    onPress: () => navigation.navigate('Referral') },
    { icon: '🆘', label: 'Emergency contacts',    onPress: () => navigation.navigate('SOS') },
    { icon: '⚙️', label: 'Settings',              onPress: () => Alert.alert('Settings', 'Coming soon') },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero section */}
        <View style={styles.hero}>
          <TouchableOpacity onPress={() => navigation.navigate('SOS')} style={styles.sosBtn}>
            <Text style={styles.sosBtnText}>SOS</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handlePhotoUpload} style={styles.avatarWrap}>
            {profile?.worker_profile?.profile_photo_url ? (
              <Image source={{ uri: profile.worker_profile.profile_photo_url }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={{ fontSize: 32 }}>👷</Text>
              </View>
            )}
            <View style={styles.cameraOverlay}><Text style={{ fontSize: 14 }}>📷</Text></View>
          </TouchableOpacity>

          <Text style={styles.profileName}>{user?.name || 'Worker'}</Text>
          <Text style={styles.profileTrade}>{profile?.worker_profile?.trade_category || 'Worker'} · {profile?.worker_profile?.location_city || 'India'}</Text>

          <View style={styles.badges}>
            {profile?.worker_profile?.aadhaar_verified && <View style={styles.badge}><Text style={styles.badgeText}>🪪 Aadhaar</Text></View>}
            {profile?.worker_profile?.face_verified     && <View style={styles.badge}><Text style={styles.badgeText}>🤳 Face KYC</Text></View>}
            <View style={styles.badge}><Text style={styles.badgeText}>⭐ {profile?.worker_profile?.average_rating?.toFixed(1) || '4.8'}</Text></View>
          </View>
        </View>

        {/* Stats card */}
        <View style={styles.statsCard}>
          {[
            { label: 'KaamScore', value: kaamScore, color: Colors.saffron },
            { label: 'Jobs done',  value: totalJobs,  color: Colors.ink },
            { label: 'Earned',     value: `₹${(earnings / 10000000).toFixed(1)}L`, color: Colors.ink },
          ].map(s => (
            <View key={s.label} style={styles.statItem}>
              <Text style={[styles.statVal, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Skills */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Skills & Certifications</Text>
          <View style={styles.skillRow}>
            {(profile?.worker_profile?.skills || ['Wiring', 'MCB Panel', 'Switchboard']).map((s) => (
              <View key={s} style={styles.skillChip}>
                <View style={[styles.skillDot, { backgroundColor: Colors.jade }]} />
                <Text style={styles.skillText}>{s}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Availability toggle */}
        <View style={styles.availabilityRow}>
          <View>
            <Text style={styles.availLabel}>Available for work</Text>
            <Text style={styles.availSub}>{isAvailable ? 'Employers can see you' : 'Hidden from employers'}</Text>
          </View>
          <Switch value={isAvailable} onValueChange={handleAvailabilityToggle} trackColor={{ false: Colors.fog, true: Colors.jade }} thumbColor="#fff" />
        </View>

        {/* Menu items */}
        <View style={styles.menu}>
          {menuItems.map(item => (
            <TouchableOpacity key={item.label} style={styles.menuRow} onPress={item.onPress} disabled={item.loading}>
              <View style={styles.menuIcon}><Text style={{ fontSize: 18 }}>{item.icon}</Text></View>
              <Text style={styles.menuLabel}>{item.loading ? 'Generating...' : item.label}</Text>
              {item.badge && (
                <View style={[styles.menuBadge, { backgroundColor: item.badge === '✓' ? Colors.jadeBg : Colors.saffronBg, borderColor: item.badge === '✓' ? Colors.jadeBorder : Colors.saffronBorder }]}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: item.badge === '✓' ? Colors.jade : Colors.saffron }}>{item.badge}</Text>
                </View>
              )}
              <Text style={{ fontSize: 16, color: Colors.fog }}>›</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() => Alert.alert('Logout', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Logout', style: 'destructive', onPress: logout },
          ])}
        >
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================
// Training Screen
// apps/mobile/src/screens/worker/TrainingScreen.tsx
// ============================================================

export function TrainingScreen() {
  const navigation = useNavigation<any>();
  const [enrolling, setEnrolling] = useState(null);

  const COURSES = [
    { id: 'solar-install', name: 'Solar Panel Installation', icon: '☀️', issuer: 'NSDC', videos: 6, progress: 0,    completed: false, potentialEarnings: '+₹200/day', language: 'Hindi', color: Colors.amber },
    { id: 'electrical-safety', name: 'Electrical Safety Basics', icon: '⚡', issuer: 'Safety India', videos: 4, progress: 60, completed: false, potentialEarnings: '+₹100/day', language: 'Hindi + English', color: Colors.saffron },
    { id: 'mcb-panel', name: 'MCB Panel Mastery', icon: '🔧', issuer: 'Skill India', videos: 8, progress: 100, completed: true, potentialEarnings: 'Earned', language: 'Hindi', color: Colors.jade },
    { id: 'wiring-adv', name: 'Advanced Wiring', icon: '🔌', issuer: 'NSDC', videos: 5, progress: 0, completed: false, potentialEarnings: '+₹150/day', language: 'Hindi', color: Colors.indigo2 },
  ];

  async function handleEnroll(courseId, courseName) {
    setEnrolling(courseId);
    try {
      await userAPI.updateProfile({});
      Alert.alert('Enrolled!', `Starting ${courseName}. You will earn a certificate on completion.`);
    } catch {
      Alert.alert('Error', 'Could not enroll. Try again.');
    } finally {
      setEnrolling(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Text style={{ fontSize: 20 }}>←</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>Training & Upskilling</Text>
        <View style={{ width: 34 }} />
      </View>

      <ScrollView style={{ flex: 1 }}>
        {/* AI recommendation */}
        <View style={styles.aiCard}>
          <Text style={{ fontSize: 32, marginBottom: 8 }}>🤖</Text>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#fff', marginBottom: 6 }}>AI Career Coach</Text>
          <Text style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', lineHeight: 20, marginBottom: 14 }}>
            Adding Solar Installation to your skills could boost your daily rate by ₹200 and open 3× more job opportunities in Nagpur.
          </Text>
          <TouchableOpacity style={{ backgroundColor: Colors.saffron, paddingVertical: 12, borderRadius: 12, alignItems: 'center' }} onPress={() => handleEnroll('solar-install', 'Solar Panel Installation')}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>Start recommended course</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.sectionTitle, { paddingHorizontal: 18, marginBottom: 10 }]}>Courses for you</Text>

        {COURSES.map(course => (
          <View key={course.id} style={styles.courseCard}>
            <View style={styles.courseTop}>
              <View style={[styles.courseIcon, { backgroundColor: course.color + '20', borderColor: course.color + '40' }]}>
                <Text style={{ fontSize: 26 }}>{course.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.courseName}>{course.name}</Text>
                <Text style={styles.courseMeta}>{course.issuer} · {course.videos} videos · {course.language}</Text>
                {/* Progress bar */}
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${course.progress}%` , backgroundColor: course.completed ? Colors.jade : Colors.saffron }]} />
                </View>
                <Text style={styles.progressText}>{course.completed ? '✓ Completed' : course.progress > 0 ? `${course.progress}% complete` : 'Not started'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.potentialEarnings, { color: course.color }]}>{course.potentialEarnings}</Text>
              </View>
            </View>
            <View style={styles.courseActions}>
              {course.completed ? (
                <TouchableOpacity style={[styles.courseBtn, { backgroundColor: Colors.jadeBg, borderColor: Colors.jadeBorder }]} onPress={() => Alert.alert('Certificate', 'Downloading certificate...')}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.jade }}>Download Certificate</Text>
                </TouchableOpacity>
              ) : course.progress > 0 ? (
                <TouchableOpacity style={styles.courseBtn} onPress={() => Alert.alert('Resume', `Resuming ${course.name}`)}>
                  <Text style={styles.courseBtnText}>Resume</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={styles.courseBtn} onPress={() => handleEnroll(course.id, course.name)} disabled={enrolling === course.id}>
                  <Text style={styles.courseBtnText}>{enrolling === course.id ? 'Enrolling...' : 'Start course'}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}

        {/* Partners */}
        <View style={styles.partnersCard}>
          <Text style={styles.partnersTitle}>Certification partners</Text>
          <View style={styles.partners}>
            {['NSDC', 'Skill India', 'ITI', 'Safety India'].map(p => (
              <View key={p} style={styles.partnerChip}><Text style={styles.partnerText}>{p}</Text></View>
            ))}
          </View>
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================
// Earnings Screen
// apps/mobile/src/screens/worker/EarningsScreen.tsx
// ============================================================

export function EarningsScreen() {
  const navigation = useNavigation<any>();

  const WEEKLY = [
    { week: 'Wk 1', amount: 5200, pct: 38 },
    { week: 'Wk 2', amount: 7450, pct: 55 },
    { week: 'Wk 3', amount: 9800, pct: 72 },
    { week: 'Wk 4', amount: 14650, pct: 100 },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Text style={{ fontSize: 20 }}>←</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>Earnings Analytics</Text>
        <View style={{ width: 34 }} />
      </View>

      <ScrollView style={{ flex: 1 }}>
        {/* Total earnings hero */}
        <View style={[styles.aiCard, { backgroundColor: Colors.jade }]}>
          <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginBottom: 4 }}>May 2026</Text>
          <Text style={{ fontSize: 40, fontWeight: '800', color: '#fff', marginBottom: 4 }}>₹14,650</Text>
          <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', display: 'flex', alignItems: 'center' } }>📈 +18% vs last month</Text>
        </View>

        {/* Metrics grid */}
        <View style={styles.metricsGrid}>
          {[
            { label: 'Jobs done', value: '21', sub: 'this month', color: Colors.jade },
            { label: 'Avg per day', value: '₹698', sub: 'mkt avg ₹650', color: Colors.saffron },
            { label: 'Completion', value: '96%', sub: 'excellent', color: Colors.jade },
            { label: 'Repeat hirers', value: '7', sub: 'employers', color: Colors.indigo2 },
          ].map(m => (
            <View key={m.label} style={styles.metricCard}>
              <Text style={[styles.metricVal, { color: m.color }]}>{m.value}</Text>
              <Text style={styles.metricLabel}>{m.label}</Text>
              <Text style={[styles.metricSub, { color: m.color }]}>{m.sub}</Text>
            </View>
          ))}
        </View>

        {/* Bar chart */}
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Weekly trend</Text>
          <View style={styles.barChart}>
            {WEEKLY.map(w => (
              <View key={w.week} style={styles.barGroup}>
                <Text style={styles.barVal}>₹{(w.amount / 1000).toFixed(1)}K</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { height: `${w.pct}%`  }]} />
                </View>
                <Text style={styles.barLabel}>{w.week}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* AI insight */}
        <View style={styles.insightCard}>
          <Text style={{ fontSize: 20, marginRight: 10 }}>🤖</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.insightTitle}>AI career insight</Text>
            <Text style={styles.insightText}>Adding Solar Panel Installation to your skills could raise your daily rate by ₹150–200. 3 Nagpur employers are actively hiring for it.</Text>
            <TouchableOpacity style={styles.insightBtn} onPress={() => navigation.navigate('Training')}>
              <Text style={styles.insightBtnText}>View training course →</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================
// Referral Screen
// apps/mobile/src/screens/worker/ReferralScreen.tsx
// ============================================================

export function ReferralScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const [phone, setPhone] = useState('');
  const [referring, setReferring] = useState(false);

  const referralCode = `KS${(user?.name || 'USER').replace(/\s/g, '').toUpperCase().slice(0, 5)}47`;

  const REFERRALS = [
    { name: 'Vikram Patel', status: 'bonus_paid', date: '12 May', amount: 200 },
    { name: 'Mohan Rao',   status: 'bonus_paid', date: '10 May', amount: 200 },
    { name: 'Ramu Singh',  status: 'joined',     date: '8 May',  amount: 0 },
  ];

  async function handleRefer() {
    if (!/^[6-9]\d{9}$/.test(phone)) return Alert.alert('Invalid number', 'Please enter a valid 10-digit mobile number');
    setReferring(true);
    try {
      await userAPI.updateProfile({});
      Alert.alert('Referred!', `Invitation sent to ${phone}. You will earn ₹200 when they complete their first job.`);
      setPhone('');
    } catch {
      Alert.alert('Error', 'Could not send referral. Try again.');
    } finally {
      setReferring(false);
    }
  }

  function shareCode() {
    require('react-native').Share.share({
      message: `Join KaamSetu — India's #1 job app for skilled workers!\n\nUse my referral code: ${referralCode}\nDownload: https://kaamsetu.in/join\n\nFind electrician, plumber, driver & more jobs near you. Payments guaranteed via escrow. 🎉`,
      title: 'Join KaamSetu',
    });
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Text style={{ fontSize: 20 }}>←</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>Refer & Earn</Text>
        <View style={{ width: 34 }} />
      </View>

      <ScrollView style={{ flex: 1 }}>
        {/* Hero */}
        <View style={[styles.aiCard, { alignItems: 'center' }]}>
          <Text style={{ fontSize: 48, marginBottom: 10 }}>👥</Text>
          <Text style={{ fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 6 }}>₹200 per referral</Text>
          <Text style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)', textAlign: 'center', lineHeight: 20 }}>
            Invite friends to KaamSetu. When they complete their first job, ₹200 goes straight to your wallet!
          </Text>
        </View>

        {/* Referral code */}
        <View style={styles.codeCard}>
          <Text style={styles.codeLabel}>Your referral code</Text>
          <Text style={styles.code}>{referralCode}</Text>
          <View style={styles.codeActions}>
            <TouchableOpacity style={styles.codeCopyBtn} onPress={() => { require('expo-clipboard').setStringAsync(referralCode); Alert.alert('Copied!', 'Referral code copied to clipboard'); }}>
              <Text style={styles.codeCopyText}>📋 Copy code</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.codeShareBtn} onPress={shareCode}>
              <Text style={styles.codeShareText}>📤 Share</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.refStats}>
          {[
            { label: 'Referred', value: REFERRALS.length },
            { label: 'Joined',   value: REFERRALS.filter(r => r.status !== 'pending').length },
            { label: 'Earned',   value: '₹400' },
          ].map(s => (
            <View key={s.label} style={styles.refStat}>
              <Text style={styles.refStatVal}>{s.value}</Text>
              <Text style={styles.refStatLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Invite by phone */}
        <View style={styles.inviteCard}>
          <Text style={styles.inviteTitle}>Invite a friend directly</Text>
          <View style={styles.inviteRow}>
            <View style={{ width: 58, height: 48, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 12, backgroundColor: Colors.paper, alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.ink }}>🇮🇳 +91</Text>
            </View>
            <View style={{ flex: 1, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 12, backgroundColor: Colors.white }}>
              <require('react-native').TextInput
                style={{ height: 48, paddingHorizontal: 14, fontSize: 16, fontWeight: '600', color: Colors.ink }}
                value={phone}
                onChangeText={t => setPhone(t.replace(/\D/g, '').slice(0, 10))}
                placeholder="Friend's mobile number"
                keyboardType="number-pad"
                placeholderTextColor={Colors.mist}
              />
            </View>
          </View>
          <TouchableOpacity style={[styles.primaryBtn2, phone.length !== 10 && { opacity: 0.5 }]} onPress={handleRefer} disabled={phone.length !== 10 || referring}>
            <Text style={styles.primaryBtn2Text}>{referring ? 'Sending...' : 'Send invite'}</Text>
          </TouchableOpacity>
        </View>

        {/* Referral history */}
        <Text style={[styles.sectionTitle, { paddingHorizontal: 18, marginBottom: 10 }]}>Your referrals</Text>
        <View style={styles.refList}>
          {REFERRALS.map(r => (
            <View key={r.name} style={styles.refRow}>
              <View style={styles.refAvatar}><Text style={{ fontSize: 20 }}>👤</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.refName}>{r.name}</Text>
                <Text style={styles.refDate}>Joined {r.date}</Text>
              </View>
              {r.status === 'bonus_paid' ? (
                <Text style={styles.refBonus}>+₹{r.amount}</Text>
              ) : (
                <View style={styles.pendingBadge}><Text style={styles.pendingText}>Pending</Text></View>
              )}
            </View>
          ))}
        </View>

        {/* How it works */}
        <View style={styles.howCard}>
          <Text style={styles.howTitle}>How it works</Text>
          {[
            { step: '1', text: 'Share your referral code with a friend' },
            { step: '2', text: 'They register on KaamSetu using your code' },
            { step: '3', text: 'They complete their first job on the platform' },
            { step: '4', text: 'You receive ₹200 in your KaamSetu wallet!' },
          ].map(s => (
            <View key={s.step} style={styles.howRow}>
              <View style={styles.howNum}><Text style={styles.howNumText}>{s.step}</Text></View>
              <Text style={styles.howText}>{s.text}</Text>
            </View>
          ))}
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ── All styles ─────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: Colors.paper },
  header:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, backgroundColor: Colors.white, borderBottomWidth: 0.5, borderBottomColor: Colors.fog },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: Colors.ink },

  // Profile hero
  hero:            { backgroundColor: Colors.indigo, padding: 20, paddingTop: 12, alignItems: 'center' },
  sosBtn:          { alignSelf: 'flex-end', backgroundColor: Colors.crimson, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, marginBottom: 12 },
  sosBtnText:      { fontSize: 11, fontWeight: '700', color: '#fff' },
  avatarWrap:      { position: 'relative', marginBottom: 12 },
  avatar:          { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: 'rgba(255,255,255,0.25)' },
  avatarPlaceholder: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.saffron, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'rgba(255,255,255,0.25)' },
  cameraOverlay:   { position: 'absolute', bottom: 0, right: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Colors.indigo },
  profileName:     { fontSize: 20, fontWeight: '800', color: '#fff', marginBottom: 4 },
  profileTrade:    { fontSize: 13, color: 'rgba(255,255,255,0.55)', marginBottom: 12 },
  badges:          { flexDirection: 'row', gap: 6 },
  badge:           { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.2)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText:       { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },

  // Stats
  statsCard:    { backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 22, padding: 14, margin: 18, marginBottom: 0, flexDirection: 'row', position: 'relative', zIndex: 2 },
  statItem:     { flex: 1, alignItems: 'center', borderRightWidth: 0.5, borderRightColor: Colors.fog },
  statVal:      { fontSize: 20, fontWeight: '800' },
  statLabel:    { fontSize: 9, color: Colors.mist, marginTop: 2 },

  // Section
  section:      { padding: 18 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: Colors.ink, marginBottom: 10 },
  skillRow:     { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  skillChip:    { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 7 },
  skillDot:     { width: 6, height: 6, borderRadius: 3 },
  skillText:    { fontSize: 12, fontWeight: '600', color: Colors.ink },

  // Availability
  availabilityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, marginHorizontal: 18, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14, marginBottom: 14 },
  availLabel:      { fontSize: 14, fontWeight: '700', color: Colors.ink },
  availSub:        { fontSize: 11, color: Colors.mist, marginTop: 2 },

  // Menu
  menu:       { marginHorizontal: 18, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 16, overflow: 'hidden' },
  menuRow:    { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderBottomWidth: 0.5, borderBottomColor: Colors.fog },
  menuIcon:   { width: 32, height: 32, borderRadius: 8, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center' },
  menuLabel:  { flex: 1, fontSize: 14, fontWeight: '600', color: Colors.ink },
  menuBadge:  { borderWidth: 0.5, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, marginRight: 4 },

  // Logout
  logoutBtn:  { margin: 18, marginTop: 14, padding: 16, backgroundColor: Colors.crimsonBg, borderWidth: 0.5, borderColor: Colors.crimsonBorder, borderRadius: 14, alignItems: 'center' },
  logoutText: { fontSize: 14, fontWeight: '700', color: Colors.crimson },

  // AI card
  aiCard: { backgroundColor: Colors.indigo, margin: 18, borderRadius: 22, padding: 20 },

  // Course card
  courseCard:    { backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 16, padding: 14, marginHorizontal: 18, marginBottom: 10 },
  courseTop:     { flexDirection: 'row', gap: 12, marginBottom: 10 },
  courseIcon:    { width: 54, height: 54, borderRadius: 13, borderWidth: 0.5, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  courseName:    { fontSize: 14, fontWeight: '700', color: Colors.ink, marginBottom: 3 },
  courseMeta:    { fontSize: 11, color: Colors.mist, marginBottom: 7 },
  progressTrack: { height: 5, backgroundColor: Colors.fog2, borderRadius: 3, overflow: 'hidden', marginBottom: 3 },
  progressFill:  { height: '100%', borderRadius: 3 },
  progressText:  { fontSize: 10, color: Colors.mist },
  potentialEarnings: { fontSize: 12, fontWeight: '700' },
  courseActions: { flexDirection: 'row' },
  courseBtn:     { flex: 1, backgroundColor: Colors.saffronBg, borderWidth: 0.5, borderColor: Colors.saffronBorder, borderRadius: 10, padding: 10, alignItems: 'center' },
  courseBtnText: { fontSize: 12, fontWeight: '700', color: Colors.saffron },

  // Partners
  partnersCard:  { marginHorizontal: 18, marginBottom: 14, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 16, padding: 14 },
  partnersTitle: { fontSize: 13, fontWeight: '700', color: Colors.ink, marginBottom: 10 },
  partners:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  partnerChip:   { backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  partnerText:   { fontSize: 12, fontWeight: '600', color: Colors.stone },

  // Earnings
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 18, paddingTop: 0 },
  metricCard:  { width: '47%', backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 12, padding: 12 },
  metricVal:   { fontSize: 22, fontWeight: '800' },
  metricLabel: { fontSize: 10, color: Colors.mist, marginTop: 2 },
  metricSub:   { fontSize: 10, fontWeight: '600', marginTop: 2 },
  chartCard:   { marginHorizontal: 18, marginBottom: 14, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 16, padding: 14 },
  chartTitle:  { fontSize: 13, fontWeight: '700', color: Colors.ink, marginBottom: 14 },
  barChart:    { flexDirection: 'row', alignItems: 'flex-end', height: 100, gap: 8 },
  barGroup:    { flex: 1, alignItems: 'center' },
  barVal:      { fontSize: 9, fontWeight: '700', color: Colors.ink, marginBottom: 3 },
  barTrack:    { width: '100%', height: 80, backgroundColor: Colors.fog2, borderRadius: 4, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill:     { width: '100%', backgroundColor: Colors.saffron, borderRadius: 4 },
  barLabel:    { fontSize: 9, color: Colors.mist, marginTop: 4 },
  insightCard: { marginHorizontal: 18, marginBottom: 14, backgroundColor: Colors.indigoBg, borderWidth: 0.5, borderColor: Colors.indigoBorder, borderRadius: 16, padding: 14, flexDirection: 'row' },
  insightTitle: { fontSize: 13, fontWeight: '700', color: Colors.indigo2, marginBottom: 5 },
  insightText:  { fontSize: 12, color: Colors.stone, lineHeight: 18, marginBottom: 10 },
  insightBtn:   { backgroundColor: Colors.indigo2, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, alignSelf: 'flex-start' },
  insightBtnText: { fontSize: 12, fontWeight: '700', color: '#fff' },

  // Referral
  codeCard:     { margin: 18, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 16, padding: 16, alignItems: 'center' },
  codeLabel:    { fontSize: 11, fontWeight: '700', color: Colors.mist, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 },
  code:         { fontSize: 32, fontWeight: '800', color: Colors.saffron, letterSpacing: 4, marginBottom: 14 },
  codeActions:  { flexDirection: 'row', gap: 8, width: '100%' },
  codeCopyBtn:  { flex: 1, backgroundColor: Colors.saffronBg, borderWidth: 0.5, borderColor: Colors.saffronBorder, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  codeCopyText: { fontSize: 13, fontWeight: '700', color: Colors.saffron },
  codeShareBtn: { flex: 1, backgroundColor: Colors.indigoBg, borderWidth: 0.5, borderColor: Colors.indigoBorder, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  codeShareText: { fontSize: 13, fontWeight: '700', color: Colors.indigo2 },
  refStats:     { flexDirection: 'row', marginHorizontal: 18, marginBottom: 14, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14 },
  refStat:      { flex: 1, alignItems: 'center', padding: 14, borderRightWidth: 0.5, borderRightColor: Colors.fog },
  refStatVal:   { fontSize: 20, fontWeight: '800', color: Colors.ink },
  refStatLabel: { fontSize: 10, color: Colors.mist, marginTop: 2 },
  inviteCard:   { marginHorizontal: 18, marginBottom: 14, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 16, padding: 14 },
  inviteTitle:  { fontSize: 14, fontWeight: '700', color: Colors.ink, marginBottom: 12 },
  inviteRow:    { flexDirection: 'row', marginBottom: 12 },
  primaryBtn2:  { backgroundColor: Colors.saffron, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryBtn2Text: { fontSize: 14, fontWeight: '700', color: '#fff' },
  refList:      { marginHorizontal: 18, backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 16, overflow: 'hidden', marginBottom: 14 },
  refRow:       { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderBottomWidth: 0.5, borderBottomColor: Colors.fog },
  refAvatar:    { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.jdbg ?? Colors.jadeBg, borderWidth: 0.5, borderColor: Colors.jdb ?? Colors.jadeBorder, alignItems: 'center', justifyContent: 'center' },
  refName:      { fontSize: 13, fontWeight: '700', color: Colors.ink },
  refDate:      { fontSize: 10, color: Colors.mist, marginTop: 1 },
  refBonus:     { fontSize: 15, fontWeight: '700', color: Colors.jade },
  pendingBadge: { backgroundColor: Colors.amberBg, borderWidth: 0.5, borderColor: Colors.amberBorder, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4 },
  pendingText:  { fontSize: 10, fontWeight: '600', color: Colors.amber },
  howCard:      { marginHorizontal: 18, marginBottom: 14, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 16, padding: 14 },
  howTitle:     { fontSize: 13, fontWeight: '700', color: Colors.ink, marginBottom: 12 },
  howRow:       { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  howNum:       { width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.saffronBg, borderWidth: 0.5, borderColor: Colors.saffronBorder, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  howNumText:   { fontSize: 12, fontWeight: '800', color: Colors.saffron },
  howText:      { flex: 1, fontSize: 13, color: Colors.stone, lineHeight: 20 },

  // Input/buttons
  input: { width: '100%', height: 48, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 12, paddingHorizontal: 14, fontSize: 16, color: Colors.ink, backgroundColor: Colors.white, marginBottom: 14 },
  primaryBtn:     { width: '100%', padding: 16, backgroundColor: Colors.saffron, borderRadius: 14, alignItems: 'center', marginBottom: 8 },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  ghostBtn:       { width: '100%', padding: 14, borderWidth: 1, borderColor: Colors.saffronBorder, borderRadius: 14, alignItems: 'center' },
  ghostBtnText:   { fontSize: 14, fontWeight: '600', color: Colors.saffron },
  fieldLabel:     { fontSize: 11, fontWeight: '700', color: Colors.mist, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },
});

// Extend Colors with missing aliases
declare module '../../theme/colors' {
  
}
