// ============================================================
// KaamSetu — Mobile Chat Room Screen
// apps/mobile/src/screens/chat/ChatRoomScreen.tsx
// ============================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import *  from 'expo-haptics';
import { useSocket } from '../../providers/SocketProvider';
import { useAuthStore } from '../../store/auth.store';
import { chatAPI } from '../../services/api.client';
import { Colors } from '../../theme/colors';

export default function ChatRoomScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const { socket, sendMessage, sendTyping, markRead, joinChat } = useSocket();

  const { roomId, participantName } = route.params || {};
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const flatListRef = useRef(null);
  const typingTimer = useRef>();

  // ── Load history ──────────────────────────────────────────
  useEffect(() => {
    chatAPI.getMessages(roomId).then(res => {
      setMessages(res.data.data?.reverse() || []);
    });
    joinChat(roomId);
  }, [roomId, joinChat]);

  // ── Socket listeners ──────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const onMessage = (msg: Message) => {
      if (msg.roomId !== roomId) return;
      setMessages(prev => [...prev, msg]);
      markRead(roomId, msg.id);
      Haptics.selectionAsync();
      flatListRef.current?.scrollToEnd({ animated: true });
    };

    const onTyping = ({ userId }) => {
      if (userId !== user?.id) {
        setOtherTyping(true);
        setTimeout(() => setOtherTyping(false), 3000);
      }
    };

    socket.on('chat:message', onMessage);
    socket.on('chat:typing', onTyping);

    return () => {
      socket.off('chat:message', onMessage);
      socket.off('chat:typing', onTyping);
    };
  }, [socket, roomId, user?.id, markRead]);

  const handleSend = useCallback(() => {
    const text = inputText.trim();
    if (!text) return;
    sendMessage(roomId, text, 'text');
    setInputText('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [inputText, roomId, sendMessage]);

  const handleTyping = useCallback((text) => {
    setInputText(text);
    clearTimeout(typingTimer.current);
    sendTyping(roomId);
    typingTimer.current = setTimeout(() => {}, 2000);
  }, [roomId, sendTyping]);

  const renderMessage = ({ item }) => {
    const isMine = item.senderId === user?.id;
    return (
      <View style={[styles.msgRow, isMine ? styles.msgRowOut : styles.msgRowIn]}>
        <View style={[styles.bubble, isMine ? styles.bubbleOut : styles.bubbleIn]}>
          {item.type === 'location' ? (
            <TouchableOpacity style={styles.locationMsg}>
              <Text style={{ fontSize: 18, marginRight: 6 }}>📍</Text>
              <View>
                <Text style={[styles.msgText, isMine && { color: '#fff' }]}>Dharampeth, Nagpur</Text>
                <Text style={{ fontSize: 11, color: isMine ? 'rgba(255,255,255,0.6)' : Colors.mist }}>Tap to open Maps</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <Text style={[styles.msgText, isMine && { color: '#fff' }]}>{item.content}</Text>
          )}
          <Text style={[styles.msgTime, isMine && { color: 'rgba(255,255,255,0.55)', textAlign: 'right' }]}>
            {new Date(item.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            {isMine && <Text>  {item.isRead ? '✓✓' : '✓'}</Text>}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={{ fontSize: 20 }}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerName}>{participantName || 'Employer'}</Text>
          <View style={styles.onlineDot} />
        </View>
        <TouchableOpacity onPress={() => Alert.alert('Block', 'Report or block this user?')} style={styles.moreBtn}>
          <Text style={{ fontSize: 20 }}>⋮</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={m => m.id}
          renderItem={renderMessage}
          contentContainerStyle={{ padding: 14, gap: 8 }}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
          ListFooterComponent={
            otherTyping ? (
              <View style={styles.typingIndicator}>
                <Text style={{ color: Colors.mist, fontSize: 12 }}>typing...</Text>
              </View>
            ) : null
          }
        />

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TouchableOpacity style={styles.micBtn} onPress={() => Alert.alert('Voice', 'Voice message recording...')}>
            <Text style={{ fontSize: 20 }}>🎤</Text>
          </TouchableOpacity>
          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={handleTyping}
            placeholder="Type a message..."
            placeholderTextColor={Colors.mist}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity style={styles.sendBtn} onPress={handleSend} disabled={!inputText.trim()}>
            <Text style={{ fontSize: 18, color: '#fff' }}>➤</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ============================================================
// KaamBot Screen (Mobile)
// apps/mobile/src/screens/chat/KaamBotScreen.tsx
// ============================================================

export function KaamBotScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const [messages, setMessages] = useState([
    { id: '0', role: 'bot', text: `Namaste! Main KaamBot hoon 🤖\n\nJobs, payments, ya koi bhi samasya ke liye poochein. Hindi ya English mein!`, time: new Date() },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const flatRef = useRef(null);

  const QUICK_REPLIES = ['Nearby jobs dikhao', 'Payment status?', 'KaamScore tips?', 'IVR number kya hai?'];

  async function sendToBot(text) {
    setInput('');
    setMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', text, time: new Date() }]);
    setIsLoading(true);

    try {
      const { aiAPI } = require('../../services/api.client');
      const res = await aiAPI.chat(text, user?.language || 'hi');
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'bot', text: res.data.data.reply, time: new Date() }]);
    } catch {
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'bot', text: 'Sorry, abhi connection issue hai. Thodi der baad try karein.', time: new Date() }]);
    } finally {
      setIsLoading(false);
      setTimeout(() => flatRef.current?.scrollToEnd(), 100);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.paper }}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Text style={{ fontSize: 20 }}>←</Text></TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerName}>KaamBot AI</Text>
          <Text style={{ fontSize: 11, color: Colors.jade, marginTop: 1 }}>● Online</Text>
        </View>
      </View>

      <FlatList
        ref={flatRef}
        data={messages}
        keyExtractor={m => m.id}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        renderItem={({ item }) => (
          <View style={{ flexDirection: 'row', justifyContent: item.role === 'user' ? 'flex-end' : 'flex-start' }}>
            <View style={{
              maxWidth: '82%',
              backgroundColor: item.role === 'user' ? Colors.saffron : Colors.white,
              borderRadius: 14,
              borderTopRightRadius: item.role === 'user' ? 3 : 14,
              borderTopLeftRadius: item.role === 'bot' ? 3 : 14,
              padding: '10px 12px' ,
              borderWidth: 0.5,
              borderColor: item.role === 'user' ? Colors.saffron : Colors.fog,
            }}>
              <Text style={{ fontSize: 13, color: item.role === 'user' ? '#fff' : Colors.ink, lineHeight: 20 }}>{item.text}</Text>
              <Text style={{ fontSize: 9, color: item.role === 'user' ? 'rgba(255,255,255,0.55)' : Colors.mist, marginTop: 4 }}>
                {item.role === 'bot' ? 'KaamBot · ' : ''}
                {new Date(item.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          </View>
        )}
        ListFooterComponent={isLoading ? (
          <View style={{ alignItems: 'flex-start' }}>
            <View style={{ backgroundColor: Colors.white, borderRadius: 14, padding: 12, borderWidth: 0.5, borderColor: Colors.fog }}>
              <Text style={{ color: Colors.mist, fontSize: 12 }}>KaamBot is thinking...</Text>
            </View>
          </View>
        ) : null}
      />

      {/* Quick replies */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: '8px 14px'  }}>
        {QUICK_REPLIES.map(qr => (
          <TouchableOpacity key={qr} onPress={() => sendToBot(qr)} style={{ backgroundColor: Colors.sfbg ?? Colors.saffronBg, borderWidth: 0.5, borderColor: Colors.sfb ?? Colors.saffronBorder, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 } }>
            <Text style={{ fontSize: 11, fontWeight: '600', color: Colors.saffron }}>{qr}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.inputBar}>
        <TextInput
          style={styles.textInput}
          value={input}
          onChangeText={setInput}
          placeholder="Kuch bhi poochein..."
          placeholderTextColor={Colors.mist}
          onSubmitEditing={() => input.trim() && sendToBot(input.trim())}
        />
        <TouchableOpacity style={[styles.sendBtn, { backgroundColor: Colors.indigo2 }]} onPress={() => input.trim() && sendToBot(input.trim())}>
          <Text style={{ fontSize: 18, color: '#fff' }}>➤</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ============================================================
// SOS Screen (Mobile)
// apps/mobile/src/screens/shared/SOSScreen.tsx
// ============================================================

export function SOSScreen() {
  const navigation = useNavigation<any>();
  const { triggerSOS } = useSocket();
  const [triggered, setTriggered] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const pulse = useRef(new (require('react-native').Animated.Value)(1)).current;

  useEffect(() => {
    const anim = require('react-native').Animated.loop(
      require('react-native').Animated.sequence([
        require('react-native').Animated.timing(pulse, { toValue: 1.15, duration: 800, useNativeDriver: true }),
        require('react-native').Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  function handleSOS() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    require('expo-location').getCurrentPositionAsync().then((loc) => {
      triggerSOS(loc.coords.latitude, loc.coords.longitude);
    });
    setTriggered(true);
    let c = 5;
    const timer = setInterval(() => {
      c -= 1;
      setCountdown(c);
      if (c === 0) clearInterval(timer);
    }, 1000);
  }

  const Animated = require('react-native').Animated;

  return (
    <View style={{ flex: 1, backgroundColor: Colors.crimson, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      <Text style={{ fontSize: 28, fontWeight: '800', color: '#fff', marginBottom: 8 }}>Emergency / आपातकाल</Text>
      <Text style={{ fontSize: 14, color: 'rgba(255,255,255,0.65)', marginBottom: 32, textAlign: 'center' }}>
        {triggered ? `Help dispatched! Emergency contacts notified.` : 'Your location will be shared with emergency contacts'}
      </Text>

      <Animated.View style={{ transform: [{ scale: pulse }] }}>
        <TouchableOpacity onPress={handleSOS} disabled={triggered} style={{
          width: 160, height: 160, borderRadius: 80,
          backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
          shadowColor: '#fff', shadowOpacity: 0.4, shadowRadius: 20,
        }}>
          <Text style={{ fontSize: triggered ? 16 : 28, fontWeight: '900', color: Colors.crimson, textAlign: 'center' }}>
            {triggered ? `✓\nHelp sent` : 'SOS'}
          </Text>
        </TouchableOpacity>
      </Animated.View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 32, marginBottom: 24, width: '100%' }}>
        {[['112', 'Police'], ['108', 'Ambulance'], ['101', 'Fire']].map(([num, label]) => (
          <TouchableOpacity key={num} onPress={() => require('expo-linking').openURL(`tel:${num}`)} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, padding: 12, alignItems: 'center' }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: '#fff' }}>{num}</Text>
            <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.55)', marginTop: 2 }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity onPress={() => navigation.goBack()} style={{ backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 50 }}>
        <Text style={{ color: '#fff', fontSize: 14, fontWeight: '600' }}>← Back to app</Text>
      </TouchableOpacity>
    </View>
  );
}

// ── Styles shared across mobile screens ───────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: Colors.white, borderBottomWidth: 0.5, borderBottomColor: Colors.fog },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  headerInfo: { flex: 1 },
  headerName: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.jade, marginTop: 3 },
  moreBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  msgRow: { marginBottom: 6 },
  msgRowIn: { alignItems: 'flex-start' },
  msgRowOut: { alignItems: 'flex-end' },
  bubble: { maxWidth: '78%', borderRadius: 14, padding: 10 },
  bubbleIn: { backgroundColor: Colors.white, borderWidth: 0.5, borderColor: Colors.fog, borderTopLeftRadius: 3 },
  bubbleOut: { backgroundColor: Colors.saffron, borderTopRightRadius: 3 },
  msgText: { fontSize: 13, color: Colors.ink, lineHeight: 20 },
  msgTime: { fontSize: 9, color: Colors.mist, marginTop: 4 },
  locationMsg: { flexDirection: 'row', alignItems: 'center' },
  typingIndicator: { padding: 10, alignItems: 'flex-start' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', padding: 10, backgroundColor: Colors.white, borderTopWidth: 0.5, borderTopColor: Colors.fog, gap: 8 },
  micBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.paper, borderWidth: 0.5, borderColor: Colors.fog, alignItems: 'center', justifyContent: 'center' },
  textInput: { flex: 1, minHeight: 36, maxHeight: 100, borderWidth: 0.5, borderColor: Colors.fog, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, fontSize: 13, backgroundColor: Colors.paper, color: Colors.ink },
  sendBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.saffron, alignItems: 'center', justifyContent: 'center' },
});
