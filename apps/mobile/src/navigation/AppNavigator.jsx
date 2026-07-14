// ============================================================
// KaamSetu — React Native Mobile App
// apps/mobile/src/navigation/AppNavigator.tsx
// ============================================================

import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAuthStore } from '../store/auth.store';
import { Colors } from '../theme/colors';

// ── Screens ──────────────────────────────────────────────────
import SplashScreen from '../screens/auth/SplashScreen';
import LanguageScreen from '../screens/auth/LanguageScreen';
import PhoneScreen from '../screens/auth/PhoneScreen';
import OTPScreen from '../screens/auth/OTPScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';

// Worker
import WorkerHomeScreen from '../screens/worker/HomeScreen';
import JobsScreen from '../screens/worker/JobsScreen';
import JobDetailScreen from '../screens/worker/JobDetailScreen';
import ScheduleScreen from '../screens/worker/ScheduleScreen';
import WalletScreen from '../screens/worker/WalletScreen';
import WorkerProfileScreen from '../screens/worker/ProfileScreen';
import KYCScreen from '../screens/worker/KYCScreen';
import TrainingScreen from '../screens/worker/TrainingScreen';
import EarningsScreen from '../screens/worker/EarningsScreen';
import InsuranceScreen from '../screens/worker/InsuranceScreen';
import ReferralScreen from '../screens/worker/ReferralScreen';

// Employer
import EmployerHomeScreen from '../screens/employer/HomeScreen';
import PostJobScreen from '../screens/employer/PostJobScreen';
import ApplicantsScreen from '../screens/employer/ApplicantsScreen';
import TrackerScreen from '../screens/employer/TrackerScreen';

// Shared
import ChatListScreen from '../screens/chat/ChatListScreen';
import ChatRoomScreen from '../screens/chat/ChatRoomScreen';
import KaamBotScreen from '../screens/chat/KaamBotScreen';
import SOSScreen from '../screens/shared/SOSScreen';
import DisputeScreen from '../screens/shared/DisputeScreen';
import NotificationsScreen from '../screens/shared/NotificationsScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// ── Tab Icons ─────────────────────────────────────────────────
const TAB_ICONS = {
  Home: '🏠', Jobs: '💼', Schedule: '📅', Chat: '💬', Profile: '👤',
  Dashboard: '📊', PostJob: '➕', Workers: '👥',
};

function TabIcon({ name, focused }) {
  return (
    <View style={styles.tabIcon}>
      <Text style={{ fontSize: 21, opacity: focused ? 1 : 0.35 }}>{TAB_ICONS[name] || '•'}</Text>
      <Text style={[styles.tabLabel, { color: focused ? Colors.saffron : Colors.mist }]}>{name}</Text>
    </View>
  );
}

// ── Worker Tab Navigator ───────────────────────────────────────
function WorkerTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, tabBarStyle: styles.tabBar }}
    >
      <Tab.Screen name="Home" component={WorkerHomeScreen} options={{ tabBarIcon: ({ focused }) => <TabIcon name="Home" focused={focused} /> }} />
      <Tab.Screen name="Jobs" component={JobsScreen} options={{ tabBarIcon: ({ focused }) => <TabIcon name="Jobs" focused={focused} /> }} />
      <Tab.Screen name="Schedule" component={ScheduleScreen} options={{ tabBarIcon: ({ focused }) => <TabIcon name="Schedule" focused={focused} /> }} />
      <Tab.Screen name="Chat" component={ChatListScreen} options={{ tabBarIcon: ({ focused }) => <TabIcon name="Chat" focused={focused} /> }} />
      <Tab.Screen name="Profile" component={WorkerProfileScreen} options={{ tabBarIcon: ({ focused }) => <TabIcon name="Profile" focused={focused} /> }} />
    </Tab.Navigator>
  );
}

// ── Employer Tab Navigator ─────────────────────────────────────
function EmployerTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, tabBarStyle: styles.tabBar }}>
      <Tab.Screen name="Dashboard" component={EmployerHomeScreen} options={{ tabBarIcon: ({ focused }) => <TabIcon name="Dashboard" focused={focused} /> }} />
      <Tab.Screen name="PostJob" component={PostJobScreen} options={{ tabBarLabel: 'Post Job', tabBarIcon: ({ focused }) => <TabIcon name="PostJob" focused={focused} /> }} />
      <Tab.Screen name="Workers" component={ApplicantsScreen} options={{ tabBarIcon: ({ focused }) => <TabIcon name="Workers" focused={focused} /> }} />
      <Tab.Screen name="Chat" component={ChatListScreen} options={{ tabBarIcon: ({ focused }) => <TabIcon name="Chat" focused={focused} /> }} />
      <Tab.Screen name="Profile" component={WorkerProfileScreen} options={{ tabBarIcon: ({ focused }) => <TabIcon name="Profile" focused={focused} /> }} />
    </Tab.Navigator>
  );
}

// ── Root Navigator ─────────────────────────────────────────────
export default function AppNavigator() {
  const { user, accessToken } = useAuthStore();

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        {!accessToken ? (
          // Auth flow
          <>
            <Stack.Screen name="Splash" component={SplashScreen} />
            <Stack.Screen name="Language" component={LanguageScreen} />
            <Stack.Screen name="Phone" component={PhoneScreen} />
            <Stack.Screen name="OTP" component={OTPScreen} />
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          </>
        ) : user?.role === 'worker' ? (
          // Worker flow
          <>
            <Stack.Screen name="WorkerTabs" component={WorkerTabs} />
            <Stack.Screen name="JobDetail" component={JobDetailScreen} options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="KYC" component={KYCScreen} />
            <Stack.Screen name="Training" component={TrainingScreen} />
            <Stack.Screen name="Earnings" component={EarningsScreen} />
            <Stack.Screen name="Insurance" component={InsuranceScreen} />
            <Stack.Screen name="Referral" component={ReferralScreen} />
            <Stack.Screen name="ChatRoom" component={ChatRoomScreen} />
            <Stack.Screen name="KaamBot" component={KaamBotScreen} />
            <Stack.Screen name="SOS" component={SOSScreen} options={{ animation: 'fade' }} />
            <Stack.Screen name="Dispute" component={DisputeScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="Wallet" component={WalletScreen} />
          </>
        ) : (
          // Employer flow
          <>
            <Stack.Screen name="EmployerTabs" component={EmployerTabs} />
            <Stack.Screen name="Tracker" component={TrackerScreen} />
            <Stack.Screen name="ChatRoom" component={ChatRoomScreen} />
            <Stack.Screen name="SOS" component={SOSScreen} options={{ animation: 'fade' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#fff',
    borderTopWidth: 0.5,
    borderTopColor: '#CBD5E1',
    height: 70,
    paddingBottom: 10,
    paddingTop: 6,
  },
  tabIcon: { alignItems: 'center', gap: 2 },
  tabLabel: { fontSize: 9, fontWeight: '600', fontFamily: 'Sora-SemiBold' },
});
