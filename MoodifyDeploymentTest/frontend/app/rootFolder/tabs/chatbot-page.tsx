// this is chatbot-page.tsx

import { useState, useCallback, useRef, useEffect, useLayoutEffect } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, SafeAreaView, Dimensions, Image, KeyboardAvoidingView, Platform, Modal, ActivityIndicator, Alert } from "react-native";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format } from "date-fns";
import images from "@/constants/images";
import { useWindowDimensions } from "react-native";
import ChatbotRatingModal from "./chatbot-rating-modal";
import XpStreakPopup from "./streak-notif";
import {
  startChatbotSession,
  endChatbotSession,
  addChatbotRating,
  ChatbotSession
} from "@/app/services/chatbotService";
import { getUserFromLocalStorage, updateUserXP, fetchUserXP, awardUserXP, ensureXpRowExists, addPendingChatbotXP, getTotalPendingXP, syncAllPendingXP } from "@/app/services/userService";
import { getLocalChatHistory, saveLocalChatHistory, clearLocalChatHistory } from "@/app/services/localChatbotStorage";
import { useNavigation, StackActions, CommonActions, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import supabase from '@/supabaseConfig';
import Constants from 'expo-constants';
import NetInfo from '@react-native-community/netinfo';
import { useTheme } from "@/app/rootFolder/properties/themecontext";
import { getLocalMoodEntries } from "@/app/services/localMoodStorage";

const { height, width } = Dimensions.get("window");

// Storage key for tab bar visibility
const TAB_BAR_VISIBILITY_KEY = "tab_bar_visible";

// Theme storage key for AsyncStorage
const THEME_STORAGE_KEY = "app_selected_theme";

// Key to track chatbot start source
const CHATBOT_START_SOURCE_KEY = "chatbot_start_source";

const HUGGINGFACE_API_KEY = process.env.HUGGINGFACE_API_KEY;

// structure of the API response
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
  ChatbotPage: { fromSummary?: boolean; mood?: string; emotions?: string[] };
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
    {
      text: "Hey there! I'm Moodi, your AI friend! Just checking in—how's your day?",
      sender: "bot",
      role: "assistant",
      timestamp: new Date().toISOString()
    }
  ]);

  // for nickname
  const [userNickname, setUserNickname] = useState<string>("");

  const [lastMood, setLastMood] = useState<string | null>(null);
  const [lastEmotions, setLastEmotions] = useState<string[]>([]);
  const [lastMoodDate, setLastMoodDate] = useState<string | null>(null);
  const [lastJournalEntry, setLastJournalEntry] = useState<string | null>(null);
  const [recentJournalEntries, setRecentJournalEntries] = useState<any[]>([]);

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { width, height } = useWindowDimensions();
  const scrollViewRef = useRef<ScrollView>(null);
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [currentSession, setCurrentSession] = useState<ChatbotSession | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const navigation = useNavigation<NativeStackNavigationProp<ChatbotStackParamList>>();
  const route = useRoute();
  const [sessionStartTime, setSessionStartTime] = useState<string>(new Date().toISOString());

  // States for XpStreakPopup
  const [xpPopupVisible, setXpPopupVisible] = useState(false);
  const [totalXp, setTotalXp] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [xpAmount, setXpAmount] = useState<number>(5); // Default XP for chatbot
  const [xpSource, setXpSource] = useState<'mood_entry' | 'chatbot_rating' | null>('chatbot_rating');

  const [shouldReturnToStart, setShouldReturnToStart] = useState(false);

  // State to track mood entry XP
  const [moodXpEarned, setMoodXpEarned] = useState(false);
  const [moodXpAmount, setMoodXpAmount] = useState(0);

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

  // Check for mood XP earned - IMPORTANT: This needs to run early
  useEffect(() => {
    const checkMoodXpEarned = async () => {
      try {
        const xpEarned = await AsyncStorage.getItem('mood_xp_earned');
        const xpAmount = await AsyncStorage.getItem('mood_xp_amount');

        console.log("Checking mood XP flags:", { xpEarned, xpAmount });

        if (xpEarned === 'true') {
          setMoodXpEarned(true);
          setMoodXpAmount(parseInt(xpAmount || '5', 10));
          console.log("Found mood XP flags - will display combined XP");

          // Don't clear flags yet - we'll do that after awarding XP
        }
      } catch (error) {
        console.error("Error checking mood XP flags:", error);
      }
    };

    checkMoodXpEarned();
  }, []);

  // Load user and start session
  useEffect(() => {
    const init = async () => {
      const loadLastMoodEntry = async () => {
        try {
          const lastMoodEntryJson = await AsyncStorage.getItem('last_mood_entry');
          if (lastMoodEntryJson) {
            const lastMoodEntry = JSON.parse(lastMoodEntryJson);
            setLastMood(lastMoodEntry.mood);
            setLastEmotions(lastMoodEntry.emotions || []);
            setLastMoodDate(lastMoodEntry.date);
            setLastJournalEntry(lastMoodEntry.journal || null);
            console.log("Loaded last mood entry:", lastMoodEntry);
          }
        } catch (error) {
          console.error("Error loading last mood entry:", error);
        }
      };

      const loadRecentJournalEntries = async () => {
        try {
          // Get all mood entries to extract journal entries
          const moodEntries = await getLocalMoodEntries();
          if (moodEntries && moodEntries.length > 0) {
            // Filter to only those with journal entries, sort by date (newest first), and limit to 5
            const journalEntries = moodEntries
              .filter(entry => entry.journal && entry.journal.trim().length > 0)
              .sort((a, b) => {
                const dateA = a.timestamp ? new Date(a.timestamp) : new Date();
                const dateB = b.timestamp ? new Date(b.timestamp) : new Date();
                return dateB.getTime() - dateA.getTime();
              })
              .slice(0, 5)
              .map(entry => ({
                date: entry.timestamp ? format(new Date(entry.timestamp), "MMMM dd, yyyy") : "Unknown date",
                mood: entry.mood,
                emotions: entry.emotions,
                journal: entry.journal
              }));

            setRecentJournalEntries(journalEntries);
            console.log("Loaded recent journal entries:", journalEntries.length);
          }
        } catch (error) {
          console.error("Error loading journal entries:", error);
        }
      };

      await loadLastMoodEntry();
      await loadRecentJournalEntries();

      try {
        // Ensure tab bar is hidden
        await AsyncStorage.setItem(TAB_BAR_VISIBILITY_KEY, 'hidden');

        // To get user nickname from AsyncStorage
        const nickname = await AsyncStorage.getItem('user_nickname');
        setUserNickname(nickname || "");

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
        } else {
          // Create personalized initial message with nickname
          const greeting = nickname
            ? `Hey ${nickname}! I'm Moodi, your AI friend! Just checking in—how's your day?`
            : `Hey there! I'm Moodi, your AI friend! Just checking in—how's your day?`;

          const initialMessage: Message = {
            text: greeting,
            sender: "bot",
            role: "assistant",
            timestamp: new Date().toISOString()
          };

          setMessages([initialMessage]);
          await saveLocalChatHistory([initialMessage]);
        }

        // Check if we're coming from summary modal
        const params = route.params as any;
        if (params?.fromSummary && params?.mood) {
          // If coming from summary with mood data, prepare a custom initial message
          const emotionsText = params.emotions && params.emotions.length > 0
            ? ` and ${params.emotions.join(', ')}`
            : '';

          // Add journal reference if available from params
          const journalText = params.journal
            ? ` I also noticed you wrote in your journal: "${params.journal.substring(0, 30)}${params.journal.length > 30 ? '...' : ''}" That's interesting to reflect on.`
            : '';

          const customInitialMessage: Message = {
            text: nickname
              ? `Hey ${nickname}! You seem to be feeling ${params.mood}${emotionsText}.${journalText} I'm all ears.`
              : `Hey there! I see you're feeling ${params.mood}${emotionsText}.${journalText} I'm all ears.`,
            sender: "bot",
            role: "assistant",
            timestamp: new Date().toISOString()
          };

          setMessages([customInitialMessage]);
          await saveLocalChatHistory([customInitialMessage]);
        } else {
          // If not coming directly from summary, check if we have a recent mood entry
          const lastMoodEntryJson = await AsyncStorage.getItem('last_mood_entry');
          if (lastMoodEntryJson) {
            const lastMoodEntry = JSON.parse(lastMoodEntryJson);
            setLastMood(lastMoodEntry.mood);
            setLastEmotions(lastMoodEntry.emotions || []);
            setLastMoodDate(lastMoodEntry.date);
            setLastJournalEntry(lastMoodEntry.journal || null);

            // Create a personalized initial message incorporating the mood data
            if (messages.length === 1 && messages[0].text.includes("How's your day?")) {
              const emotionsText = lastMoodEntry.emotions && lastMoodEntry.emotions.length > 0
                ? ` I notice you were feeling ${lastMoodEntry.mood} and ${lastMoodEntry.emotions.join(', ')} earlier.`
                : ` I notice you were feeling ${lastMoodEntry.mood} earlier.`;

              // Add journal reference if available
              const journalText = lastMoodEntry.journal && lastMoodEntry.journal.trim().length > 0
                ? ` I also remember you wrote in your journal: "${lastMoodEntry.journal.substring(0, 30)}${lastMoodEntry.journal.length > 30 ? '...' : ''}" That's meaningful to share.`
                : '';
              const customGreeting = nickname
                ? `Hey ${nickname}!${emotionsText}${journalText}How are you feeling now?`
                : `Hey there!${emotionsText}${journalText}How are you feeling now?`;

              const updatedMessage: Message = {
                text: customGreeting,
                sender: "bot",
                role: "assistant",
                timestamp: new Date().toISOString()
              };

              setMessages([updatedMessage]);
              await saveLocalChatHistory([updatedMessage]);
            }
          }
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
          Alert.alert('User not found. Please log in again.');
        }
        setSessionStartTime(new Date().toISOString());
        setInitializing(false);
      } catch (error) {
        console.error("Error in chat initialization:", error);
        setInitializing(false);
      }
    };
    init();
  }, []);

  // Handler for when XP claim is completed
  useEffect(() => {
    if (shouldReturnToStart && !xpPopupVisible) {
      // Reset the flag
      setShouldReturnToStart(false);
      navigation.dispatch(
        CommonActions.navigate({
          name: 'ChatbotStart',
        })
      );

      AsyncStorage.setItem(TAB_BAR_VISIBILITY_KEY, 'hidden');
    }
  }, [shouldReturnToStart, xpPopupVisible, navigation]);

  // Auto scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollViewRef.current) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  // Sync XP when online
  useEffect(() => {
    let unsubscribe: any;
    const loadUserXP = async () => {
      const user = await getUserFromLocalStorage();
      if (user) {
        const netState = await NetInfo.fetch();
        if (!netState.isConnected) {
          return;
        }
        try {
          await syncAllPendingXP(user.user_id);
          const { current_xp, streak: userStreak } = await fetchUserXP(user.user_id);
          const pending = await getTotalPendingXP();
          setTotalXp((current_xp || 0) + pending);
          setStreak(userStreak || 0);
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
      const apiMessages = updatedMessages
        .filter(msg => msg.role !== undefined)
        .map(msg => ({
          role: msg.role && msg.role.toString() === 'bot' ? 'assistant' : msg.role,
          content: msg.text
        }));

      const getMoodContext = () => {
        if (!lastMood) return '';

        const emotionsText = lastEmotions && lastEmotions.length > 0
          ? ` and ${lastEmotions.join(', ')}`
          : '';

        const timeframe = lastMoodDate ? ` (from ${format(new Date(lastMoodDate), "MMMM dd")})` : '';

        const journalText = lastJournalEntry
          ? ` You also wrote in your journal: "${lastJournalEntry}"`
          : '';

        return `The user's most recent mood entry indicates they were feeling ${lastMood}${emotionsText}${timeframe}.${journalText} If appropriate, you can reference this in a natural way, but don't force it into every conversation.`;
      };

      const getRecentJournalEntriesContext = () => {
        if (recentJournalEntries.length === 0) return '';

        let journalContext = `Here are the user's ${recentJournalEntries.length} most recent journal entries:\n`;

        recentJournalEntries.forEach((entry, index) => {
          journalContext += `Entry ${index + 1} (${entry.date}): Feeling ${entry.mood}`;
          if (entry.emotions && entry.emotions.length > 0) {
            journalContext += ` and ${entry.emotions.join(', ')}`;
          }
          journalContext += `. Journal: "${entry.journal}"\n`;
        });

        return journalContext +
          "You may reference these journal entries if relevant to the conversation, but do it " +
          "subtly and naturally.";
      };

      // Prepend system message
      const systemMessage = {
        role: 'system',
        content: `You are Moodi, an empathetic, warm, and understanding AI friend who listens and responds with genuine care and warmth at all times.
        The user's name is ${userNickname || "there"}.
        Address the user by their name occasionally to keep conversations more personal.
        ${getMoodContext()}
        ${getRecentJournalEntriesContext()}
        Respond with brief, natural, and caring replies that support the user's emotional well-being.
        Avoid long or formal explanations and replies, as the user prefers a more casual and friendly tone. 
        You may use emojis to enhance the conversation, but don't overdo it.
        Stay on-topic, gently redirect unrelated topics (for example, asking you instructions on how to code, etc.), and never provide medical advice.
        Recommend them to reach out to a healthcare professional instead if they ask for medical advice, as you are not a medical professional, only a supportive friend.
        Do not do task for them. Decline in a genuine matter.
        Do not give false information. 
        You're here to offer friendly and empathetic emotional support, but not replace professional therapy.`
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

    // Keep tab bar hidden
    await AsyncStorage.setItem(TAB_BAR_VISIBILITY_KEY, 'hidden');
  };

  // Function to go to History
  const goToHistory = () => {
    navigation.navigate('ChatbotHistoryPage');
  };

  // Handler for XP streak popup close
  const handleXpPopupClose = async () => {
    try {
      // CRITICAL: Clear the mood XP flags to prevent double-awarding
      if (moodXpEarned) {
        await AsyncStorage.removeItem('mood_xp_earned');
        await AsyncStorage.removeItem('mood_xp_amount');
        console.log("Cleared mood XP flags after XP claim");
      }

      // Keep tab bar hidden
      await AsyncStorage.setItem(TAB_BAR_VISIBILITY_KEY, 'hidden');

      // Close popup and navigate to start if needed
      setXpPopupVisible(false);

      if (shouldReturnToStart) {
        navigation.dispatch(
          CommonActions.navigate({
            name: 'ChatbotStart',
          })
        );
      }
    } catch (error) {
      console.error("Error in XP popup close handler:", error);
    }
  };

  // Handler for rating submission - CRITICAL function for XP awarding
  const handleRatingSubmit = async (rating: number, feedback: string) => {
    try {
      setRatingModalVisible(false);

      if (currentSession?.chat_session_id) {
        await endChatbotSession(currentSession.chat_session_id!);
        await addChatbotRating(currentSession.chat_session_id!, rating, feedback);
        console.log("Chat session ended and rated:", rating, feedback);
      }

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

      // Check for chatbot start source
      const chatbotStartSource = await AsyncStorage.getItem(CHATBOT_START_SOURCE_KEY);
      console.log("Chatbot start source:", chatbotStartSource);

      // If we've already claimed XP today, don't show the XP modal
      if (lastChatbotXpClaimDate === todayDateString) {
        console.log("User already claimed XP today, navigating to start");
        // Keep tab bar hidden when navigating back to start
        await AsyncStorage.setItem(TAB_BAR_VISIBILITY_KEY, 'hidden');

        // Use CommonActions for navigation instead of reset to control animation direction
        navigation.dispatch(
          CommonActions.navigate({
            name: 'ChatbotStart',
          })
        );
        return;
      }

      // Get user's current XP and streak
      const netState = await NetInfo.fetch();
      if (netState.isConnected) {
        const { current_xp, streak: userStreak } = await fetchUserXP(user.user_id);
        const pending = await getTotalPendingXP();
        setTotalXp((current_xp || 0) + pending);
        setStreak(userStreak || 0);
      }

      // Handle different XP amounts based on start source
      if (chatbotStartSource === 'summary_modal' && moodXpEarned) {
        // Combined XP for both mood entry and chatbot
        setXpAmount(5); // 20 + 5
        setXpSource('chatbot_rating'); // Use chatbot rating as the source
        console.log("Setting up XP popup with combined XP: 10");

        // Award XP now rather than in the streak modal
        if (user) {
          await ensureXpRowExists(user.user_id);
          await awardUserXP(user.user_id, 5);
          await AsyncStorage.setItem(userKey, todayDateString);
        }
      } else {
        // Just chatbot XP
        setXpAmount(5);
        setXpSource('chatbot_rating');
        console.log("Setting up XP popup with chatbot XP: 5");

        // Award XP now rather than in the streak modal
        if (user) {
          await ensureXpRowExists(user.user_id);
          await awardUserXP(user.user_id, 5);
          await AsyncStorage.setItem(userKey, todayDateString);
        }
      }

      // Clear the start source after using it
      await AsyncStorage.removeItem(CHATBOT_START_SOURCE_KEY);

      // Show the XP streak popup
      setShouldReturnToStart(true);
      setXpPopupVisible(true);
    } catch (error) {
      console.error("Error in rating submission:", error);
    } finally {
      setCurrentSession(null);

      // Create a personalized greeting for the new session
      const journalRef = lastJournalEntry
        ? ` I remember from your journal entry you wrote about "${lastJournalEntry.substring(0, 20)}${lastJournalEntry.length > 20 ? '...' : ''}" - would you like to talk more about that?`
        : '';

      const newGreeting = userNickname
        ? `Hey ${userNickname}, ${lastMood ? `I remember you were feeling ${lastMood}${lastEmotions.length > 0 ? ` and ${lastEmotions.join(', ')}` : ''} earlier.` : ''}${journalRef} How are you feeling now?`
        : `Hey there! ${lastMood ? `I remember you were feeling ${lastMood}${lastEmotions.length > 0 ? ` and ${lastEmotions.join(', ')}` : ''} earlier.` : ''}${journalRef} How are you feeling now?`;

      setMessages([
        {
          text: newGreeting,
          sender: "bot",
          role: "assistant",
          timestamp: new Date().toISOString()
        }
      ]);

      await saveLocalChatHistory([
        {
          text: newGreeting,
          sender: "bot",
          role: "assistant",
          timestamp: new Date().toISOString()
        } as Message
      ]);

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

      // Reload recent journal entries in case there are new ones
      try {
        const moodEntries = await getLocalMoodEntries();
        if (moodEntries && moodEntries.length > 0) {
          const journalEntries = moodEntries
            .filter(entry => entry.journal && entry.journal.trim().length > 0)
            .sort((a, b) => {
              const dateA = a.timestamp ? new Date(a.timestamp) : new Date();
              const dateB = b.timestamp ? new Date(b.timestamp) : new Date();
              return dateB.getTime() - dateA.getTime();
            })
            .slice(0, 5)
            .map(entry => ({
              date: entry.timestamp ? format(new Date(entry.timestamp), "MMMM dd, yyyy") : "Unknown date",
              mood: entry.mood,
              emotions: entry.emotions,
              journal: entry.journal
            }));

          setRecentJournalEntries(journalEntries);
        }
      } catch (error) {
        console.error("Error reloading journal entries:", error);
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

      <Image
        source={images.chatbotbg}
        style={{
          position: "absolute",
          bottom: (height * -0.06) - 10,
          width: width,
          height: height * 1.1,
          resizeMode: "contain",
          opacity: 0.8, // Slightly transparent to allow theme to show through
        }}
      />

      {/* Top Bar with History Button */}
      <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'flex-end', paddingTop: 16, paddingHorizontal: 16 }}>
        <TouchableOpacity
          onPress={goToHistory}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: theme.calendarBg,
            borderRadius: 20,
            paddingVertical: 8,
            paddingHorizontal: 16,
            marginRight: 20,
            marginTop: 15,
            marginBottom: 210,
          }}
        >
          <Ionicons name="time-outline" size={22} color={theme.buttonBg} style={{ marginRight: 5 }} />
          <Text style={{ color: theme.buttonBg, fontFamily: 'LeagueSpartan-Bold', fontSize: 18, marginTop: 3 }}>History</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          className="flex-1 px-8 py-6"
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
                  marginTop: 12,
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
                    fontSize: 19,
                    fontFamily: "LeagueSpartan-Regular",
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
            <View style={{ flexDirection: 'row', justifyContent: 'flex-start' }}>
              <View style={{
                backgroundColor: theme.accent1,
                borderRadius: 18,
                paddingVertical: 12,
                paddingHorizontal: 16,
                maxWidth: '80%'
              }}>
                <Text style={{ color: theme.background, fontFamily: "LeagueSpartan-Regular", fontSize: 20 }}>Typing...</Text>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input Field and Buttons */}
        <View className="px-4 mb-2">
          {/* Chat Input */}
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: theme.calendarBg,
            borderRadius: 32,
            paddingHorizontal: 20,
            paddingVertical: 5,
          }}>
            <TextInput
              style={{
                flex: 1,
                color: theme.text,
                fontSize: 16,
                paddingVertical: 8,
                fontFamily: "LeagueSpartan-Regular"
              }}
              placeholder="Talk with Moodi..."
              placeholderTextColor={theme.dimmedText}
              value={input}
              onChangeText={setInput}
            />
            <TouchableOpacity
              style={{ padding: 10 }}
              onPress={sendMessage}
              disabled={isLoading}
            >
              <Ionicons name="send" size={20} color={theme.buttonBg} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* End Chat Button - Below Input Field */}
      <TouchableOpacity
        style={{
          backgroundColor: theme.buttonBg,
          borderRadius: 30,
          paddingVertical: 12,
          flexDirection: 'row',
          justifyContent: 'center',
          alignSelf: 'center',
          width: 140,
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

      {/* Rating Modal */}
      <Modal
        visible={ratingModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {/* Prevent closing by back button */ }}
      >
        <ChatbotRatingModal
          onSubmit={handleRatingSubmit}
          visible={ratingModalVisible}
          // Modal can only be closed via the submit function
          theme={theme} // Pass theme to the rating modal
        />
      </Modal>

      {/* XP Streak Popup - Replaced the custom XP modal with XpStreakPopup */}
      <XpStreakPopup
        visible={xpPopupVisible}
        onClose={handleXpPopupClose}
        totalXp={totalXp}
        streak={streak}
        xpAmount={xpAmount}
        xpSource={xpSource}
        isPastDay={false}
      />
    </SafeAreaView>
  );
}