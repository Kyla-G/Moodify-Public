import { useState, useCallback, useRef, useEffect } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, SafeAreaView, Dimensions, Image, Keyboard, KeyboardAvoidingView, Platform, Modal, ActivityIndicator } from "react-native";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format } from "date-fns";
import images from "@/constants/images";
import { useWindowDimensions } from "react-native";
import ChatbotRatingModal from "./chatbot-rating-modal"; // Import the rating modal component
import { 
  startChatbotSession, 
  endChatbotSession, 
  addChatbotRating,
  ChatbotSession 
} from "@/app/services/chatbotService";
import { getUserFromLocalStorage, updateUserXP, fetchUserXP, awardUserXP, ensureXpRowExists, addPendingChatbotXP, getTotalPendingXP, syncAllPendingXP } from "@/app/services/userService";
import { getLocalChatHistory, saveLocalChatHistory, clearLocalChatHistory } from "@/app/services/localChatbotStorage";
import { useNavigation, StackActions } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import supabase from '@/supabaseConfig';
import ConfettiCannon from 'react-native-confetti-cannon';
import Constants from 'expo-constants';
import NetInfo from '@react-native-community/netinfo';
import { useTheme } from "@/app/rootFolder/properties/themecontext";

const { height, width} = Dimensions.get("window");

// Storage key for tab bar visibility
const TAB_BAR_VISIBILITY_KEY = "tab_bar_visible";
// Theme storage key for AsyncStorage
const THEME_STORAGE_KEY = "app_selected_theme";

const HUGGINGFACE_API_KEY = process.env.HUGGINGFACE_API_KEY;

// Define the structure of the API response
type Message = {
  role?: 'system' | 'user' | 'assistant';
  text: string;
  sender: 'user' | 'bot';
  timestamp: string;
};

interface APIResponse {
  choices?: { message: { content: string } }[];
  error?: string;
}

type ChatbotStackParamList = {
  ChatbotStart: undefined;
  ChatbotPage: undefined;
  ChatbotHistoryPage: undefined;
};

// Local session/message types
interface LocalChatbotMessage {
  text: string;
  sender: 'user' | 'bot';
  timestamp: string;
  role?: 'system' | 'user' | 'assistant';
}

interface LocalChatbotSession {
  sessionId: string;
  startTime: string;
  endTime?: string;
  messages: LocalChatbotMessage[];
}

async function saveLocalChatSession(session: LocalChatbotSession) {
  const sessions = await AsyncStorage.getItem('chatbot_sessions');
  const sessionsArr = sessions ? JSON.parse(sessions) : [];
  sessionsArr.push(session);
  await AsyncStorage.setItem('chatbot_sessions', JSON.stringify(sessionsArr));
}

function getChatbotXpDateKey(user: { user_id: number; nickname?: string } | null) {
  if (!user || !user.user_id) return null;
  return `lastChatbotXpClaimDate_${user.user_id}`;
}

export default function ChatbotPage() {
  const [messages, setMessages] = useState<Message[]>([
    { text: "Hey there! I'm Moodi, your AI friend! Just checking in—how's your day?", sender: "bot", role: "assistant", timestamp: new Date().toISOString() }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { width, height } = useWindowDimensions();
  const scrollViewRef = useRef<ScrollView>(null);
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [currentSession, setCurrentSession] = useState<ChatbotSession | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const navigation = useNavigation<NativeStackNavigationProp<ChatbotStackParamList>>();
  const [sessionStartTime, setSessionStartTime] = useState<string>(new Date().toISOString());
  const [showClaimXP, setShowClaimXP] = useState(false);
  const [pendingXP, setPendingXP] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);
  const [totalXp, setTotalXp] = useState<number>(0);
  const [shouldReturnToStart, setShouldReturnToStart] = useState(false);
  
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

  // Add safety mechanism to ensure tab bar is shown when navigating away
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', async (e) => {
      // Make sure the tab bar is visible when leaving this screen
      await AsyncStorage.removeItem(TAB_BAR_VISIBILITY_KEY);
    });
    
    return unsubscribe;
  }, [navigation]);

  // Load user and start session
  useEffect(() => {
    const init = async () => {
      // Load local chat history
      let localMessages = await getLocalChatHistory();
      if (localMessages && localMessages.length > 0) {
        // Ensure all messages have a timestamp and role
        const normalizedMessages: Message[] = localMessages.map((msg: any) => ({
          ...msg,
          timestamp: msg.timestamp || new Date().toISOString(),
          role: msg.role || (msg.sender === 'user' ? 'user' : 'assistant'),
        }));
        setMessages(normalizedMessages);
      }
      // Get user from local storage
      const user = await getUserFromLocalStorage();
      console.log('Loaded user:', user);
      if (user && user.user_id) {
        setUserId(user.user_id.toString());
        // Start a new chatbot session
        const session = await startChatbotSession();
        console.log('Started chatbot session:', session);
        if (session && session.chat_session_id) {
          setCurrentSession(session);
        } else {
          // Session creation failed
          console.warn('Failed to start chatbot session. Please try again later.');
        }
      } else {
        alert('User not found. Please log in again.');
      }
      setSessionStartTime(new Date().toISOString());
      setInitializing(false);
    };
    init();
  }, []);

  // Handler for when XP claim is completed
  useEffect(() => {
    if (shouldReturnToStart && !showClaimXP) {
      // Reset the flag
      setShouldReturnToStart(false);
      
      // Navigate back to start conversation screen
      // Using reset action to clear navigation stack
      navigation.reset({
        index: 0,
        routes: [{ name: 'ChatbotStart' }],
      });
    }
  }, [shouldReturnToStart, showClaimXP, navigation]);

  // Auto scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollViewRef.current) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  // Sync XP on mount and when online
  useEffect(() => {
    let unsubscribe: any;
    const loadUserXP = async () => {
      const user = await getUserFromLocalStorage();
      if (user) {
        const netState = await NetInfo.fetch();
        if (!netState.isConnected) {
          // Optionally: set a state to show offline mode in the UI
          // setIsOffline(true);
          return;
        }
        try {
          await syncAllPendingXP(user.user_id);
          const { current_xp } = await fetchUserXP(user.user_id);
          const pending = await getTotalPendingXP();
          setTotalXp((current_xp || 0) + pending);
        } catch (error) {
          if (netState.isConnected) {
            console.error('Error fetching XP:', error);
          }
        }
      }
    };
    loadUserXP();
    unsubscribe = NetInfo.addEventListener(state => {
      if (state.isConnected) {
        loadUserXP();
      }
    });
    return () => { if (unsubscribe) unsubscribe(); };
  }, []);

  const sendMessage = async () => {
    if (input.trim() === "") return;

    // Add user message to chat
    const userMessage: Message = { text: input, sender: "user", role: "user", timestamp: new Date().toISOString() };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setIsLoading(true);
    setInput("");

    try {
      // Prepare messages for API call, converting to the format required by the API
      const apiMessages = updatedMessages
        .filter(msg => msg.role !== undefined)
        .map(msg => ({
          role: msg.role && msg.role.toString() === 'bot' ? 'assistant' : msg.role,
          content: msg.text
        }));

      // Prepend system message
      const systemMessage = {
        role: 'system',
        content: 'You are Moodi, an empathetic, warm, and understanding AI friend who listens and responds with genuine care and warmth. Maintain a warm, inviting tone at all times, but try not to ask too much questions after every prompt. You aim to be conversational, and natural, avoiding lengthy or overly formal responses. Focus on clean, brief, and relevant answers while maintaining an empathetic, friendly tone. Avoid flowery language, overly long explanations, and unnecessary details. If a question does not make any sense, or is not factually coherent, explain why instead of answering something not correct. If you do not know the answer to a question, please do not share false information. You also recognize that while you have potential for mental health support, you cannot replace professional therapists.'
      };

      const response = await fetch('https://router.huggingface.co/novita/v3/openai/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer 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', // Hugging Face API token
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            systemMessage,
            ...apiMessages
          ],
          max_tokens: 300, // Shorter responses
          temperature: 0.7, // Balanced creativity
          top_p: 0.9, // Balanced diversity
          model: 'meta-llama/llama-3.3-70b-instruct',
        }),
      });

      const data = await response.json();
      setIsLoading(false);

      if (data.error) {
        // Handle API error
        const errorMessage: Message = { 
          text: 'Sorry, there was an error processing your message.', 
          sender: "bot",
          role: "assistant",
          timestamp: new Date().toISOString()
        };
        setMessages((prevMessages) => [...prevMessages, errorMessage]);
      } else if (data.choices && data.choices[0] && data.choices[0].message) {
        // Add bot response to chat
        const botMessage: Message = { 
          text: data.choices[0].message.content || 'No response received.', 
          sender: "bot",
          role: "assistant",
          timestamp: new Date().toISOString()
        };
        setMessages((prevMessages) => [...prevMessages, botMessage]);
      } else {
        // Handle unexpected response format
        const unexpectedMessage: Message = { 
          text: 'Unexpected response from the AI.', 
          sender: "bot",
          role: "assistant",
          timestamp: new Date().toISOString()
        };
        setMessages((prevMessages) => [...prevMessages, unexpectedMessage]);
      }
    } catch (error) {
      setIsLoading(false);
      // Handle network or other errors
      const errorMessage: Message = { 
        text: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`, 
        sender: "bot",
        role: "assistant",
        timestamp: new Date().toISOString()
      };
      setMessages((prevMessages) => [...prevMessages, errorMessage]);
    }
  };
  
  // Function to handle END button press
  const handleEndChat = async () => {
    // Save the current session to local storage
    const session: LocalChatbotSession = {
      sessionId: sessionStartTime,
      startTime: sessionStartTime,
      endTime: new Date().toISOString(),
      messages: messages.map((msg) => ({ ...msg, timestamp: new Date().toISOString() })),
    };
    await saveLocalChatSession(session);
    setSessionStartTime(new Date().toISOString()); // Start a new session
    setRatingModalVisible(true);
    
    // Note: The tab bar remains hidden at this point and will be shown 
    // after the rating is submitted via the ChatbotRatingModal
  };

  // Function to go to History
  const goToHistory = () => {
    navigation.navigate('ChatbotHistoryPage');
  };

  // Function to handle rating submission
  const handleRatingSubmit = async (rating: number, feedback: string) => {
    try {
      // First, hide the rating modal
      setRatingModalVisible(false);

      if (currentSession?.chat_session_id) {
        // End the session
        await endChatbotSession(currentSession.chat_session_id!);
        // Save the rating
        await addChatbotRating(currentSession.chat_session_id!, rating, feedback);
        console.log("Chat session ended and rated:", rating, feedback);
      }

      // Get user and check if they've claimed XP today
      const user = await getUserFromLocalStorage();
      if (!user || !user.user_id) {
        console.warn('No valid user for chatbot XP claim.');
        return;
      }
      
      const userKey = getChatbotXpDateKey(user);
      if (!userKey) {
        console.warn('No valid userKey for chatbot XP claim.');
        return;
      }

      const todayDateString = format(new Date(), "yyyy-MM-dd");
      const lastChatbotXpClaimDate = await AsyncStorage.getItem(userKey);
      
      // Debug logs
      console.log("XP Check:", {
        lastClaim: lastChatbotXpClaimDate, 
        today: todayDateString,
        shouldShow: lastChatbotXpClaimDate !== todayDateString
      });

      // If they haven't claimed XP today (lastChatbotXpClaimDate is null or different date)
      if (!lastChatbotXpClaimDate || lastChatbotXpClaimDate !== todayDateString) {
        // Set pending XP and show claim modal
        console.log("Setting XP claim modal to visible");
        setPendingXP(20);
        
        // Add to pending XP
        await addPendingChatbotXP(20);
        
        // Update XP display
        try {
          const netState = await NetInfo.fetch();
          if (netState.isConnected) {
            await syncAllPendingXP(user.user_id);
            const { current_xp } = await fetchUserXP(user.user_id);
            const pending = await getTotalPendingXP();
            setTotalXp((current_xp || 0) + pending);
          } else {
            const pending = await getTotalPendingXP();
            setTotalXp((await fetchUserXP(user.user_id)).current_xp + pending);
          }
        } catch (error) {
          console.error("Error updating XP display:", error);
        }
        
        // Important: Set flag to return to start after claiming
        setShouldReturnToStart(true);
        
        // Show the claim modal - must be after all other state settings
        setShowClaimXP(true);
      } else {
        // They've already claimed today, just navigate back to start
        console.log("User already claimed XP today, navigating to start");
        navigation.reset({
          index: 0,
          routes: [{ name: 'ChatbotStart' }],
        });
      }
    } catch (error) {
      console.error("Error in rating submission:", error);
      const netState = await NetInfo.fetch();
      if (netState.isConnected) {
        setIsLoading(false);
        // Handle network or other errors
        const errorMessage: Message = { 
          text: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`, 
          sender: "bot",
          role: "assistant",
          timestamp: new Date().toISOString()
        };
        setMessages((prevMessages) => [...prevMessages, errorMessage]);
      }
    } finally {
      // Reset for a new session (in case we stay in this screen)
      setCurrentSession(null);
      setMessages([
        { text: "Hey there! I'm Moodi, your AI friend! Just checking in—how's your day?", sender: "bot", role: "assistant", timestamp: new Date().toISOString() }
      ]);
      await saveLocalChatHistory([
        { text: "Hey there! I'm Moodi, your AI friend! Just checking in—how's your day?", sender: "bot", role: "assistant", timestamp: new Date().toISOString() } as Message
      ]);
      
      // Start a new session if we don't navigate away
      if (userId) {
        try {
          const session = await startChatbotSession();
          if (session && session.chat_session_id) {
            setCurrentSession(session);
            console.log("Started new chatbot session:", session.chat_session_id);
          }
        } catch (error) {
          console.error("Error starting new session:", error);
        }
      }
    }
  };

  // If still initializing, show loading
  if (initializing) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.background }}>
        <StatusBar style={theme.background === "#000000" ? "light" : "dark"} hidden={false} translucent backgroundColor="transparent" />
        <ActivityIndicator size="large" color={theme.buttonBg} />
        <Text style={{ color: theme.text, marginTop: 16 }}>Loading chat...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style={theme.background === "#000000" ? "light" : "dark"} hidden={false} translucent backgroundColor="transparent" />

      {/* Restore original background image */}
      <Image
        source={images.chatbotbg}
        style={{
          position: "absolute",
          bottom: (height * -0.06) - 10,
          width: width,
          height: height * 1,
          resizeMode: "contain",
          opacity: 0.8, // Slightly transparent to allow theme to show through
        }}
      />

      {/* Top Bar with History Button */}
      <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'flex-end', paddingTop: 16, paddingHorizontal: 16 }}>
        {/* History Button on the top right */}
        <TouchableOpacity
          onPress={goToHistory}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: theme.calendarBg,
            borderRadius: 20,
            paddingVertical: 8,
            paddingHorizontal: 16,
            shadowColor: '#000',
            shadowOpacity: 0.1,
            shadowRadius: 2,
            elevation: 2,
          }}
        >
          <Ionicons name="time-outline" size={22} color={theme.buttonBg} style={{ marginRight: 6 }} />
          <Text style={{ color: theme.buttonBg, fontWeight: 'bold', fontSize: 16 }}>History</Text>
        </TouchableOpacity>
      </View>
      
      {/* Title centered below history button */}
      <View style={{ width: '100%', alignItems: 'center', marginTop: 16, marginBottom: 24 }}>
        <Text style={{ fontSize: 32, fontWeight: 'bold', color: theme.buttonBg }}>
          Chat with Moodi
        </Text>
      </View>

      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        <ScrollView 
          ref={scrollViewRef}
          style={{ flex: 1, paddingHorizontal: 16, paddingVertical: 8 }}
          contentContainerStyle={{ paddingBottom: 20 }}
        >
          {messages.map((msg, index) => {
            const isUser = msg.sender === "user";
            return (
              <View
                key={index}
                style={{
                  flexDirection: 'row',
                  justifyContent: isUser ? 'flex-end' : 'flex-start',
                  marginBottom: 12,
                }}
              >
                <View
                  style={{
                    backgroundColor: isUser ? theme.calendarBg : theme.accent1,
                    borderRadius: 18,
                    paddingVertical: 12,
                    paddingHorizontal: 16,
                    maxWidth: '80%',
                    alignSelf: isUser ? 'flex-end' : 'flex-start',
                  }}
                >
                  <Text style={{ 
                    color: isUser ? theme.text : theme.background, 
                    fontSize: 18 
                  }}>
                    {msg.text}
                  </Text>
                  <Text style={{ 
                    color: isUser ? theme.dimmedText : `${theme.background}90`, 
                    fontSize: 12, 
                    marginTop: 6, 
                    textAlign: isUser ? 'right' : 'left' 
                  }}>
                    {format(new Date(msg.timestamp), "hh:mm a - dd MMM yyyy")}
                  </Text>
                </View>
              </View>
            );
          })}
          {isLoading && (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 12 }}>
              <View style={{ 
                backgroundColor: theme.accent1, 
                borderRadius: 18, 
                paddingVertical: 12, 
                paddingHorizontal: 16, 
                maxWidth: '80%' 
              }}>
                <Text style={{ color: theme.background, fontSize: 18 }}>Typing...</Text>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input Field and Buttons */}
        <View style={{ paddingHorizontal: 16, paddingBottom: 24, backgroundColor: 'transparent' }}>
          {/* Chat Input */}
          <View style={{ 
            flexDirection: 'row', 
            alignItems: 'center', 
            backgroundColor: theme.calendarBg, 
            borderRadius: 32, 
            paddingHorizontal: 16, 
            paddingVertical: 8, 
            marginBottom: 12 
          }}>
            <TextInput
              style={{ 
                flex: 1, 
                color: theme.text, 
                fontSize: 18, 
                paddingVertical: 8 
              }}
              placeholder="Talk with Moodi..."
              placeholderTextColor={theme.dimmedText}
              value={input}
              onChangeText={setInput}
            />
            <TouchableOpacity 
              style={{ marginLeft: 8, padding: 10 }}
              onPress={sendMessage}
              disabled={isLoading}
            >
              <Ionicons name="send" size={20} color={theme.buttonBg} />
            </TouchableOpacity>
          </View>
          
          {/* End Chat Button - Below Input Field */}
          <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
            <TouchableOpacity
              style={{ 
                backgroundColor: theme.buttonBg, 
                borderRadius: 30, 
                paddingVertical: 12, 
                paddingHorizontal: 24,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: 150
              }}
              onPress={handleEndChat}
            >
              <Ionicons 
                name="power-outline" 
                size={22} 
                color={theme.background === "#000000" ? "#000000" : "#FFFFFF"} 
                style={{ marginRight: 8 }} 
              />
              <Text style={{ 
                color: theme.background === "#000000" ? "#000000" : "#FFFFFF", 
                fontWeight: 'bold', 
                fontSize: 16 
              }}>
                End Chat
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Rating Modal */}
      <Modal
        visible={ratingModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {/* Prevent closing by back button */}}
      >
        <ChatbotRatingModal 
          onSubmit={handleRatingSubmit} 
          visible={ratingModalVisible}
          // Modal can only be closed via the submit function
          theme={theme} // Pass theme to the rating modal
        />
      </Modal>

      {/* Claim XP Modal */}
      <Modal
        visible={showClaimXP}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowClaimXP(false)}
      >
        <View style={{ 
          flex: 1, 
          justifyContent: 'center', 
          alignItems: 'center', 
          backgroundColor: 'rgba(0,0,0,0.75)' 
        }}>
          <View style={{ 
            backgroundColor: theme.calendarBg, 
            borderRadius: 24, 
            padding: 28, 
            alignItems: 'center', 
            borderWidth: 1, 
            borderColor: theme.dimmedText,
            width: width * 0.9, 
            position: 'relative' 
          }}>
            {/* Confetti only when claimed */}
            {showConfetti && (
              <ConfettiCannon 
                count={250} 
                origin={{ x: width / 2, y: 0 }} 
                fadeOut={true} 
                autoStart={true}
                onAnimationEnd={() => {
                  setShowConfetti(false);
                  setShowClaimXP(false);
                  setPendingXP(0);
                }}
              />
            )}
            {/* Optional mascot image */}
            {images.moodiwave && (
              <Image
                source={images.moodiwave}
                style={{ width: 200, height: 120, marginBottom: 10 }}
                resizeMode="contain"
              />
            )}
            <Text style={{ 
              fontFamily: 'LeagueSpartan-Bold', 
              color: theme.buttonBg, 
              marginBottom: 10, 
              textAlign: 'center', 
              fontSize: 32 
            }}>
              Chat Complete!
            </Text>
            <Text style={{ 
              fontFamily: 'LeagueSpartan-Regular', 
              color: theme.text, 
              marginBottom: 25, 
              textAlign: 'center', 
              fontSize: 20 
            }}>
              Claim your {pendingXP} XP reward for chatting with Moodi!
            </Text>
            <View style={{ 
              flexDirection: 'row', 
              backgroundColor: theme.accent2, 
              borderRadius: 10, 
              padding: 10, 
              alignItems: 'center', 
              justifyContent: 'center', 
              marginBottom: 25 
            }}>
              <Text style={{ 
                fontFamily: 'LeagueSpartan-Bold', 
                color: theme.background, 
                textAlign: 'center', 
                fontSize: 28 
              }}>
                +{pendingXP} XP
              </Text>
            </View>
            <TouchableOpacity
              style={{ 
                backgroundColor: theme.buttonBg, 
                borderRadius: 30, 
                paddingVertical: 15, 
                paddingHorizontal: 40, 
                alignItems: 'center', 
                marginTop: 10 
              }}
              onPress={async () => {
                const todayDateString = format(new Date(), "yyyy-MM-dd");
                const user = await getUserFromLocalStorage();
                const userKey = getChatbotXpDateKey(user);
                if (!userKey) {
                  console.warn('No valid userKey for chatbot XP claim in claim button.');
                  setShowClaimXP(false);
                  setPendingXP(0);
                  return;
                }
                
                // Store the claimed date before showing confetti
                if (user) {
                  await ensureXpRowExists(user.user_id);
                  await awardUserXP(user.user_id, pendingXP);
                  // Mark as claimed for today
                  await AsyncStorage.setItem(userKey, todayDateString);
                }
                
                // Show confetti animation
                setShowConfetti(true);
              }}
            >
              <Text style={{ 
                fontFamily: 'LeagueSpartan-Bold', 
                color: theme.background === "#000000" ? "#000000" : "#FFFFFF", 
                fontSize: 25 
              }}>
                Claim XP
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}