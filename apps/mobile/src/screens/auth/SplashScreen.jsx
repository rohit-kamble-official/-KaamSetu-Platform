// ============================================================
// KaamSetu — Mobile Auth Screens
// apps/mobile/src/screens/auth/
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, TextInput,
  Animated, Dimensions, Alert, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import *  from 'expo-haptics';
import { useAuthStore } from '../../store/auth.store';
import { Colors } from '../../theme/colors';

const { width } = Dimensions.get('window');

// ============================================================
// SPLASH SCREEN
// ============================================================
export default function SplashScreen() {
  const navigation = useNavigation<any>();
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 5,   useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => navigation.replace('Language'), 2500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <LinearGradient colors={[Colors.indigo, '#1D4ED8', '#2D3F8F']} style={styles.splashContainer}>
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ opacity: fadeAnim, transform: [{ scale: scaleAnim }], alignItems: 'center' }}>
          {/* Logo */}
          <View style={styles.splashLogoBox}>
            <Text style={{ fontSize: 56, color: 'rgba(255,255,255,0.7)' }}>👷</Text>
          </View>
          <Text style={styles.splashLogo}>Kaam<Text style={{ color: Colors.saffron }}>Setu</Text></Text>

          <Animated.View style={{ transform: [{ translateY: slideAnim }], opacity: fadeAnim }}>
            <Text style={styles.splashTagline}>Kaam Dhundo. Kaam Do.</Text>
            <Text style={styles.splashTagline}>Saath Mein Badho. 🤝</Text>
          </Animated.View>
        </Animated.View>

        <Animated.View style={{ position: 'absolute', bottom: 60, opacity: fadeAnim }}>
          <Text style={styles.splashSub}>India's Workforce Operating System</Text>
          <View style={styles.dots}>
            {[0, 1, 2].map(i => (
              <Animated.View key={i} style={[styles.dot, i === 1 && { opacity: 0.5 }]} />
            ))}
          </View>
        </Animated.View>
      </SafeAreaView>
    </LinearGradient>
  );
}

// ============================================================
// LANGUAGE SELECTION SCREEN
// ============================================================
const LANGUAGES = [
  { code: 'hi', native: 'हिंदी',   english: 'Hindi'   },
  { code: 'mr', native: 'मराठी',   english: 'Marathi'  },
  { code: 'en', native: 'English', english: 'English'  },
  { code: 'ta', native: 'தமிழ்',   english: 'Tamil'    },
  { code: 'te', native: 'తెలుగు',  english: 'Telugu'   },
  { code: 'bn', native: 'বাংলা',   english: 'Bengali'  },
  { code: 'kn', native: 'ಕನ್ನಡ',  english: 'Kannada'  },
  { code: 'gu', native: 'ગુજરાતી', english: 'Gujarati' },
  { code: 'pa', native: 'ਪੰਜਾਬੀ',  english: 'Punjabi'  },
];

export function LanguageScreen() {
  const navigation = useNavigation<any>();
  const [selected, setSelected] = useState('hi');

  function handleSelect(lang) {
    setSelected(lang);
    Haptics.selectionAsync();
  }

  function handleContinue() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('Phone', { language: selected });
  }

  return (
    <LinearGradient colors={[Colors.indigo, '#1D4ED8']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, padding: 22 }}>
          {/* Logo */}
          <View style={{ alignItems: 'center', marginBottom: 28 }}>
            <Text style={styles.splashLogo}>Kaam<Text style={{ color: Colors.saffron }}>Setu</Text></Text>
            <Text style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginTop: 4 }}>Digitizing India's Labour Chowk</Text>
          </View>

          {/* Language card */}
          <View style={styles.langCard}>
            <Text style={styles.langTitle}>भाषा चुनें — Choose language</Text>
            <View style={styles.langGrid}>
              {LANGUAGES.map(lang => (
                <TouchableOpacity
                  key={lang.code}
                  style={[styles.langBtn, selected === lang.code && styles.langBtnSelected]}
                  onPress={() => handleSelect(lang.code)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.langNative, selected === lang.code && { color: Colors.saffron }]}>
                    {lang.native}
                  </Text>
                  <Text style={[styles.langEnglish, selected === lang.code && { color: Colors.saffron }]}>
                    {lang.english}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.primaryBtn} onPress={handleContinue}>
              <Text style={styles.primaryBtnText}>आगे बढ़ें →</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.ghostBtn}
              onPress={() => Alert.alert('Missed Call', 'Call 1800-KaamSetu (Toll free)\nWe will call you back and register via IVR')}
            >
              <Text style={styles.ghostBtnText}>📞 Missed Call से Login करें</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

// ============================================================
// PHONE NUMBER SCREEN
// ============================================================
export function PhoneScreen() {
  const navigation  = useNavigation<any>();
  const { sendOTP } = useAuthStore();
  const route       = (useNavigation )().getState?.()?.routes?.slice(-1)[0];
  const language: Language = route?.params?.language || 'hi';

  const [phone,   setPhone]   = useState('');
  const [role,    setRole]    = useState('worker');
  const [loading, setLoading] = useState(false);

  const PLACEHOLDERS = {
    hi: '98765 43210', mr: '98765 43210', en: '98765 43210',
    ta: '98765 43210', te: '98765 43210', bn: '98765 43210',
    kn: '98765 43210', gu: '98765 43210', pa: '98765 43210',
  };

  const TITLES = {
    hi: 'अपना नंबर डालें', mr: 'तुमचा नंबर टाका', en: 'Enter your number',
    ta: 'உங்கள் எண்ணை உள்ளிடவும்', te: 'మీ నంబర్ నమోదు చేయండి',
    bn: 'আপনার নম্বর দিন', kn: 'ನಿಮ್ಮ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ',
    gu: 'તમારો નંબર દાખલ કરો', pa: 'ਆਪਣਾ ਨੰਬਰ ਦਰਜ ਕਰੋ',
  };

  const SUBTITLES = {
    hi: 'हम एक OTP भेजेंगे — बिल्कुल free',
    mr: 'आम्ही OTP पाठवू — पूर्णपणे free',
    en: 'We will send you a free OTP',
    ta: 'நாங்கள் ஒரு OTP அனுப்புவோம் — இலவசம்',
    te: 'మేము ఒక OTP పంపుతాము — ఉచితం',
    bn: 'আমরা একটি OTP পাঠাব — সম্পূর্ণ বিনামূল্যে',
    kn: 'ನಾವು OTP ಕಳುಹಿಸುತ್ತೇವೆ — ಉಚಿತ',
    gu: 'અમે OTP મોકલીશું — સম્પૂર્ણ મફત',
    pa: 'ਅਸੀਂ OTP ਭੇਜਾਂਗੇ — ਬਿਲਕੁਲ ਮੁਫ਼ਤ',
  };

  async function handleSend() {
    if (phone.length !== 10) {
      return Alert.alert('Invalid number', 'Please enter a valid 10-digit mobile number');
    }
    if (!/^[6-9]/.test(phone)) {
      return Alert.alert('Invalid number', 'Mobile number must start with 6, 7, 8, or 9');
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      await sendOTP(phone, role, language);
      navigation.navigate('OTP', { phone, role, language });
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to send OTP. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.authSafe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          {/* Progress dots */}
          <View style={styles.stepDots}>
            <View style={styles.stepDotActive} />
            <View style={styles.stepDotInactive} />
            <View style={styles.stepDotInactive} />
          </View>

          {/* Icon */}
          <View style={styles.authIconWrap}>
            <Text style={{ fontSize: 42, color: Colors.saffron }}>📱</Text>
          </View>

          <Text style={styles.authTitle}>{TITLES[language]}</Text>
          <Text style={styles.authSub}>{SUBTITLES[language]}</Text>

          {/* Role selector */}
          <View style={styles.roleSelector}>
            {(['worker', 'employer'] ).map(r => (
              <TouchableOpacity
                key={r}
                style={[styles.roleBtn, role === r && styles.roleBtnActive]}
                onPress={() => { setRole(r); Haptics.selectionAsync(); }}
              >
                <Text style={{ fontSize: 18, marginBottom: 3 }}>{r === 'worker' ? '👷' : '🏢'}</Text>
                <Text style={[styles.roleBtnText, role === r && { color: Colors.saffron }]}>
                  {r === 'worker' ? 'Worker' : 'Employer'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Phone input */}
          <View style={styles.phoneRow}>
            <View style={styles.countryCode}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: Colors.ink }}>🇮🇳 +91</Text>
            </View>
            <TextInput
              style={styles.phoneInput}
              value={phone}
              onChangeText={t => setPhone(t.replace(/\D/g, '').slice(0, 10))}
              placeholder={PLACEHOLDERS[language]}
              placeholderTextColor={Colors.mist}
              keyboardType="number-pad"
              maxLength={10}
              autoFocus
            />
          </View>

          {loading ? (
            <ActivityIndicator color={Colors.saffron} size="large" style={{ marginTop: 20 }} />
          ) : (
            <TouchableOpacity
              style={[styles.primaryBtn, phone.length !== 10 && { opacity: 0.5 }]}
              onPress={handleSend}
              disabled={phone.length !== 10}
            >
              <Text style={styles.primaryBtnText}>OTP भेजें →</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.termsText}>
            By continuing you agree to our{' '}
            <Text style={{ color: Colors.saffron, fontWeight: '600' }}>Privacy Policy</Text>
            {' '}and{' '}
            <Text style={{ color: Colors.saffron, fontWeight: '600' }}>Terms of Service</Text>
          </Text>

          {/* Missed call option */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>या / OR</Text>
            <View style={styles.dividerLine} />
          </View>
          <TouchableOpacity
            style={styles.missedCallBtn}
            onPress={() => Alert.alert('Missed Call Login', '📞 Call 1800-KaamSetu\n\nWe will call you back and help you register over the phone. No data required!')}
          >
            <Text style={styles.missedCallText}>📞 Missed Call से Register करें</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ============================================================
// OTP VERIFICATION SCREEN
// ============================================================
export function OTPScreen() {
  const navigation   = useNavigation<any>();
  const { verifyOTP } = useAuthStore();

  // Get params
  const routeRef = useRef(null);
  const phone    = routeRef.current?.params?.phone    || '9876543210';
  const role     = routeRef.current?.params?.role     || 'worker';
  const language: Language = routeRef.current?.params?.language || 'hi';

  const [otp,       setOtp]       = useState(['', '', '', '', '', '']);
  const [loading,   setLoading]   = useState(false);
  const [countdown, setCountdown] = useState(120);
  const [canResend, setCanResend] = useState(false);
  const inputRefs = useRef([]);

  // Countdown timer
  useEffect(() => {
    if (countdown <= 0) { setCanResend(true); return; }
    const t = setInterval(() => setCountdown(c => c - 1), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  function handleOTPChange(text, idx) {
    const digit = text.replace(/\D/g, '').slice(-1);
    const newOtp = [...otp];
    newOtp[idx] = digit;
    setOtp(newOtp);
    Haptics.selectionAsync();

    if (digit && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }

    // Auto-submit when all filled
    if (digit && idx === 5) {
      const full = newOtp.join('');
      if (full.length === 6) handleVerify(full);
    }
  }

  function handleKeyPress(e, idx) {
    if (e.nativeEvent.key === 'Backspace' && !otp[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  }

  async function handleVerify(code) {
    const otpCode = code || otp.join('');
    if (otpCode.length !== 6) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      await verifyOTP(phone, otpCode);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // Navigation handled by AppNavigator based on auth state
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Invalid OTP', err.message || 'The OTP you entered is incorrect. Please try again.');
      setOtp(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setCountdown(120);
    setCanResend(false);
    setOtp(['', '', '', '', '', '']);
    const { sendOTP } = useAuthStore.getState();
    try {
      await sendOTP(phone, role, language);
      Alert.alert('OTP Resent', 'A new OTP has been sent to your number');
    } catch {
      Alert.alert('Error', 'Could not resend OTP. Try again.');
    }
  }

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <SafeAreaView style={styles.authSafe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1, padding: 22 }}>
          {/* Back button */}
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={{ fontSize: 20 }}>←</Text>
          </TouchableOpacity>

          {/* Step dots */}
          <View style={styles.stepDots}>
            <View style={styles.stepDotInactive} />
            <View style={styles.stepDotActive} />
            <View style={styles.stepDotInactive} />
          </View>

          {/* Icon */}
          <View style={styles.authIconWrap}>
            <Text style={{ fontSize: 42, color: Colors.indigo2 }}>🔐</Text>
          </View>

          <Text style={styles.authTitle}>OTP डालें</Text>
          <Text style={styles.authSub}>+91 {phone.slice(0, 5)} XXXXX पर भेजा गया</Text>

          {/* OTP boxes */}
          <View style={styles.otpRow}>
            {otp.map((digit, idx) => (
              <TextInput
                key={idx}
                ref={ref => { inputRefs.current[idx] = ref; }}
                style={[styles.otpBox, digit && styles.otpBoxFilled]}
                value={digit}
                onChangeText={t => handleOTPChange(t, idx)}
                onKeyPress={e => handleKeyPress(e, idx)}
                keyboardType="number-pad"
                maxLength={1}
                autoFocus={idx === 0}
                selectTextOnFocus
              />
            ))}
          </View>

          {/* Timer */}
          <Text style={styles.timerText}>
            {canResend
              ? 'OTP expired'
              : `OTP expires in ${formatTime(countdown)}`}
          </Text>

          {loading ? (
            <ActivityIndicator color={Colors.saffron} size="large" style={{ marginTop: 20 }} />
          ) : (
            <TouchableOpacity
              style={[styles.primaryBtn, otp.join('').length !== 6 && { opacity: 0.5 }]}
              onPress={() => handleVerify()}
              disabled={otp.join('').length !== 6}
            >
              <Text style={styles.primaryBtnText}>Verify करें ✓</Text>
            </TouchableOpacity>
          )}

          {/* Resend */}
          <View style={styles.resendRow}>
            <Text style={styles.resendText}>OTP नहीं मिला? </Text>
            <TouchableOpacity onPress={handleResend} disabled={!canResend}>
              <Text style={[styles.resendLink, !canResend && { color: Colors.mist }]}>
                {canResend ? 'Resend OTP' : `Resend in ${formatTime(countdown)}`}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Security note */}
          <View style={styles.securityNote}>
            <Text style={{ fontSize: 16, marginRight: 8 }}>🔒</Text>
            <Text style={styles.securityText}>Your OTP is verified securely. We never share it with anyone.</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ============================================================
// ONBOARDING SCREEN (post-login first time)
// ============================================================
export function OnboardingScreen() {
  const navigation = useNavigation<any>();
  const { user }   = useAuthStore();
  const [page, setPage] = useState(0);

  const PAGES = [
    { icon: '🔍', title: 'Find Jobs Nearby', subtitle: 'Aapke 10km mein available jobs dekho. GPS se exact distance milegi.', color: Colors.saffron },
    { icon: '🔒', title: 'Guaranteed Payment', subtitle: 'Payment escrow mein safe rahta hai. Kaam ke baad automatically aapke wallet mein aata hai.', color: Colors.jade },
    { icon: '📱', title: 'Voice Search', subtitle: 'Hindi ya apni bhasha mein bolke job dhundo. Typing zaruri nahi!', color: Colors.indigo2 },
    { icon: '⭐', title: 'Build KaamScore', subtitle: 'Kaam karo, rating paao, aur apna KaamScore badhao. Zyada score = zyada kaam!', color: Colors.amber },
  ];

  const current = PAGES[page];

  function handleNext() {
    if (page < PAGES.length - 1) {
      Haptics.selectionAsync();
      setPage(page + 1);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // Navigate based on role
      if (user?.role === 'employer') {
        navigation.replace('EmployerTabs');
      } else {
        navigation.replace('WorkerTabs');
      }
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.paper }}>
      <View style={{ flex: 1, padding: 24, alignItems: 'center' }}>
        {/* Skip */}
        <TouchableOpacity style={{ alignSelf: 'flex-end' }} onPress={() => navigation.replace(user?.role === 'employer' ? 'EmployerTabs' : 'WorkerTabs')}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: Colors.mist }}>Skip</Text>
        </TouchableOpacity>

        {/* Icon */}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 140, height: 140, borderRadius: 40, backgroundColor: current.color + '15', borderWidth: 1, borderColor: current.color + '30', alignItems: 'center', justifyContent: 'center', marginBottom: 40 }}>
            <Text style={{ fontSize: 64 }}>{current.icon}</Text>
          </View>

          <Text style={{ fontSize: 26, fontWeight: '800', color: Colors.ink, textAlign: 'center', marginBottom: 14, lineHeight: 34 }}>
            {current.title}
          </Text>
          <Text style={{ fontSize: 16, color: Colors.stone, textAlign: 'center', lineHeight: 26 }}>
            {current.subtitle}
          </Text>
        </View>

        {/* Dots */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 24 }}>
          {PAGES.map((_, i) => (
            <View key={i} style={{ height: 6, width: i === page ? 24 : 6, borderRadius: 3, backgroundColor: i === page ? Colors.saffron : Colors.fog2 }} />
          ))}
        </View>

        {/* Next button */}
        <TouchableOpacity
          style={{ width: '100%', backgroundColor: Colors.saffron, borderRadius: 16, padding: 18, alignItems: 'center', shadowColor: Colors.saffron, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6 }}
          onPress={handleNext}
          activeOpacity={0.88}
        >
          <Text style={{ fontSize: 17, fontWeight: '700', color: '#fff' }}>
            {page === PAGES.length - 1 ? '🚀 Start using KaamSetu' : 'Next →'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ── Shared styles ─────────────────────────────────────────────
const styles = StyleSheet.create({
  // Splash
  splashContainer: { flex: 1 },
  splashLogoBox:   { width: 120, height: 120, borderRadius: 34, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  splashLogo:      { fontSize: 44, fontWeight: '800', color: '#fff', letterSpacing: -1 },
  splashTagline:   { fontSize: 15, color: 'rgba(255,255,255,0.55)', textAlign: 'center', marginTop: 4 },
  splashSub:       { fontSize: 13, color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginBottom: 16 },
  dots:            { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot:             { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },

  // Language
  langCard:     { backgroundColor: '#fff', borderRadius: 24, padding: 22 },
  langTitle:    { fontSize: 15, fontWeight: '700', color: Colors.ink, textAlign: 'center', marginBottom: 14 },
  langGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  langBtn:      { width: (width - 44 - 44 - 8) / 2, padding: 14, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center' },
  langBtnSelected: { borderColor: Colors.saffron, backgroundColor: Colors.saffronBg ?? '#FDF1EC' },
  langNative:   { fontSize: 16, fontWeight: '700', color: Colors.ink },
  langEnglish:  { fontSize: 10, color: Colors.mist, marginTop: 2, fontWeight: '500' },

  // Auth shared
  authSafe:     { flex: 1, backgroundColor: Colors.paper },
  stepDots:     { flexDirection: 'row', gap: 6, justifyContent: 'center', marginVertical: 20 },
  stepDotActive: { width: 22, height: 6, borderRadius: 3, backgroundColor: Colors.saffron },
  stepDotInactive: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.fog2 },
  authIconWrap: { width: 90, height: 90, borderRadius: 26, backgroundColor: Colors.saffronBg ?? '#FDF1EC', borderWidth: 0.5, borderColor: Colors.saffronBorder ?? '#F9C4AA', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 22 },
  authTitle:    { fontSize: 24, fontWeight: '800', color: Colors.ink, textAlign: 'center', marginBottom: 8 },
  authSub:      { fontSize: 14, color: Colors.stone, textAlign: 'center', lineHeight: 22, marginBottom: 24 },

  // Role selector
  roleSelector: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  roleBtn:      { flex: 1, padding: 14, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center' },
  roleBtnActive: { borderColor: Colors.saffron, backgroundColor: Colors.saffronBg ?? '#FDF1EC' },
  roleBtnText:  { fontSize: 13, fontWeight: '700', color: Colors.ink, marginTop: 2 },

  // Phone input
  phoneRow:    { flexDirection: 'row', gap: 10, marginBottom: 14 },
  countryCode: { width: 76, height: 52, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14, backgroundColor: Colors.paper, alignItems: 'center', justifyContent: 'center' },
  phoneInput:  { flex: 1, height: 52, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14, paddingHorizontal: 16, fontSize: 20, fontWeight: '700', color: Colors.ink, backgroundColor: '#fff' },

  // Buttons
  primaryBtn:     { width: '100%', padding: 17, backgroundColor: Colors.saffron, borderRadius: 16, alignItems: 'center', marginBottom: 10, shadowColor: Colors.saffron, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  primaryBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  ghostBtn:       { width: '100%', padding: 15, borderWidth: 1.5, borderColor: Colors.saffronBorder ?? '#F9C4AA', borderRadius: 16, alignItems: 'center' },
  ghostBtnText:   { fontSize: 14, fontWeight: '600', color: Colors.saffron },

  // Terms
  termsText: { fontSize: 12, color: Colors.mist, textAlign: 'center', marginBottom: 16, lineHeight: 18 },

  // Divider
  divider:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  dividerLine: { flex: 1, height: 0.5, backgroundColor: Colors.fog },
  dividerText: { fontSize: 12, color: Colors.mist, fontWeight: '600' },

  // Missed call
  missedCallBtn:  { width: '100%', padding: 14, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center' },
  missedCallText: { fontSize: 14, fontWeight: '600', color: Colors.stone },

  // OTP
  otpRow:     { flexDirection: 'row', gap: 10, justifyContent: 'center', marginBottom: 10 },
  otpBox:     { width: 46, height: 56, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 14, fontSize: 24, fontWeight: '800', textAlign: 'center', color: Colors.ink, backgroundColor: '#fff' },
  otpBoxFilled: { borderColor: Colors.saffron, backgroundColor: Colors.saffronBg ?? '#FDF1EC' },
  timerText:  { fontSize: 13, color: Colors.mist, textAlign: 'center', marginBottom: 18 },
  resendRow:  { flexDirection: 'row', justifyContent: 'center', marginTop: 8, marginBottom: 20 },
  resendText: { fontSize: 13, color: Colors.mist },
  resendLink: { fontSize: 13, fontWeight: '700', color: Colors.saffron },
  securityNote: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.jadeBg ?? '#E8F7F2', borderWidth: 0.5, borderColor: Colors.jadeBorder ?? '#7ECFB3', borderRadius: 12, padding: 12, marginTop: 10 },
  securityText: { flex: 1, fontSize: 12, color: Colors.jade, lineHeight: 18 },
  backBtn:    { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
});

// Extend Colors aliases used in styles
declare module '../../theme/colors' {
  
}
