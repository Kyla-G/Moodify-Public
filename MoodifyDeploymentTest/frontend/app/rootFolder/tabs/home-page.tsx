import { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ScrollView, Image, useWindowDimensions, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format, isSameDay, startOfWeek, endOfWeek, addWeeks, subWeeks, isWithinInterval, parseISO, subMonths, addMonths, startOfMonth, endOfMonth } from "date-fns";
import { LinearGradient } from "expo-linear-gradient";
import icons from "@/constants/icons";
import images from "@/constants/images";
import { useLocalSearchParams, useRouter } from "expo-router";
import XpStreakPopup from './streak-notif';
import { useTheme } from "@/app/rootFolder/properties/themecontext"; // Import the theme context
import { moodColors } from "@/app/services/type";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { 
  getUserFromLocalStorage, 
  saveUserToLocalStorage, 
  updateUserXP, 
  ensureXpRowExists, 
  fetchUserXP,
  STORAGE_KEYS,
  canClaimDailyXP,
  clearUserData,
  addPendingMoodXP,
  getTotalPendingXP,
  syncAllPendingXP
} from "@/app/services/userService";
import { MoodEntry as MoodEntryType } from "@/app/services/moodService";
import NetInfo from '@react-native-community/netinfo';

import MoodSelectionModal from "./mood-selection-modal";
import EmotionJournalModal from "./emotion-journal-modal";
import SummaryModal from "./summary-modal";
import WelcomeModal from "./welcome-modal";
import SettingsModal from "./settings-page"; // Import the settings modal
import { emitMoodEntryChanged, onMoodEntryChanged } from "@/app/services/moodSyncEvents";
import { 
  getLocalMoodEntries,
  addLocalMoodEntry,
  getLocalMoodEntryByDate,
  updateLocalMoodEntry,
  deleteLocalMoodEntry,
  MoodEntry 
} from "@/app/services/localMoodStorage";

const moodIcons: Record<string, any> = {
  rad: icons.MoodRad,
  good: icons.MoodGood,
  meh: icons.MoodMeh,
  bad: icons.MoodBad,
  awful: icons.MoodAwful,
};

// Map mood types to theme color properties
const moodToThemeMap: Record<string, string> = {
  "rad": "buttonBg",
  "good": "accent1",
  "meh": "accent2",
  "bad": "accent3",
  "awful": "accent4"
};

function getMoodXpDateKey(user: { user_id?: string | number } | null): string | null {
  if (!user || !user.user_id) return null;
  return `lastMoodXpClaimDate_${user.user_id}`;
}
export default function HomeScreen() {
  const router = useRouter(); // Add router
  // Use the theme context
  const { theme } = useTheme();
  
  // Toggle between daily, weekly, and monthly views
  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'monthly'>("weekly");
  
  const [selectedDate, setSelectedDate] = useState<Date>(new Date()); // Central date for both week and month views
  const [moodModalVisible, setMoodModalVisible] = useState<boolean>(false);
  const [emotionModalVisible, setEmotionModalVisible] = useState<boolean>(false);
  const [summaryModalVisible, setSummaryModalVisible] = useState<boolean>(false);
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [selectedEmotions, setSelectedEmotions] = useState<string[]>([]);
  const [journalEntry, setJournalEntry] = useState<string>("");
  const { width, height } = useWindowDimensions();
  const [expandedEntries, setExpandedEntries] = useState<Record<number, boolean>>({});
  const [isDatePickerVisible, setDatePickerVisible] = useState<boolean>(false);
  const [isTimePickerVisible, setTimePickerVisible] = useState<boolean>(false);
  const [entries, setEntries] = useState<MoodEntry[]>([]);
  const [filteredEntries, setFilteredEntries] = useState<MoodEntry[]>([]);
  const [xpHistory, setXpHistory] = useState<{ lastMoodEntryDate: string | null; lastChatbotRatingDate: string | null }>({
    lastMoodEntryDate: null,
    lastChatbotRatingDate: null
  });
  const [xpAmount, setXpAmount] = useState<number>(0);
  const [xpSource, setXpSource] = useState<string | null>(null);
  const params = useLocalSearchParams();
  const [welcomeModalVisible, setWelcomeModalVisible] = useState<boolean>(false);
  
  // Changed this line from const nickname = ... to state
  const [nickname, setNickname] = useState<string>("Friend");
  
  // Settings modal state
  const [settingsModalVisible, setSettingsModalVisible] = useState<boolean>(false);
  
  // XP popup state
  const [xpPopupVisible, setXpPopupVisible] = useState<boolean>(false);
  const [totalXp, setTotalXp] = useState<number>(0); 
  const [streak, setStreak] = useState<number>(0);
  
  // Add state for edit mode
  const [editingEntry, setEditingEntry] = useState<MoodEntry | null>(null);
  const [originalEntry, setOriginalEntry] = useState<MoodEntry | null>(null);
  
  // Add new effect to load nickname
  useEffect(() => {
    const loadUserData = async () => {
      try {
        // First try to get the user from local storage
        const user = await getUserFromLocalStorage();
        if (user) {
          // If user exists, try to get nickname from storage
          const storedNickname = await AsyncStorage.getItem(STORAGE_KEYS.NICKNAME);
          if (storedNickname) {
            // Use stored nickname if available
            setNickname(storedNickname);
          } else if (typeof params.nickname === 'string' && params.nickname) {
            // Fall back to params if no stored nickname
            setNickname(params.nickname);
          }
        }
      } catch (error) {
        console.error("Error loading user data:", error);
        // If there's an error, fall back to params nickname
        if (typeof params.nickname === 'string' && params.nickname) {
          setNickname(params.nickname);
        }
      }
    };
    
    loadUserData();
  }, [params.nickname]);
  
  // Fetch XP from Supabase and pending XP on mount and when online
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
          // Only log if online
          if (netState.isConnected) {
            console.error('Error fetching XP:', error);
          }
        }
      }
    };
    loadUserXP();
    // Listen for network changes to sync XP
    unsubscribe = NetInfo.addEventListener(state => {
      if (state.isConnected) {
        loadUserXP();
      }
    });
    return () => { if (unsubscribe) unsubscribe(); };
  }, []);
  // Load entries from API
  useEffect(() => {
    // Load mood entries from local storage
    const loadMoodEntries = async () => {
      try {
        console.log("Loading mood entries from local storage...");
        const entriesFromStorage = await getLocalMoodEntries();
        setEntries(entriesFromStorage || []);
      } catch (error) {
        console.error("Error loading mood entries:", error);
        setEntries([]);
      }
    };

    loadMoodEntries();
    // Listen for mood entry changes from other pages
    const off = onMoodEntryChanged(() => loadMoodEntries());
    return () => { off(); };
  }, []);
  
  // Filter entries based on selected view mode (daily, weekly or monthly)
  useEffect(() => {
    if (entries.length > 0) {
      let filteredList: MoodEntry[] = [];
      
      if (viewMode === "daily") {
        // Daily view - show only entries from the selected date
        filteredList = entries.filter((entry: MoodEntry) => {
          // Parse the date from the entry
          const entryDate = entry.timestamp ? new Date(entry.timestamp) : parseISO(entry.formattedDate!);
          // Check if it falls on the selected day
          return isSameDay(entryDate, selectedDate);
        });
      } else if (viewMode === "weekly") {
        const weekStart = startOfWeek(selectedDate, { weekStartsOn: 0 }); // Sunday
        const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 0 }); // Saturday
        
        filteredList = entries.filter((entry: MoodEntry) => {
          // Parse the date from the entry
          const entryDate = entry.timestamp ? new Date(entry.timestamp) : parseISO(entry.formattedDate!);
          // Check if it falls within the selected week
          return isWithinInterval(entryDate, { start: weekStart, end: weekEnd });
        });
      } else {
        // Monthly view
        const monthStart = startOfMonth(selectedDate);
        const monthEnd = endOfMonth(selectedDate);
        
        filteredList = entries.filter((entry: MoodEntry) => {
          // Parse the date from the entry
          const entryDate = entry.timestamp ? new Date(entry.timestamp) : parseISO(entry.formattedDate!);
          // Check if it falls within the selected month
          return isWithinInterval(entryDate, { start: monthStart, end: monthEnd });
        });
      }
      
      // Sort entries by timestamp in descending order (newest first)
      filteredList.sort((a, b) => {
        const dateA = a.timestamp ? new Date(a.timestamp) : parseISO(a.formattedDate!);
        const dateB = b.timestamp ? new Date(b.timestamp) : parseISO(b.formattedDate!);
        return dateB.getTime() - dateA.getTime();
      });
      
      setFilteredEntries(filteredList);
      // Reset expanded state when changing time periods
      setExpandedEntries({});
    } else {
      setFilteredEntries([]);
    }
  }, [selectedDate, entries, viewMode]);

  const toggleEntryExpansion = (index: number) => {
    setExpandedEntries(prev => ({ ...prev, [index]: !prev[index] }));
  };

  // Navigation functions
  const goToPrevious = () => {
    if (viewMode === "daily") {
      // For daily view, go to previous day
      setSelectedDate(prev => {
        const newDate = new Date(prev);
        newDate.setDate(prev.getDate() - 1);
        return newDate;
      });
    } else if (viewMode === "weekly") {
      setSelectedDate(subWeeks(selectedDate, 1));
    } else {
      setSelectedDate(subMonths(selectedDate, 1));
    }
  };
  
  const goToNext = () => {
    if (viewMode === "daily") {
      // For daily view, go to next day
      setSelectedDate(prev => {
        const newDate = new Date(prev);
        newDate.setDate(prev.getDate() + 1);
        return newDate;
      });
    } else if (viewMode === "weekly") {
      setSelectedDate(addWeeks(selectedDate, 1));
    } else {
      setSelectedDate(addMonths(selectedDate, 1));
    }
  };
  
  // Format for displaying the date range
  const getDateRangeText = () => {
    if (viewMode === "daily") {
      return format(selectedDate, "MMMM d, yyyy");
    } else if (viewMode === "weekly") {
      const weekStart = startOfWeek(selectedDate, { weekStartsOn: 0 });
      const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 0 });
      return `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d, yyyy")}`;
    } else {
      return format(selectedDate, "MMMM yyyy");
    }
  };

  // Toggle between daily, weekly and monthly views
  const toggleViewMode = () => {
    if (viewMode === "daily") {
      setViewMode("weekly");
    } else if (viewMode === "weekly") {
      setViewMode("monthly");
    } else {
      setViewMode("daily");
    }
  };

  const openMoodModal = () => {
    // Reset editing state
    setEditingEntry(null);
    setOriginalEntry(null);
    setSelectedMood(null);
    setSelectedEmotions([]);
    setJournalEntry("");
    setSelectedDate(new Date()); // Reset to current date/time when opening modal
    setMoodModalVisible(true);
  };
  const closeMoodModal = () => setMoodModalVisible(false);

  // Open settings modal
  const openSettingsModal = () => {
    setSettingsModalVisible(true);
  };

  // Close settings modal
  const closeSettingsModal = () => {
    setSettingsModalVisible(false);
  };

  const selectMood = (mood: string) => {
    setSelectedMood(mood);
    setMoodModalVisible(false);
    setEmotionModalVisible(true);
  };

  const selectEmotion = (emotion: string) => {
    setSelectedEmotions(prev => [...prev, emotion]);
  };

  const handleSaveEntry = async () => {
    // Set emotion modal to false and show summary modal
    setEmotionModalVisible(false);
    setTimeout(() => {
      setSummaryModalVisible(true);
    }, 300);
  };
  
  // Handle editing an entry
  const handleEditEntry = (entry: MoodEntry) => {
    // Save the original entry for reference
    setOriginalEntry({...entry});
    setEditingEntry(entry);
    
    // Pre-fill the form with entry data
    setSelectedMood(entry.mood);
    setSelectedEmotions(Array.isArray(entry.emotions) ? entry.emotions : []);
    setJournalEntry(entry.journal || "");
    if (entry.timestamp) {
      setSelectedDate(new Date(entry.timestamp));
    } else if (entry.logged_date) {
      setSelectedDate(new Date(entry.logged_date));
    }
    
    // Open the mood selection modal to start the edit flow
    setMoodModalVisible(true);
  };
  
  // Handle deleting an entry
  const handleDeleteEntry = async (entryId: string) => {
    Alert.alert(
      "Delete Entry",
      "Are you sure you want to delete this entry?",
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const success = await deleteLocalMoodEntry(entryId);
              if (success) {
                // Refresh the entries list
                const freshEntries = await getLocalMoodEntries();
                setEntries(freshEntries);
                emitMoodEntryChanged();
              } else {
                Alert.alert("Error", "Failed to delete entry. Please try again.");
              }
            } catch (error) {
              console.error("Error deleting entry:", error);
              Alert.alert("Error", "Something went wrong. Please try again.");
            }
          }
        }
      ]
    );
  };
  
  // Modified finalSaveEntry to handle both new entries and edits
  const finalSaveEntry = async () => {
    console.log("Starting finalSaveEntry...");
    setSummaryModalVisible(false);
    try {
      // Get current user for user_id
      const user = await getUserFromLocalStorage();
      if (!user) {
        console.error("No user found - cannot proceed with XP award");
        return;
      }
      
      const storedNickname = await AsyncStorage.getItem(STORAGE_KEYS.NICKNAME);
      if (!storedNickname) {
        console.error("No nickname found - cannot proceed with XP award");
        return;
      }
      
      let result: MoodEntry | null = null;
      
      // Check if we're editing an existing entry
      if (editingEntry && editingEntry.id) {
        // Update existing entry
        result = await updateLocalMoodEntry(editingEntry.id, {
          mood: selectedMood || "meh",
          emotions: selectedEmotions,
          journal: journalEntry,
          // Don't update timestamp to preserve the original entry time
        });
      } else {
        // Save new entry
        result = await addLocalMoodEntry(
          selectedMood || "meh",
          selectedEmotions,
          journalEntry,
          selectedDate,
          user.user_id.toString()
        );
      }
      
      if (result) {
        // Reload the full entries list
        const freshEntries = await getLocalMoodEntries();
        setEntries(freshEntries);
        
        emitMoodEntryChanged();
        
        // Only award XP for new entries, not edits
        if (!editingEntry) {
          try {
            const netState = await NetInfo.fetch();
            // Check if user can claim XP before showing popup
            let canClaim = true;
            if (netState.isConnected) {
              canClaim = await canClaimDailyXP(user.user_id, storedNickname);
            } else {
              // When offline, check last claimed date locally
              const today = new Date().toISOString().split('T')[0];
              const claimKey = `${STORAGE_KEYS.DAILY_XP_CLAIM}_${user.user_id}_${storedNickname}`;
              const lastClaimDate = await AsyncStorage.getItem(claimKey);
              canClaim = lastClaimDate !== today;
            }
            if (!canClaim) {
              console.log("User already claimed XP today - skipping popup");
              return;
            }
            // Add to pending XP and update last claimed date
            await addPendingMoodXP(5);
            const today = new Date().toISOString().split('T')[0];
            const claimKey = `${STORAGE_KEYS.DAILY_XP_CLAIM}_${user.user_id}_${storedNickname}`;
            await AsyncStorage.setItem(claimKey, today);
            // Get current XP
            const { current_xp, streak } = netState.isConnected ? await fetchUserXP(user.user_id) : { current_xp: 0, streak: 0 };
            const pending = await getTotalPendingXP();
            setTotalXp((current_xp || 0) + pending);
            setStreak((streak || 0) + 1);
            setXpAmount(5);
            setXpSource('mood_entry');
            setXpPopupVisible(true);
          } catch (xpError) {
            const netState = await NetInfo.fetch();
            if (netState.isConnected) {
              console.error("Error in XP award process:", xpError);
            }
          }
        }
      } else {
        console.warn("Could not save your mood entry. Please try again.");
      }
    } catch (error) {
      console.warn("Something went wrong. Please try again.");
    } finally {
      // Reset editing state
      setEditingEntry(null);
      setOriginalEntry(null);
      setJournalEntry("");
      setSelectedMood(null);
      setSelectedEmotions([]);
    }
  };
  const redirectToChatbot = () => {
    finalSaveEntry(); // Make sure we save the entry first
    Alert.alert("Redirecting", "Navigating to chatbot screen");
    // Implement actual navigation here
  };

  // Add a new function for chatbot rating
  const handleChatbotRating = () => {
    // Check if already earned XP for chatbot rating today
    const today = new Date();
    const todayDateString = format(today, "yyyy-MM-dd");
    const alreadyEarnedToday = xpHistory.lastChatbotRatingDate === todayDateString;
    
    if (!alreadyEarnedToday) {
      // Update XP (no streak update for chatbot rating)
      setTotalXp(prev => prev + 20);
      
      // Set XP popup info
      setXpAmount(20);
      setXpSource('chatbot_rating');
      
      // Record that XP was earned today
      setXpHistory(prev => ({
        ...prev,
        lastChatbotRatingDate: todayDateString
      }));
      
      // Show XP popup
      setXpPopupVisible(true);
    }
  };
  
  const closeXpPopup = () => {
    setXpPopupVisible(false);
  };
  
  useEffect(() => {
    // Show welcome popup if coming from nickname page
    if (params.showWelcome === "true") {
      setWelcomeModalVisible(true);
       
      const timer = setTimeout(() => {
        setWelcomeModalVisible(false);
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [params.showWelcome]);

  // Get mood color from theme with proper type checking
  const getMoodThemeColor = (mood: string) => {
    if (!mood) return theme.calendarBg;
    
    // Convert to lowercase for consistency
    const normalizedMood = mood.toLowerCase();
    
    // Type-safe access to theme map properties
    const themeProperty = normalizedMood === 'rad' ? 'buttonBg' :
                          normalizedMood === 'good' ? 'accent1' :
                          normalizedMood === 'meh' ? 'accent2' :
                          normalizedMood === 'bad' ? 'accent3' :
                          normalizedMood === 'awful' ? 'accent4' : undefined;
    
    if (themeProperty && theme[themeProperty]) {
      return theme[themeProperty];
    }
    
    // Fallback to hardcoded colors if not in theme
    return normalizedMood === 'rad' ? '#FF6B35' :
           normalizedMood === 'good' ? '#1A936F' :
           normalizedMood === 'meh' ? '#FFC914' :
           normalizedMood === 'bad' ? '#4C8577' :
           normalizedMood === 'awful' ? '#FF220C' : theme.calendarBg;
  };

  // Add logout function
  // DELETE THIS AFTER PROD - Temporary logout function for testing
  const handleLogout = async () => {
    try {
      await clearUserData(); // Clear all user data from AsyncStorage
      router.replace('/'); // Navigate back to root
    } catch (error) {
      console.warn('Failed to logout. Please try again.');
    }
  };
  
  // Helper function to get icon name based on view mode
  const getViewModeIcon = () => {
    if (viewMode === "daily") {
      return "today-outline";
    } else if (viewMode === "weekly") {
      return "calendar-outline";
    } else {
      return "calendar-number-outline";
    }
  };
  
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style="light" hidden={false} translucent backgroundColor="transparent" />

      {/* Background Image */}
      <Image
        source={images.homepagebg}
        style={{
          position: "absolute",
          bottom: (height * -0.06) - 40,
          width: width,
          height: height * 0.86,
          resizeMode: "contain",
        }}
      />
      {/* Header Navigation with Daily/Weekly/Monthly Toggle */}
      <View style={{ zIndex: 20 }}>
        <View style={{ 
          paddingHorizontal: width < 350 ? 12 : 20, 
          flexDirection: "row", 
          justifyContent: "space-between", 
          alignItems: "center", 
          width: "100%", 
          paddingTop: 24, 
          paddingBottom: 16 
        }}>
          <TouchableOpacity onPress={openSettingsModal}>
            <Ionicons name="settings-outline" size={width < 350 ? 22 : 28} color={theme.buttonBg} />
          </TouchableOpacity>
          <TouchableOpacity onPress={goToPrevious}>
            <Ionicons name="chevron-back-outline" size={width < 350 ? 22 : 28} color={theme.dimmedText} />
          </TouchableOpacity>
          <Text style={{ 
            color: theme.text, 
            fontFamily: "LeagueSpartan-Bold", 
            fontSize: width < 350 ? 18 : 22,
            flex: 1,
            textAlign: "center"
          }}>
            {getDateRangeText()}
          </Text>
          <TouchableOpacity onPress={goToNext}>
            <Ionicons name="chevron-forward-outline" size={width < 350 ? 22 : 28} color={theme.dimmedText} />
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleViewMode} style={{ paddingHorizontal: 5 }}>
            <Ionicons 
              name={getViewModeIcon()} 
              size={width < 350 ? 22 : 28} 
              color={theme.buttonBg} 
            />
          </TouchableOpacity>
        </View>
        
        {/* View Toggle */}
        <View style={{ 
          alignItems: "center", 
          paddingBottom: 10 
        }}>
          <View style={{ 
            flexDirection: "row", 
            backgroundColor: theme.calendarBg, 
            borderRadius: 16, 
            padding: 4, 
          }}>
            <TouchableOpacity
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 12,
                backgroundColor: viewMode === "daily" ? theme.buttonBg : "transparent",
              }}
              onPress={() => setViewMode("daily")}
            >
              <Text style={{ 
                color: viewMode === "daily" ? 
                  (theme.background === "#000000" ? "#000000" : "#FFFFFF") : 
                  theme.text,
                fontWeight: "600",
                fontSize: 14
              }}>
                Daily
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 12,
                backgroundColor: viewMode === "weekly" ? theme.buttonBg : "transparent",
              }}
              onPress={() => setViewMode("weekly")}
            >
              <Text style={{ 
                color: viewMode === "weekly" ? 
                  (theme.background === "#000000" ? "#000000" : "#FFFFFF") : 
                  theme.text,
                fontWeight: "600",
                fontSize: 14
              }}>
                Weekly
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 12,
                backgroundColor: viewMode === "monthly" ? theme.buttonBg : "transparent",
              }}
              onPress={() => setViewMode("monthly")}
            >
              <Text style={{ 
                color: viewMode === "monthly" ? 
                  (theme.background === "#000000" ? "#000000" : "#FFFFFF") : 
                  theme.text,
                fontWeight: "600",
                fontSize: 14
              }}>
                Monthly
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Gradient Overlay */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: height * 0.3,
          zIndex: 5,
        }}
      >
        <LinearGradient
          colors={[
            `${theme.background}E6`, // Add opacity
            `${theme.background}80`, // More transparent
            "transparent"
          ]}
          start={{ x: 0, y: 1 }}
          end={{ x: 0, y: 0 }}
          style={{ flex: 1 }}
        />
      </View>

      <ScrollView contentContainerStyle={{
          flexGrow: 1,
          alignItems: "center",
          paddingHorizontal: width < 350 ? 12 : 20,
        }}>
        <Text
          style={{ 
            color: theme.buttonBg, 
            fontFamily: "LeagueSpartan-Bold", 
            marginTop: height * 0.05,
            fontSize: width < 350 ? 40 : 55,
            textAlign: "center",
            letterSpacing: -3.5,
          }}>
          How are you feeling?
        </Text>

        {/* Add Mood Button */}
        <View style={{ 
          flex: 1, 
          justifyContent: "center", 
          alignItems: "center", 
          width: "100%", 
          paddingVertical: 40,
          marginBottom: 64
        }}>
          <TouchableOpacity
            onPress={openMoodModal}
            style={{
              width: width < 350 ? 60 : 80,
              height: width < 350 ? 60 : 80,
              backgroundColor: theme.calendarBg,
              borderRadius: 40,
              alignItems: "center",
              justifyContent: "center",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.25,
              shadowRadius: 3.84,
              elevation: 5
            }}>
            <Text style={{
              color: theme.buttonBg,
              fontSize: 60,
              top: -4,
            }}>
              +
            </Text>
          </TouchableOpacity>
        </View>
        {/* Mood Entries List */}
        <View
          style={{ 
            width: "100%", 
            paddingBottom: 96,
            marginTop: height * 0.2 
          }}
        >
          {filteredEntries.length > 0 ? (
            filteredEntries.map((entry, index) => {
              const moodIcon = moodIcons[entry.mood];
              const hasJournal = entry.journal && entry.journal.trim().length > 0;
              const isExpanded = expandedEntries[index];
              // Use theme colors for mood
              const moodColor = getMoodThemeColor(entry.mood);
              
              // Format timestamp for more precise time display when showing multiple entries per day
              const entryTime = entry.timestamp 
                ? format(new Date(entry.timestamp), "h:mm a") 
                : ('time' in entry && (entry as any).time) 
                  ? (entry as any).time 
                  : '';
                  
                  
              return (
                <View
                  key={index}
                  style={{ 
                    backgroundColor: theme.calendarBg, 
                    padding: 16, 
                    borderRadius: 20, 
                    marginBottom: 16, 
                    width: "100%",
                    paddingHorizontal: width < 350 ? 12 : 20,
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.22,
                    shadowRadius: 2.22,
                    elevation: 3
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Image
                      source={moodIcon}
                      style={{
                        width: width < 350 ? 35 : 45,
                        height: width < 350 ? 35 : 45,
                        marginRight: width < 350 ? 10 : 15,
                        resizeMode: "contain",
                        tintColor: moodColor
                      }}
                    />

                    <View style={{ flex: 1 }}>
                      <Text style={{
                        fontFamily: "LaoSansPro-Regular",
                        fontSize: width < 350 ? 12 : 15,
                        fontWeight: "600",
                        color: theme.text
                      }}>
                        {format(entry.timestamp ? new Date(entry.timestamp) : parseISO(entry.formattedDate!), "EEEE MMMM dd, yyyy")}
                      </Text>
                      <View style={{ flex: 1, marginTop: 12 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                          <View style={{ flexDirection: "row", alignItems: "center" }}>
                            <Text style={{
                              fontFamily: "LeagueSpartan-Bold",
                              fontSize: width < 350 ? 24 : 30,
                              fontWeight: "600",
                              color: moodColor,
                            }}>
                              {entry.mood}{" "}
                            </Text>
                            <Text style={{
                              fontFamily: "LaoSansPro-Regular", 
                              fontSize: width < 350 ? 11 : 13,
                              color: theme.text, 
                            }}>
                              {entryTime}
                            </Text>
                          </View>

                          {/* Changed label to "View Entry" */}
                          <TouchableOpacity 
                            onPress={() => toggleEntryExpansion(index)}
                            style={{ flexDirection: "row", alignItems: "center" }}
                          >
                            <Text style={{
                              fontFamily: "LaoSansPro-Regular", 
                              fontSize: width < 350 ? 12 : 14,
                              color: theme.dimmedText
                            }}>
                              {isExpanded ? "Hide" : "View Entry"}
                            </Text>
                            <Ionicons 
                              name={isExpanded ? "chevron-up" : "chevron-down"} 
                              size={width < 350 ? 14 : 18} 
                              color={theme.dimmedText} 
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>

                  {isExpanded && (
                    <View style={{ 
                      marginTop: 16, 
                      paddingTop: 12, 
                      borderTopWidth: 1, 
                      borderTopColor: `${theme.dimmedText}33` 
                    }}>
                      <Text style={{ 
                          color: theme.text, 
                          fontFamily: "LeagueSpartan", 
                          marginBottom: 8,
                          fontSize: width < 350 ? 16 : 18 
                        }}>
                          Feeling{' '}
                          {Array.isArray(entry.emotions) && entry.emotions.length > 0 && (
                            <Text style={{ color: moodColor }}>
                              {entry.emotions.join(', ')}
                            </Text>
                          )}
                        </Text>
                      
                      {hasJournal && (
                        <Text style={{ 
                          color: theme.text, 
                          fontFamily: "LeagueSpartan", 
                          marginTop: 8,
                          marginBottom: 16,
                          fontSize: width < 350 ? 16 : 18 
                        }}>
                          {entry.journal}
                        </Text>
                      )}

                      {/* Add Edit and Delete buttons */}
                      <View style={{ 
                        flexDirection: "row", 
                        justifyContent: "flex-end",
                        marginTop: 8
                      }}>
                        <TouchableOpacity
                          onPress={() => handleEditEntry(entry)}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            paddingVertical: 6,
                            paddingHorizontal: 12,
                            borderRadius: 20,
                            backgroundColor: `${theme.accent1}30`,
                            marginRight: 8
                          }}
                        >
                          <Ionicons name="pencil-outline" size={16} color={theme.accent1} style={{ marginRight: 4 }} />
                          <Text style={{
                            fontFamily: "LeagueSpartan",
                            fontSize: 14,
                            color: theme.accent1
                          }}>
                            Edit
                          </Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity
                          onPress={() => entry.id && handleDeleteEntry(entry.id)}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            paddingVertical: 6,
                            paddingHorizontal: 12,
                            borderRadius: 20,
                            backgroundColor: `${theme.accent4}30`
                          }}
                        >
                          <Ionicons name="trash-outline" size={16} color={theme.accent4} style={{ marginRight: 4 }} />
                          <Text style={{
                            fontFamily: "LeagueSpartan",
                            fontSize: 14,
                            color: theme.accent4
                          }}>
                            Delete
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          ) : (
            <View style={{ 
              backgroundColor: theme.calendarBg, 
              padding: 20, 
              borderRadius: 20, 
              marginTop: 10,
              alignItems: 'center',
              width: "100%",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.22,
              shadowRadius: 2.22,
              elevation: 3
            }}>
              <Ionicons 
                name="calendar-outline" 
                size={width < 350 ? 32 : 42} 
                color={theme.dimmedText} 
                style={{ marginBottom: 10 }}
              />
              <Text style={{ 
                color: theme.text, 
                fontFamily: "LeagueSpartan-Bold", 
                fontSize: width < 350 ? 16 : 18,
                textAlign: "center"
              }}>
                No entries for this {viewMode === "daily" ? "day" : viewMode === "weekly" ? "week" : "month"}
              </Text>
              <Text style={{ 
                color: theme.dimmedText, 
                fontFamily: "LaoSansPro-Regular", 
                fontSize: width < 350 ? 14 : 16,
                textAlign: "center",
                marginTop: 8
              }}>
                Tap the + button to add your mood entry
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
      {/* Modals - Pass theme to modals */}
      <WelcomeModal
        visible={welcomeModalVisible}
        onClose={() => setWelcomeModalVisible(false)}
        nickname={nickname.toString()}
      />

      <MoodSelectionModal
        visible={moodModalVisible}
        onClose={closeMoodModal}
        onSelectMood={selectMood}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        isDatePickerVisible={isDatePickerVisible}
        setDatePickerVisible={setDatePickerVisible}
        isTimePickerVisible={isTimePickerVisible}
        setTimePickerVisible={setTimePickerVisible}
        theme={theme}
        isEditing={!!editingEntry}
        originalEntry={originalEntry}
      />

      <EmotionJournalModal
        visible={emotionModalVisible}
        onBack={() => {
          setEmotionModalVisible(false);
          setSelectedEmotions([]);
          setJournalEntry("");
          setMoodModalVisible(true);
        }}
        onContinue={handleSaveEntry}
        selectedEmotions={selectedEmotions}
        setSelectedEmotions={setSelectedEmotions}
        journalEntry={journalEntry}
        setJournalEntry={setJournalEntry}
        theme={theme}
        selectedMood={selectedMood}
        isEditing={!!editingEntry}
        originalEntry={originalEntry}
      />

      <SummaryModal
        visible={summaryModalVisible}
        onClose={() => setSummaryModalVisible(false)}
        selectedMood={selectedMood || ''}
        selectedEmotions={selectedEmotions}
        selectedDate={selectedDate}
        onSaveEntry={finalSaveEntry}
        journalEntry={journalEntry}
        theme={theme}
        isEditing={!!editingEntry}
        originalEntry={originalEntry}
      />

      {/* Settings Modal - Pass updated nickname state to settings modal */}
      <SettingsModal
        visible={settingsModalVisible}
        onClose={closeSettingsModal}
        nickname={nickname.toString()}
      />

      {/* XP Streak Popup */}
      <XpStreakPopup 
        visible={xpPopupVisible}
        onClose={closeXpPopup}
        totalXp={totalXp}
        streak={streak}
        xpAmount={xpAmount}
        xpSource={xpSource as 'mood_entry' | 'chatbot_rating' | null}
        isPastDay={!!selectedDate && !isSameDay(selectedDate, new Date())}
      />
    </SafeAreaView>
  );
}
