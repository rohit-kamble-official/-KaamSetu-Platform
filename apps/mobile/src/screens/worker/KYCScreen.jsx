// ============================================================
// KaamSetu — Mobile KYC Screen
// apps/mobile/src/screens/worker/KYCScreen.tsx
// ============================================================

import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Camera } from 'expo-camera';
import *  from 'expo-image-picker';
import *  from 'expo-file-system';
import { kycAPI } from '../../services/api.client';
import { useAuthStore } from '../../store/auth.store';
import { Colors } from '../../theme/colors';


export default function KYCScreen() {
  const navigation = useNavigation<any>();
  const { updateUser } = useAuthStore();

  const [step, setStep] = useState('aadhaar');
  const [loading, setLoading] = useState(false);
  const [aadhaar, setAadhaar] = useState('');
  const [otp, setOtp] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [faceImage, setFaceImage] = useState(null);
  const [hasCameraPermission, setHasCameraPermission] = useState(null);

  const STEPS = [
    { id: 'aadhaar', label: 'Aadhaar', icon: '🪪' },
    { id: 'face',    label: 'Face',    icon: '🤳' },
    { id: 'bank',    label: 'Bank',    icon: '🏦' },
    { id: 'done',    label: 'Done',    icon: '✅' },
  ];

  const currentStepIndex = STEPS.findIndex(s => s.id === step);

  // ── Aadhaar OTP ───────────────────────────────────────────
  async function handleSendAadhaarOTP() {
    if (aadhaar.replace(/\s/g, '').length !== 12) {
      return Alert.alert('Error', 'Please enter a valid 12-digit Aadhaar number');
    }
    setLoading(true);
    try {
      await kycAPI.sendAadhaarOTP(aadhaar.replace(/\s/g, ''));
      setStep('otp');
      Alert.alert('OTP Sent', 'An OTP has been sent to your Aadhaar-linked mobile number');
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error?.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyAadhaarOTP() {
    if (otp.length !== 6) return Alert.alert('Error', 'Please enter the 6-digit OTP');
    setLoading(true);
    try {
      await kycAPI.verifyAadhaar(aadhaar.replace(/\s/g, ''), otp);
      setStep('face');
    } catch (err) {
      Alert.alert('OTP Invalid', err.response?.data?.error?.message || 'Invalid OTP. Try again.');
    } finally {
      setLoading(false);
    }
  }

  // ── Face scan ─────────────────────────────────────────────
  async function openCamera() {
    const { status } = await Camera.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert('Permission required', 'Camera access is needed for face verification');
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setFaceImage(result.assets[0].uri);
      await handleFaceVerify(result.assets[0].base64!);
    }
  }

  async function handleFaceVerify(base64) {
    setLoading(true);
    try {
      await kycAPI.verifyFace(base64);
      setStep('bank');
    } catch (err) {
      Alert.alert('Face Mismatch', err.response?.data?.error?.message || 'Face did not match Aadhaar records. Try again in good lighting.');
      setFaceImage(null);
    } finally {
      setLoading(false);
    }
  }

  // ── Bank verify ───────────────────────────────────────────
  async function handleBankVerify() {
    if (!accountNumber || !ifsc) return Alert.alert('Error', 'Please enter account number and IFSC code');
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.toUpperCase())) {
      return Alert.alert('Invalid IFSC', 'Please enter a valid IFSC code (e.g. SBIN0001234)');
    }
    setLoading(true);
    try {
      await kycAPI.verifyBank(accountNumber, ifsc.toUpperCase());
      updateUser({ kycStatus: 'complete' });
      setStep('done');
    } catch (err) {
      Alert.alert('Bank Verification Failed', err.response?.data?.error?.message || 'Could not verify bank account. Check details and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={{ fontSize: 20 }}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Identity Verification</Text>
        <View style={{ width: 34 }} />
      </View>

      {/* Step progress */}
      <View style={styles.stepBar}>
        {STEPS.slice(0, 4).map((s, i) => (
          <React.Fragment key={s.id}>
            <View style={styles.stepItem}>
              <View style={[styles.stepCircle, i <= currentStepIndex && { backgroundColor: Colors.saffron }]}>
                <Text style={{ fontSize: 14, color: i <= currentStepIndex ? '#fff' : Colors.mist }}>{s.icon}</Text>
              </View>
              <Text style={[styles.stepLabel, i <= currentStepIndex && { color: Colors.saffron }]}>{s.label}</Text>
            </View>
            {i < 3 && <View style={[styles.stepLine, i < currentStepIndex && { backgroundColor: Colors.saffron }]} />}
          </React.Fragment>
        ))}
      </View>

      <ScrollView style={styles.content}>
        {/* Trust banner */}
        <View style={styles.trustBanner}>
          <Text style={{ fontSize: 18, marginRight: 10 }}>🔒</Text>
          <Text style={styles.trustText}>Verified workers get 3× more employer trust and priority in AI job matching.</Text>
        </View>

        {/* ── Step: Aadhaar number ── */}
        {step === 'aadhaar' && (
          <View>
            <View style={styles.stepHeader}>
              <Text style={styles.stepTitle}>Step 1 — Aadhaar eKYC</Text>
            </View>
            <View style={styles.card}>
              <View style={styles.iconRow}>
                <View style={styles.iconBox}><Text style={{ fontSize: 24 }}>🪪</Text></View>
                <View>
                  <Text style={styles.cardTitle}>Aadhaar number</Text>
                  <Text style={styles.cardSub}>12 digits on your Aadhaar card</Text>
                </View>
              </View>
              <TextInput
                style={styles.input}
                value={aadhaar}
                onChangeText={t => setAadhaar(t.replace(/\D/g, '').slice(0, 12))}
                placeholder="XXXX XXXX XXXX"
                keyboardType="number-pad"
                maxLength={12}
              />
              {loading ? (
                <ActivityIndicator color={Colors.saffron} style={{ marginTop: 8 }} />
              ) : (
                <TouchableOpacity
                  style={[styles.primaryBtn, aadhaar.length !== 12 && { opacity: 0.5 }]}
                  onPress={handleSendAadhaarOTP}
                  disabled={aadhaar.length !== 12}
                >
                  <Text style={styles.primaryBtnText}>Send Aadhaar OTP →</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* ── Step: OTP verify ── */}
        {step === 'otp' && (
          <View>
            <View style={styles.stepHeader}>
              <Text style={styles.stepTitle}>Enter Aadhaar OTP</Text>
              <Text style={styles.stepSub}>Sent to your Aadhaar-linked mobile</Text>
            </View>
            <View style={styles.card}>
              <TextInput
                style={[styles.input, { fontSize: 28, fontWeight: '800', letterSpacing: 8, textAlign: 'center' }]}
                value={otp}
                onChangeText={t => setOtp(t.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••••"
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
              />
              <Text style={{ fontSize: 12, color: Colors.mist, marginBottom: 14, textAlign: 'center' }}>OTP expires in 2 minutes</Text>
              {loading ? (
                <ActivityIndicator color={Colors.saffron} />
              ) : (
                <>
                  <TouchableOpacity style={[styles.primaryBtn, otp.length !== 6 && { opacity: 0.5 }]} onPress={handleVerifyAadhaarOTP} disabled={otp.length !== 6}>
                    <Text style={styles.primaryBtnText}>Verify OTP ✓</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.ghostBtn} onPress={() => { setStep('aadhaar'); setOtp(''); }}>
                    <Text style={styles.ghostBtnText}>← Change Aadhaar</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}

        {/* ── Step: Face scan ── */}
        {step === 'face' && (
          <View>
            <View style={styles.stepHeader}>
              <Text style={styles.stepTitle}>Step 2 — Face Verification</Text>
              <Text style={styles.stepSub}>Matched securely with Aadhaar records</Text>
            </View>
            <View style={styles.card}>
              {faceImage ? (
                <Image source={{ uri: faceImage }} style={styles.facePreview} />
              ) : (
                <TouchableOpacity style={styles.cameraBox} onPress={openCamera}>
                  <Text style={{ fontSize: 48, marginBottom: 8 }}>🤳</Text>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: Colors.stone }}>Tap to scan face</Text>
                  <Text style={{ fontSize: 12, color: Colors.mist, marginTop: 4, textAlign: 'center' }}>Use good lighting. Remove glasses.</Text>
                </TouchableOpacity>
              )}
              {loading && <ActivityIndicator color={Colors.saffron} style={{ marginTop: 12 }} />}
              {!loading && faceImage && (
                <TouchableOpacity style={styles.ghostBtn} onPress={() => setFaceImage(null)}>
                  <Text style={styles.ghostBtnText}>Retake photo</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* ── Step: Bank account ── */}
        {step === 'bank' && (
          <View>
            <View style={styles.stepHeader}>
              <Text style={styles.stepTitle}>Step 3 — Bank Account</Text>
              <Text style={styles.stepSub}>For receiving payments via UPI/NEFT</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Account Number</Text>
              <TextInput style={styles.input} value={accountNumber} onChangeText={setAccountNumber} placeholder="Enter account number" keyboardType="number-pad" />
              <Text style={styles.fieldLabel}>IFSC Code</Text>
              <TextInput style={styles.input} value={ifsc} onChangeText={t => setIfsc(t.toUpperCase())} placeholder="e.g. SBIN0001234" autoCapitalize="characters" maxLength={11} />
              {loading ? (
                <ActivityIndicator color={Colors.saffron} style={{ marginTop: 8 }} />
              ) : (
                <TouchableOpacity style={[styles.primaryBtn, (!accountNumber || !ifsc) && { opacity: 0.5 }]} onPress={handleBankVerify} disabled={!accountNumber || !ifsc}>
                  <Text style={styles.primaryBtnText}>🏦 Verify Bank Account</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* ── Step: Done ── */}
        {step === 'done' && (
          <View style={styles.doneContainer}>
            <Text style={{ fontSize: 72, marginBottom: 16 }}>🎉</Text>
            <Text style={styles.doneTitle}>Verification Complete!</Text>
            <Text style={styles.doneSub}>Your KaamScore has been boosted by 100 points. Employers can now trust your profile fully.</Text>
            <View style={styles.doneBadges}>
              {['✓ Aadhaar', '✓ Face KYC', '✓ Bank'].map(b => (
                <View key={b} style={styles.badge}><Text style={styles.badgeText}>{b}</Text></View>
              ))}
            </View>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation.navigate('Profile')}>
              <Text style={styles.primaryBtnText}>View My Profile →</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================
// Mobile Wallet Screen
// apps/mobile/src/screens/worker/WalletScreen.tsx
// ============================================================

export function WalletScreen() {
  const navigation = useNavigation<any>();
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [upiId, setUpiId] = useState('');
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [loading, setLoading] = useState(false);

  const { data: walletData } = require('@tanstack/react-query').useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await require('../../services/api.client').paymentAPI.getWallet()).data.data,
    refetchInterval: 30000,
  });

  const balance = walletData?.balance || 425000;
  const transactions = walletData?.transactions || MOCK_TXNS;

  async function handleWithdraw() {
    const amount = parseInt(withdrawAmount) * 100;
    if (amount < 10000) return Alert.alert('Error', 'Minimum withdrawal is ₹100');
    if (!upiId.includes('@')) return Alert.alert('Error', 'Please enter a valid UPI ID (e.g. name@upi)');
    setLoading(true);
    try {
      await require('../../services/api.client').paymentAPI.withdraw(amount, upiId);
      Alert.alert('Withdrawal Initiated', `₹${withdrawAmount} will be credited to ${upiId} within 30 minutes`);
      setShowWithdraw(false);
      setWithdrawAmount('');
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error?.message || 'Withdrawal failed');
    } finally {
      setLoading(false);
    }
  }

  const TXN_ICONS = { job_payment: '💰', withdrawal: '↑', referral_bonus: '🎁', salary_advance: '💳', refund: '↩️' };
  const TXN_COLORS = { job_payment: Colors.jade, withdrawal: Colors.crimson, referral_bonus: Colors.jade, salary_advance: Colors.indigo2, refund: Colors.jade };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.jade }}>
      {/* Hero */}
      <View style={{ backgroundColor: Colors.jade, padding: 20, paddingTop: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 18, color: '#fff' }}>←</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 17, fontWeight: '700', color: '#fff' }}>Wallet</Text>
          <TouchableOpacity onPress={() => navigation.navigate('SOS')} style={{ backgroundColor: Colors.crimson, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#fff' }}>SOS</Text>
          </TouchableOpacity>
        </View>
        <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', marginBottom: 4 }}>Available balance</Text>
        <Text style={{ fontSize: 42, fontWeight: '800', color: '#fff', marginBottom: 18 }}>₹{(balance / 100).toLocaleString('en-IN')}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[
            { icon: '↑', label: 'Withdraw', onPress: () => setShowWithdraw(true) },
            { icon: '📊', label: 'Analytics', onPress: () => navigation.navigate('Earnings') },
            { icon: '💳', label: 'Advance', onPress: () => Alert.alert('Salary Advance', 'Eligible for ₹5,000 at 0% interest based on your KaamScore') },
          ].map(a => (
            <TouchableOpacity key={a.label} onPress={a.onPress} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, padding: 10, alignItems: 'center' }}>
              <Text style={{ fontSize: 18, marginBottom: 4 }}>{a.icon}</Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: '#fff' }}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView style={{ flex: 1, backgroundColor: Colors.paper }}>
        {/* Insurance banner */}
        <TouchableOpacity style={styles2.insBanner} onPress={() => navigation.navigate('Insurance')}>
          <Text style={{ fontSize: 22, marginRight: 10 }}>🛡️</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: Colors.indigo2 }}>Accident insurance active</Text>
            <Text style={{ fontSize: 11, color: Colors.stone, marginTop: 1 }}>₹2 lakh cover · Valid Dec 2025</Text>
          </View>
          <Text style={{ fontSize: 16, color: Colors.indigo2 }}>›</Text>
        </TouchableOpacity>

        <Text style={styles2.sectionTitle}>Transactions</Text>
        {transactions.map((txn) => (
          <View key={txn.id} style={styles2.txnRow}>
            <View style={[styles2.txnIcon, { backgroundColor: (TXN_COLORS[txn.type] || Colors.jade) + '20' }]}>
              <Text style={{ fontSize: 18 }}>{TXN_ICONS[txn.type] || '💰'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles2.txnTitle} numberOfLines={1}>{txn.description}</Text>
              <Text style={styles2.txnDate}>{new Date(txn.createdAt || Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</Text>
            </View>
            <Text style={[styles2.txnAmount, { color: txn.amount > 0 ? Colors.jade : Colors.crimson }]}>
              {txn.amount > 0 ? '+' : ''}₹{Math.abs(txn.amount / 100).toLocaleString('en-IN')}
            </Text>
          </View>
        ))}
        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Withdraw modal */}
      {showWithdraw && (
        <View style={styles2.modal}>
          <View style={styles2.modalCard}>
            <Text style={styles2.modalTitle}>Withdraw to UPI</Text>
            <Text style={styles2.fieldLabel2}>Amount (₹)</Text>
            <TextInput style={styles2.modalInput} value={withdrawAmount} onChangeText={setWithdrawAmount} placeholder="e.g. 500" keyboardType="number-pad" />
            <Text style={styles2.fieldLabel2}>UPI ID</Text>
            <TextInput style={styles2.modalInput} value={upiId} onChangeText={setUpiId} placeholder="name@upi" keyboardType="email-address" autoCapitalize="none" />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <TouchableOpacity style={[styles.ghostBtn, { flex: 1 }]} onPress={() => setShowWithdraw(false)}>
                <Text style={styles.ghostBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1, margin: 0 }]} onPress={handleWithdraw} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Withdraw</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

// ── Shared styles ─────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, backgroundColor: Colors.white, borderBottomWidth: 0.5, borderBottomColor: Colors.fog },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: Colors.ink },
  stepBar: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: Colors.white, borderBottomWidth: 0.5, borderBottomColor: Colors.fog },
  stepItem: { alignItems: 'center', gap: 4 },
  stepCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.fog2, alignItems: 'center', justifyContent: 'center' },
  stepLabel: { fontSize: 9, fontWeight: '600', color: Colors.mist },
  stepLine: { flex: 1, height: 2, backgroundColor: Colors.fog2, marginHorizontal: 4, marginBottom: 12 },
  content: { flex: 1, padding: 18 },
  trustBanner: { backgroundColor: Colors.jadeBg, borderWidth: 0.5, borderColor: Colors.jadeBorder, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  trustText: { flex: 1, fontSize: 12, fontWeight: '500', color: Colors.jade, lineHeight: 18 },
  stepHeader: { marginBottom: 14 },
  stepTitle: { fontSize: 16, fontWeight: '800', color: Colors.ink },
  stepSub: { fontSize: 12, color: Colors.stone, marginTop: 3 },
  card: { backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 16, padding: 16, marginBottom: 14 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  iconBox: { width: 44, height: 44, borderRadius: 11, backgroundColor: Colors.saffronBg, borderWidth: 0.5, borderColor: Colors.saffronBorder, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  cardSub: { fontSize: 11, color: Colors.mist, marginTop: 2 },
  input: { width: '100%', height: 48, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 12, paddingHorizontal: 14, fontSize: 16, color: Colors.ink, backgroundColor: Colors.white, marginBottom: 14 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: Colors.mist, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },
  primaryBtn: { width: '100%', padding: 16, backgroundColor: Colors.saffron, borderRadius: 14, alignItems: 'center', marginBottom: 8 },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  ghostBtn: { width: '100%', padding: 14, borderWidth: 1, borderColor: Colors.saffronBorder, borderRadius: 14, alignItems: 'center' },
  ghostBtnText: { fontSize: 14, fontWeight: '600', color: Colors.saffron },
  cameraBox: { height: 180, borderWidth: 2, borderStyle: 'dashed', borderColor: Colors.fog, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  facePreview: { width: 160, height: 160, borderRadius: 80, alignSelf: 'center', marginBottom: 14 },
  doneContainer: { alignItems: 'center', paddingVertical: 24 },
  doneTitle: { fontSize: 24, fontWeight: '800', color: Colors.ink, marginBottom: 10 },
  doneSub: { fontSize: 14, color: Colors.stone, textAlign: 'center', lineHeight: 22, marginBottom: 20 },
  doneBadges: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  badge: { backgroundColor: Colors.jadeBg, borderWidth: 0.5, borderColor: Colors.jadeBorder, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  badgeText: { fontSize: 12, fontWeight: '600', color: Colors.jade },
});

const styles2 = StyleSheet.create({
  insBanner: { margin: 16, backgroundColor: Colors.indigoBg, borderWidth: 0.5, borderColor: Colors.indigoBorder, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: Colors.ink, paddingHorizontal: 18, marginBottom: 8 },
  txnRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: Colors.fog },
  txnIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  txnTitle: { fontSize: 13, fontWeight: '600', color: Colors.ink },
  txnDate: { fontSize: 10, color: Colors.mist, marginTop: 2 },
  txnAmount: { fontSize: 15, fontWeight: '700' },
  modal: { position: 'absolute', inset: 0, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'flex-end' } ,
  modalCard: { backgroundColor: Colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.ink, marginBottom: 18 },
  fieldLabel2: { fontSize: 11, fontWeight: '700', color: Colors.mist, textTransform: 'uppercase' , marginBottom: 6 },
  modalInput: { width: '100%', height: 48, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 12, paddingHorizontal: 14, fontSize: 15, color: Colors.ink, marginBottom: 14, backgroundColor: Colors.paper },
});

const MOCK_TXNS = [
  { id: '1', type: 'job_payment', description: 'Electrician · Shiv Construction', amount: 80000, createdAt: new Date() },
  { id: '2', type: 'withdrawal', description: 'UPI withdrawal · SBI', amount: -200000, createdAt: new Date(Date.now() - 86400000) },
  { id: '3', type: 'job_payment', description: 'Plumber · Raj Builders', amount: 210000, createdAt: new Date(Date.now() - 172800000) },
  { id: '4', type: 'referral_bonus', description: 'Referral bonus · Vikram', amount: 20000, createdAt: new Date(Date.now() - 259200000) },
];
