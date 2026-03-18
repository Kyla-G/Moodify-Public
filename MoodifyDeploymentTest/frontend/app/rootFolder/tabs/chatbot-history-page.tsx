import { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ScrollView, SafeAreaView, Dimensions, ActivityIndicator, Alert } from "react-native";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format } from "date-fns";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useWindowDimensions } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useTheme } from "@/app/rootFolder/properties/themecontext";

const { height, width } = Dimensions.get("window");

// Theme storage key for AsyncStorage
const THEME_STORAGE_KEY = "app_selected_theme";

// Local session/message types
interface LocalChatbotMessage {
  text: string;
  sender: 'user' | 'bot';
  timestamp?: string;
}

interface LocalChatbotSession {
  sessionId: string;
  startTime: string;
  endTime?: string;
  messages: LocalChatbotMessage[];
}

type ChatbotStackParamList = {
  ChatbotStart: undefined;
  ChatbotPage: undefined;
  ChatbotHistoryPage: undefined;
};

async function getLocalChatSessions(): Promise<LocalChatbotSession[]> {
  const sessions = await AsyncStorage.getItem('chatbot_sessions');
  return sessions ? JSON.parse(sessions) : [];
}

async function deleteLocalChatSession(sessionId: string) {
  const sessions = await getLocalChatSessions();
  const filtered = sessions.filter((s: LocalChatbotSession) => s.sessionId !== sessionId);
  await AsyncStorage.setItem('chatbot_sessions', JSON.stringify(filtered));
}

function ChatSessionViewer({ session, onBack, theme }: { session: LocalChatbotSession; onBack: () => void; theme: any }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style={theme.background === "#000000" ? "light" : "dark"} />
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingTop: 77,
        paddingHorizontal: 16, 
        paddingBottom: 8, 
        borderBottomWidth: 1,
        borderBottomColor: theme.calendarBg
      }}>
        <TouchableOpacity 
          onPress={onBack}
          style={{
            position: 'absolute',
            left: 16,
            top: 31,
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: 8,
            paddingHorizontal: 16,
          }}
        >
          <Ionicons name="arrow-back-outline" size={22} color={theme.buttonBg} style={{ marginRight: 5 }} />
          <Text style={{ fontSize: 20, fontFamily: "LeagueSpartan-Bold", color: theme.buttonBg, marginTop: 3 }}>
            {format(new Date(session.startTime), "MMM d, yyyy")}
          </Text>
        </TouchableOpacity>
      </View>
      <ScrollView 
        style={{ flex: 1, paddingHorizontal: 16 }}
        contentContainerStyle={{ paddingVertical: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {session.messages.length === 0 ? (
          <View style={{ alignItems: 'center', justifyContent: 'center', height: 160 }}>
            <Ionicons name="chatbubble-ellipses-outline" size={48} color={theme.dimmedText} />
            <Text style={{ color: theme.dimmedText, textAlign: 'center', marginTop: 16, fontSize: 16 }}>
              No messages in this session
            </Text>
          </View>
        ) : (
          session.messages.map((msg, idx) => (
            <View 
              key={idx} 
              style={{
                marginBottom: 16,
                alignItems: msg.sender === "user" ? "flex-end" : "flex-start"
              }}
            >
              <View 
                style={{ 
                  borderRadius: 18, 
                  paddingVertical: 12, 
                  paddingHorizontal: 16,
                  maxWidth: '85%', 
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.1,
                  shadowRadius: 2,
                  elevation: 1,
                  backgroundColor: msg.sender === 'user' ? theme.accent2 : theme.accent1,
                  marginLeft: msg.sender === 'user' ? 'auto' : 0,
                  marginRight: msg.sender === 'bot' ? 'auto' : 0,
                }}
              >
                <Text 
                  style={{ 
                    fontSize: 19, 
                    lineHeight: 18, 
                    fontFamily: "LeagueSpartan-Regular",
                    color: msg.sender === 'user' ? theme.background : theme.background,
                  }}
                >
                  {msg.text}
                </Text>
              </View>
              <Text 
                style={{ 
                  fontSize: 12, 
                  marginTop: 4, 
                  color: theme.dimmedText,
                  marginLeft: msg.sender === 'user' ? 'auto' : 4,
                  marginRight: msg.sender === 'bot' ? 'auto' : 4
                }}
              >
                {msg.timestamp ? format(new Date(msg.timestamp), "h:mm a") : ''}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export default function ChatbotHistoryPage() {
  const [sessions, setSessions] = useState<LocalChatbotSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<LocalChatbotSession | null>(null);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const { width } = useWindowDimensions();
  const navigation = useNavigation<NativeStackNavigationProp<ChatbotStackParamList>>();
  
  // Use the theme context
  const { theme, setThemeName } = useTheme();
  
  // Load saved theme from AsyncStorage on component mount
  useEffect(() => {
    const loadSavedTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme) {
          setThemeName(savedTheme);
        }
      } catch (error) {
        console.error("Error loading saved theme:", error);
      }
    };
    
    loadSavedTheme();
  }, []);

  useEffect(() => {
    const fetchSessions = async () => {
      setLoading(true);
      const sess = await getLocalChatSessions();
      setSessions(sess);
      setLoading(false);
    };
    fetchSessions();
  }, []);

  // Sort sessions based on sortOrder
  const sortedSessions = [...sessions].sort((a, b) => {
    const aTime = new Date(a.startTime).getTime();
    const bTime = new Date(b.startTime).getTime();
    return sortOrder === 'newest' ? bTime - aTime : aTime - bTime;
  });

  const handleDeleteSession = (sessionId: string) => {
    Alert.alert(
      'Delete Session',
      'Are you sure you want to delete this chat session? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive', onPress: async () => {
            await deleteLocalChatSession(sessionId);
            const updated = await getLocalChatSessions();
            setSessions(updated);
          }
        }
      ]
    );
  };
  
  const goBackToChatbot = () => {
    navigation.goBack(); 
  };

  if (selectedSession) {
    return <ChatSessionViewer session={selectedSession} onBack={() => setSelectedSession(null)} theme={theme} />;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style={theme.background === "#000000" ? "light" : "dark"} />
      
      {/* Header with Back Button */}
      <View style={{ 
        flexDirection: 'row', 
        alignItems: 'center', 
        width: '100%', 
        paddingTop: 33, 
        paddingHorizontal: 16, 
        paddingBottom: 8, 
        borderBottomWidth: 1, 
        borderBottomColor: theme.calendarBg
      }}>
        {/* Back Button */}
        <TouchableOpacity
          onPress={goBackToChatbot}
          style={{
            position: 'absolute',
            left: 16,
            top: 31,
            zIndex: 10,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: theme.calendarBg,
            borderRadius: 20,
            paddingVertical: 8,
            paddingHorizontal: 16,
          }}
        >
          <Ionicons name="arrow-back-outline" size={22} color={theme.buttonBg} style={{ marginRight: 5 }} />
          <Text style={{ color: theme.buttonBg, fontFamily: "LeagueSpartan-Bold", fontSize: 18, marginTop: 3}}>Back</Text>
        </TouchableOpacity>
        
        {/* Title */}
        <Text style={{ 
          fontSize: 24, 
          fontFamily: "LeagueSpartan-Bold",
          color: theme.buttonBg, 
          textAlign: 'center',
          marginBottom: 14,
          marginTop: 8,
          width: '100%'
        }}>
          Chat History
        </Text>
      </View>
      
      {/* Sorting Controls */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', width: '100%', marginVertical: 16 }}>
        <TouchableOpacity
          onPress={() => setSortOrder('newest')}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 16,
            borderRadius: 24,
            marginRight: 6,
            backgroundColor: sortOrder === 'newest' ? theme.accent1 : theme.calendarBg
          }}
        >
          <Text style={{
            fontFamily: "LeagueSpartan-Regular",
            fontSize: 15,
            color: sortOrder === 'newest' 
              ? (theme.background === "#000000" ? "#000000" : "#FFFFFF") 
              : theme.text
          }}>
            Newest
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSortOrder('oldest')}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 16,
            borderRadius: 24,
            backgroundColor: sortOrder === 'oldest' ? theme.accent1 : theme.calendarBg
          }}
        >
          <Text style={{
            fontFamily: "LeagueSpartan-Regular",
            fontSize: 15,
            color: sortOrder === 'oldest' 
              ? (theme.background === "#000000" ? "#000000" : "#FFFFFF") 
              : theme.text
          }}>
            Oldest
          </Text>
        </TouchableOpacity>
      </View>
      
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={theme.buttonBg} />
        </View>
      ) : (
        <ScrollView 
          style={{ flex: 1, paddingHorizontal: 16 }} 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 20 }}
        >
          {sortedSessions.length === 0 ? (
            <View style={{ alignItems: 'center', justifyContent: 'center', height: 240 }}>
              <Ionicons name="chatbubble-ellipses-outline" size={64} color={theme.dimmedText} />
              <Text style={{ color: theme.dimmedText, textAlign: 'center', marginTop: 16, fontSize: 16 }}>
                No chat history found
              </Text>
            </View>
          ) : (
            sortedSessions.map((session) => (
              <View
                key={session.sessionId}
                style={{
                  marginBottom: 12,
                  overflow: 'hidden',
                  borderRadius: 12,
                  backgroundColor: theme.calendarBg,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.1,
                  shadowRadius: 3,
                  elevation: 2,
                }}
              >
                <TouchableOpacity
                  style={{
                    flex: 1,
                    padding: 16,
                    borderBottomWidth: 1,
                    borderBottomColor: `${theme.dimmedText}30`,
                  }}
                  onPress={() => setSelectedSession(session)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name="chatbubble-ellipses" size={20} color={theme.buttonBg} />
                      <Text style={{ color: theme.buttonBg, fontSize: 18, fontFamily: "LeagueSpartan-Bold", marginLeft: 5, marginTop: 3 }}>
                        {format(new Date(session.startTime), "MMM d, yyyy")}
                      </Text>
                    </View>
                    <Text style={{ color: theme.dimmedText, fontFamily: "LeagueSpartan-Regular", fontSize: 14, marginTop: 3 }}>
                      {format(new Date(session.startTime), "h:mm a")}
                    </Text>
                  </View>
                  
                  <View style={{ marginTop: 12 }}>
                    <Text style={{ color: theme.text, fontFamily: "LeagueSpartan-Regular", fontSize: 14 }} numberOfLines={1}>
                      {session.messages.length} message{session.messages.length !== 1 ? 's' : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
                
                <View style={{ 
                  backgroundColor: `${theme.calendarBg}90`, 
                  paddingVertical: 8, 
                  paddingHorizontal: 16, 
                  flexDirection: 'row', 
                  justifyContent: 'flex-end' 
                }}>
                  <TouchableOpacity
                    onPress={() => handleDeleteSession(session.sessionId)}
                    style={{ padding: 8 }}
                  >
                    <Ionicons name="trash-outline" size={20} color="#FF3535" />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}