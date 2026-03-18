import { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format, subMonths, addMonths, startOfMonth, endOfMonth, eachDayOfInterval, getDay, subDays, addDays, isAfter, isSameDay, startOfDay } from "date-fns";
import { useWindowDimensions } from "react-native";
import { useTheme } from "@/app/rootFolder/properties/themecontext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import CalendarMoodModal from "./calendar-mood-modal";
import SettingsModal from "./settings-page"; // Import the settings modal component
import { getLocalMoodEntries, getLocalMoodEntryByDate, addLocalMoodEntry } from "@/app/services/localMoodStorage";
import { getUserFromLocalStorage, saveUserToLocalStorage, updateUserXP, fetchUserXP, getTotalPendingXP } from "@/app/services/userService";
import { useFocusEffect } from '@react-navigation/native';
import { emitMoodEntryChanged, onMoodEntryChanged } from "@/app/services/moodSyncEvents";
import NetInfo from '@react-native-community/netinfo';

// normalize dates for timezone
const normalizeDate = (date: Date | string): string => {
  if (!date) return "";
  // Create date and set to midnight in ph time
  const dateObj = new Date(date);
  dateObj.setHours(0, 0, 0, 0);
  return dateObj.toISOString().split('T')[0]; // YYYY-MM-DD format
};

import MoodRad from "@/assets/icons/MoodRad.png";
import MoodGood from "@/assets/icons/MoodGood.png";
import MoodMeh from "@/assets/icons/MoodMeh.png";
import MoodBad from "@/assets/icons/MoodBad.png";
import MoodAwful from "@/assets/icons/MoodAwful.png";
const moodIcons: Record<string, any> = {
  Rad: MoodRad,
  Good: MoodGood,
  Meh: MoodMeh,
  Bad: MoodBad,
  Awful: MoodAwful,
  rad: MoodRad,
  good: MoodGood,
  meh: MoodMeh,
  bad: MoodBad,
  awful: MoodAwful,
};
// Map mood to colors
const moodToThemeMap: Record<string, string> = {
  "rad": "buttonBg", 
  "good": "accent1", 
  "meh": "accent2", 
  "bad": "accent3", 
  "awful": "accent4",
  "Rad": "buttonBg",
  "Good": "accent1",
  "Meh": "accent2",
  "Bad": "accent3",
  "Awful": "accent4"
};

// daily affirmations
const affirmations = [
  "I celebrate my progress today",
  "Today I choose joy and positivity",
  "I am worthy of all good things",
  "Every day is a fresh start",
  "I am getting stronger each day",
  "My feelings are valid and important",
  "Small steps lead to big changes",
  "I deserve peace and happiness",
];

// Theme storage key for AsyncStorage
const THEME_STORAGE_KEY = "app_selected_theme";

// Define types for mood entries
interface MoodEntry {
  entry_id?: string;
  user_id: string;
  mood: string;
  emotions: string[];
  journal?: string;
  logged_date: string;
  created_at?: string;
  timestamp?: number;
  formattedDate?: string;
  streak?: number;
}

// Function to group entries by date
const groupEntriesByDate = (entries: MoodEntry[]): Record<string, MoodEntry[]> => {
  const groupedEntries: Record<string, MoodEntry[]> = {};
  
  entries.forEach(entry => {
    // Use normalized date as key
    const dateKey = normalizeDate(entry.logged_date);
    if (!groupedEntries[dateKey]) {
      groupedEntries[dateKey] = [];
    }
    groupedEntries[dateKey].push(entry);
  });
  
  // Sort entries within each day (newest first)
  for (const date in groupedEntries) {
    groupedEntries[date].sort((a, b) => {
      const timeA = a.timestamp ? new Date(a.timestamp).getTime() : new Date(a.logged_date).getTime();
      const timeB = b.timestamp ? new Date(b.timestamp).getTime() : new Date(b.logged_date).getTime();
      return timeB - timeA; // Descending (newest first)
    });
  }
  
  return groupedEntries;
};
export default function CalendarScreen() {
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const { width, height } = useWindowDimensions();
  const [view, setView] = useState("Calendar");
  const [selectedReward, setSelectedReward] = useState<string | null>(null);
  const [todayAffirmation, setTodayAffirmation] = useState("");
  const [calendarEntries, setCalendarEntries] = useState<MoodEntry[]>([]);
  const [moodMap, setMoodMap] = useState<Record<string, MoodEntry[]>>({});
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string>("Friend");
  const [currentDate, setCurrentDate] = useState(new Date()); // Store current date to check against future dates
  
  // State for viewing mood entry details
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [moodModalVisible, setMoodModalVisible] = useState(false);
  const [modalEditMode, setModalEditMode] = useState<'view' | 'edit'>('view');
  const [selectedDayEntries, setSelectedDayEntries] = useState<MoodEntry[]>([]);
  
  // Settings modal state
  const [settingsModalVisible, setSettingsModalVisible] = useState<boolean>(false);
  
  // Use the theme context
  const { theme, setThemeName } = useTheme();
  
  // User XP state
  const [userXP, setUserXP] = useState(0);
  // Functions to handle settings modal
  const openSettingsModal = () => {
    setSettingsModalVisible(true);
  };

  const closeSettingsModal = () => {
    setSettingsModalVisible(false);
  };
  
  // theme palettes - Autumn (default) theme
  const palettes = [
    {
      title: "🍂 Autumn Theme",
      themeName: "autumn",
      icon: "flame-outline",
      description: "Warm orange & red tones",
      color: "#FF6B35",
      requiredXP: 0, 
      unlocked: true
    },
    {
      title: "🌱 Spring Theme",
      themeName: "spring",
      icon: "leaf-outline",
      description: "Fresh green & yellow tones",
      color: "#5fa55a",
      requiredXP: 25, // Unlock at 25 XP
      unlocked: userXP >= 25
    },
    {
      title: "☀️ Summer Theme",
      themeName: "summer",
      icon: "sunny-outline",
      description: "Vibrant pink & purple",
      color: "#c266a7",
      requiredXP: 50, // Unlock at 50 XP
      unlocked: userXP >= 50
    },
    {
      title: "❄️ Winter Theme",
      themeName: "winter",
      icon: "snow-outline",
      description: "Cool blue & ice tones",
      color: "#4deeea",
      requiredXP: 75, // Unlock at 75 XP
      unlocked: userXP >= 75
    },
  ];
  // Load user data every time the page is focused or when userId changes
  useFocusEffect(
    useCallback(() => {
      const loadUserData = async () => {
        const user = await getUserFromLocalStorage();
        if (user) {
          setUserId(user.user_id.toString());
          if (user.nickname) {
            setNickname(user.nickname);
          }
          
          let supabaseXp = 0;
          let pendingXp = 0;
          const netState = await NetInfo.fetch();
          if (netState.isConnected) {
            const xpData = await fetchUserXP(user.user_id);
            supabaseXp = xpData.current_xp || 0;
          }
          pendingXp = await getTotalPendingXP();
          setUserXP(supabaseXp + pendingXp);
        } else {
          setUserId(null);
          setUserXP(0);
        }
      };
      loadUserData();
      
      // Update the current date
      setCurrentDate(new Date());
      
      // Also update on network change
      const unsubscribe = NetInfo.addEventListener(state => {
        if (state.isConnected) {
          loadUserData();
        }
      });
      return () => { 
        if (unsubscribe) unsubscribe(); 
      };
    }, [])
  );

  // Load saved theme from AsyncStorage on component mount
  useEffect(() => {
    const loadSavedTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme) {
          setThemeName(savedTheme);
          // Set the selected reward based on the saved theme
          const matchingPalette = palettes.find(p => p.themeName.toLowerCase() === savedTheme.toLowerCase());
          if (matchingPalette) {
            setSelectedReward(matchingPalette.title);
          }
        }
      } catch (error) {
        console.error("Error loading saved theme:", error);
      }
    };
    
    loadSavedTheme();
  }, []);

  useEffect(() => {
    // Get a random affirmation for the day
    const randomIndex = Math.floor(Math.random() * affirmations.length);
    setTodayAffirmation(affirmations[randomIndex]);
  }, []);
  // Load mood entries from API
  useEffect(() => {
    const loadEntries = async () => {
      try {
        setLoading(true);
        // Fetch entries from API
        const entries = await getLocalMoodEntries();
        const normalizedEntries = entries.map((entry: any) => ({
          ...entry,
          emotions: Array.isArray(entry.emotions)
            ? entry.emotions
            : typeof entry.emotions === "string"
              ? entry.emotions.split(",").map((e: string) => e.trim()).filter(Boolean)
              : [],
        }));
        
        // Group entries by date and sort them with newest first
        const grouped = groupEntriesByDate(normalizedEntries);
        setMoodMap(grouped);
        setCalendarEntries(normalizedEntries);
        console.log("Loaded entries:", normalizedEntries.length);
      } catch (error) {
        console.error("Error loading entries:", error);
      } finally {
        setLoading(false);
      }
    };
    loadEntries();
    // Listen for mood entry changes from other pages
    const off = onMoodEntryChanged(() => loadEntries());
    return () => { off(); };
  }, []);

  // Navigation for the month
  const goToPreviousMonth = () => setSelectedMonth(subMonths(selectedMonth, 1));
  const goToNextMonth = () => setSelectedMonth(addMonths(selectedMonth, 1));
  // Handle day selection with normalized date and prevent future date entries
  const handleDaySelect = (day: Date) => {
    // Check if the day is in the future
    if (isAfter(startOfDay(day), startOfDay(currentDate))) {
      // Do nothing if it's a future date
      return;
    }
    
    setSelectedDate(day);
    // Use normalized date for consistent timezone handling
    const dateKey = normalizeDate(day);
    
    // Get all entries for the selected date
    const dayEntries = moodMap[dateKey] || [];
    
    if (dayEntries.length > 0) {
      // Set view mode for existing entries
      setModalEditMode('view');
      // Pass all entries to the modal
      setSelectedDayEntries(dayEntries);
    } else {
      // New entry mode
      setModalEditMode('edit');
      setSelectedDayEntries([]);
    }
    setMoodModalVisible(true);
  };
  
  // Handle mood entry submission with normalized date
  const handleMoodSubmit = async (mood: string, emotions: string[], journal?: string) => {
    if (!selectedDate) return;
    
    try {
      // Create a normalized date object at midnight to avoid timezone issues
      const normalizedDate = new Date(selectedDate);
      normalizedDate.setHours(0, 0, 0, 0);
      
      const entry = await addLocalMoodEntry(
        mood,
        emotions,
        journal,
        normalizedDate
      );
      
      if (entry) {
        // Update local state
        const updatedEntries = await getLocalMoodEntries();
        // Normalize the entries to ensure emotions is always an array
        const normalizedEntries = updatedEntries.map(entry => ({
          ...entry,
          emotions: Array.isArray(entry.emotions) 
            ? entry.emotions 
            : typeof entry.emotions === 'string'
              ? entry.emotions.split(',').map(e => e.trim()).filter(Boolean)
              : []
        }));
        
        setCalendarEntries(normalizedEntries);
        
        // Emit the change event to update other pages
        emitMoodEntryChanged();
        
        // Close the modal
        setMoodModalVisible(false);
        
        // Update the mood map with the grouped entries
        const grouped = groupEntriesByDate(normalizedEntries);
        setMoodMap(grouped);
      }
    } catch (error) {
      console.error('Error submitting mood:', error);
    }
  };
  // Handle reward selection
  const handleRewardSelect = async (palette: any) => {
    if (palette.unlocked) {
      setSelectedReward(palette.title);
      setThemeName(palette.themeName);
      
      // Save the selected theme to AsyncStorage
      try {
        await AsyncStorage.setItem(THEME_STORAGE_KEY, palette.themeName);
        console.log("Theme saved:", palette.themeName);
      } catch (error) {
        console.error("Error saving theme:", error);
      }
    }
  };

  // Function to get mood color from theme
  const getMoodThemeColor = (mood: string) => {
    if (!mood) return theme.calendarBg;
    
    // Convert to lowercase for consistency
    const normalizedMood = mood.toLowerCase();
    
    // Get the theme property for the mood
    const themeProperty = moodToThemeMap[normalizedMood];
    
    // Return the color from the theme
    return themeProperty ? theme[themeProperty] : theme.calendarBg;
  };

  // Generate the calendar days for the selected month
  const firstDay = startOfMonth(selectedMonth);
  const lastDay = endOfMonth(selectedMonth);
  const daysInMonth = eachDayOfInterval({ start: firstDay, end: lastDay });
  const firstDayOffset = getDay(firstDay);

  const prevMonthDays = Array.from({ length: firstDayOffset }).map((_, index) =>
    subDays(firstDay, firstDayOffset - index)
  );

  const remainingSlots = (7 - ((daysInMonth.length + firstDayOffset) % 7)) % 7;
  const nextMonthDays = Array.from({ length: remainingSlots }).map((_, index) =>
    addDays(lastDay, index + 1)
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style="light" hidden={false} translucent backgroundColor="transparent" />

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
          <TouchableOpacity onPress={goToPreviousMonth}>
            <Ionicons name="chevron-back-outline" size={width < 350 ? 22 : 28} color={theme.dimmedText} />
          </TouchableOpacity>
          <Text style={{ 
            color: theme.text, 
            fontFamily: "LeagueSpartan-Bold", 
            fontSize: width < 350 ? 18 : 22, 
            flex: 1, 
            textAlign: "center" 
          }}>
            {format(selectedMonth, "MMMM yyyy")}
          </Text>
          <TouchableOpacity onPress={goToNextMonth}>
            <Ionicons name="chevron-forward-outline" size={width < 350 ? 22 : 28} color={theme.dimmedText} />
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setView(view === "Calendar" ? "Streak" : "Calendar")} style={{ paddingHorizontal: 5 }}>
            <Ionicons 
              name={view === "Calendar" ? "trophy-outline" : "calendar-outline"} 
              size={width < 350 ? 22 : 28} 
              color={theme.buttonBg} 
            />
          </TouchableOpacity>
        </View>
        {/* View Mode Toggle - Styled like HomeScreen's Weekly/Monthly toggle */}
        <View style={{ 
          alignItems: "center",
          marginBottom: 26
        }}>
          <View style={{ 
            flexDirection: "row", 
            backgroundColor: theme.calendarBg, 
            borderRadius: 16, 
            padding: 4
          }}>
            <TouchableOpacity
              style={{
                paddingHorizontal: 16,
                paddingVertical: 6,
                borderRadius: 12,
                backgroundColor: view === "Calendar" ? theme.buttonBg : "transparent",
              }}
              onPress={() => setView("Calendar")}
            >
              <Text style={{ 
                color: view === "Calendar" ? 
                  (theme.background === "#000000" ? "#000000" : "#FFFFFF") : 
                  theme.text,
                fontFamily: "LeagueSpartan-Bold",
                fontSize: 15
              }}>
                Calendar
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={{
                paddingHorizontal: 16,
                paddingVertical: 6,
                borderRadius: 12,
                backgroundColor: view === "Streak" ? theme.buttonBg : "transparent",
              }}
              onPress={() => setView("Streak")}
            >
              <Text style={{ 
                color: view === "Streak" ? 
                  (theme.background === "#000000" ? "#000000" : "#FFFFFF") : 
                  theme.text,
                fontFamily: "LeagueSpartan-Bold",
                fontSize: 15
              }}>
                XP Progress
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Affirmation Banner */}
        <View style={{
          backgroundColor: theme.accent2,
          paddingVertical: 20,
          paddingHorizontal: 16,
          borderRadius: 20,
          width: "100%",
          marginBottom: 26,
          alignItems: "center",
          flexDirection: "row",
          justifyContent: "center"
        }}>
          <Ionicons 
            name="sunny-outline" 
            size={25} 
            color={theme.background === "#000000" ? "#000000" : "#FFFFFF"}
            style={{ marginRight: 8 }}
          />
          <Text style={{
            color: theme.background === "#000000" ? "#000000" : "#FFFFFF",
            fontFamily: "LeagueSpartan-Regular",
            textAlign: "center",
            fontSize: 18
          }}>
            {todayAffirmation}
          </Text>
        </View>
      </View>
      {loading ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color={theme.buttonBg} />
          <Text style={{ color: theme.text, marginTop: 16, fontFamily:"LeagueSpartan-Regular" }}>Loading your mood data...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: "center",
            paddingHorizontal: 16,
            paddingBottom: 24,
          }}
        >
          {view === "Calendar" ? (
            <View style={{ width: "100%" }}>
              <View style={{ flexDirection: "row", justifyContent: "space-around", marginBottom: 16 }}>
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <Text
                    key={day}
                    style={{ color: theme.buttonBg, textAlign: "center", flex: 1, fontFamily: "LeagueSpartan-Bold", fontSize: 16 }}
                  >
                    {day}
                  </Text>
                ))}
              </View>
              <View style={{ width: "100%", flexDirection: "row", flexWrap: "wrap" }}>
                {[...prevMonthDays, ...daysInMonth, ...nextMonthDays].map(
                  (day, index) => {
                    // Use normalized date for consistent lookup
                    const formattedDate = normalizeDate(day);
                    
                    // Determine if the day is from another month
                    const isAnotherMonth = day < firstDay || day > lastDay;
                    
                    // Determine if the day is in the future
                    const isFutureDate = isAfter(startOfDay(day), startOfDay(currentDate));
                    
                    // Get all entries for this date
                    const dayEntries = moodMap[formattedDate] || [];
                    
                    // Get the last 3 entries for stack effect (newest first)
                    const lastThreeEntries = dayEntries.slice(0, 3);
                    
                    // Use the most recent entry for the top icon (if entries exist)
                    const topEntry = dayEntries.length > 0 ? dayEntries[0] : null;
                    const entriesCount = dayEntries.length;
                    
                    // Get mood from top entry
                    const topMood = topEntry?.mood?.toLowerCase() || null;
                    const moodIcon = topMood ? moodIcons[topMood] : null;
                    
                    // Get the theme color for the top mood
                    const topMoodColor = topMood ? getMoodThemeColor(topMood) : null;
                    
                    // Get colors for the stack
                    const stackColors = lastThreeEntries.map(entry => {
                      const entryMood = entry.mood?.toLowerCase() || "";
                      return getMoodThemeColor(entryMood);
                    });
                    
                    // Apply opacity for other month
                    const isOtherMonth = isAnotherMonth && !topEntry;
                    
                    // Determine if the day should be disabled
                    const isDisabled = isFutureDate || isOtherMonth;
                    
                    // Set color for the day box
                    let boxBackgroundColor;
                    if (isDisabled && !topEntry) {
                      boxBackgroundColor = theme.background === "#000000" ? "#111111" : "#E5E5E5";
                    } else if (isAnotherMonth && topEntry) {
                      boxBackgroundColor = topMoodColor ? `${topMoodColor}80` : theme.calendarBg;
                    } else if (topMood) {
                      boxBackgroundColor = topMoodColor;
                    } else {
                      boxBackgroundColor = theme.calendarBg;
                    }
                    
                    // Opacity for the entire day container
                    const dayOpacity = (isAnotherMonth || isFutureDate) ? 0.5 : 1;
                    
                    return (
                      <TouchableOpacity
                        key={index}
                        style={{ 
                          width: "14.28%", 
                          alignItems: "center", 
                          justifyContent: "center", 
                          marginBottom: 12,
                          opacity: dayOpacity
                        }}
                        onPress={() => !isDisabled && handleDaySelect(day)}
                        disabled={isDisabled}
                        activeOpacity={!isDisabled ? 0.7 : 1}
                      >
                        {/* Main day container */}
                        <View
                          style={{
                            borderRadius: 8,
                            width: 40,
                            height: 40,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: boxBackgroundColor,
                            borderWidth: isFutureDate ? 1 : 0,
                            borderColor: isFutureDate ? theme.dimmedText : 'transparent',
                          }}
                        >
                          {/* Stacked cards effect using actual mood colors */}
                          {entriesCount > 1 && stackColors[1] && (
                            <View style={{
                              position: 'absolute',
                              bottom: -3,
                              right: -3,
                              width: 36,
                              height: 36,
                              borderRadius: 8,
                              backgroundColor: stackColors[1],
                              opacity: 0.85,
                              zIndex: -1
                            }} />
                          )}
                          
                          {entriesCount > 2 && stackColors[2] && (
                            <View style={{
                              position: 'absolute',
                              bottom: -6,
                              right: -6,
                              width: 34,
                              height: 34,
                              borderRadius: 8,
                              backgroundColor: stackColors[2],
                              opacity: 0.7,
                              zIndex: -2
                            }} />
                          )}
                          
                          {moodIcon && (
                            <Image
                              source={moodIcon}
                              style={{
                                width: 25,
                                height: 25,
                                resizeMode: "contain",
                                tintColor: theme.calendarBg
                              }}
                            />
                          )}
                          
                          {/* Show small indicator for multiple entries */}
                          {entriesCount > 1 && (
                            <View style={{
                              position: 'absolute',
                              top: 2,
                              right: 2,
                              backgroundColor: 'rgba(255,255,255,0.8)',
                              borderRadius: 8,
                              width: 16,
                              height: 16,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}>
                              <Text style={{
                                fontSize: 10,
                                fontWeight: 'bold',
                                color: theme.text
                              }}>
                                {entriesCount}
                              </Text>
                            </View>
                          )}
                          
                          {isFutureDate && (
                            <Ionicons 
                              name="lock-closed" 
                              size={12} 
                              color={theme.dimmedText} 
                              style={{ position: "absolute", bottom: 2, right: 2 }}
                            />
                          )}
                        </View>
                        <Text
                          style={{
                            fontSize: 12, // Smaller text
                            marginTop: 4,
                            color: isFutureDate ? theme.dimmedText : isAnotherMonth ? theme.dimmedText : theme.text,
                            fontWeight: "600"
                          }}
                        >
                          {format(day, "d")}
                        </Text>
                      </TouchableOpacity>
                    );
                  }
                )}
              </View>
              {/* Entry Count Indicator */}
              <View style={{ 
                marginTop: 24, 
                padding: 16, 
                backgroundColor: theme.calendarBg, 
                borderRadius: 16,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="calendar-outline" size={22} color={theme.buttonBg} style={{ marginRight: 8 }} />
                  <Text style={{ color: theme.text, fontFamily: 'LeagueSpartan-Bold', fontSize: 18, marginRight: 8 }}>
                    {format(selectedMonth, 'MMMM')} Entries: 
                  </Text>
                </View>
                <Text style={{ 
                  color: theme.buttonBg, 
                  fontFamily: 'LeagueSpartan-Bold',
                  fontSize: 18 
                }}>
                  {Object.entries(moodMap)
                    .filter(([date]) => date.startsWith(format(selectedMonth, 'yyyy-MM')))
                    .reduce((total, [, entries]) => total + entries.length, 0)}
                </Text>
              </View>
            </View>
          ) : (
            <View style={{ width: "100%", alignItems: "center" }}>
              <Text style={{ 
                color: theme.buttonBg, 
                fontSize: 20, 
                fontFamily: "LeagueSpartan-Bold",
                marginBottom: 24,
                alignSelf: "center"
              }}>
                Your Mood Theme Journey
              </Text>
              {/* XP Progress Section */}
              <View style={{ 
                width: "100%", 
                backgroundColor: theme.calendarBg,
                borderRadius: 16,
                padding: 20,
                marginBottom: 24
              }}>
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
                  <Ionicons name="trophy" size={24} color={theme.buttonBg} style={{ marginRight: 8 }} />
                  <Text style={{ color: theme.text, fontSize: 20, fontFamily: "LeagueSpartan-Bold" }}>
                    Mood XP Progress
                  </Text>
                </View>
                
                <Text style={{ 
                  color: theme.dimmedText, 
                  fontSize: 16,
                  marginBottom: 16,
                  lineHeight: 20,
                  fontFamily: "LeagueSpartan-Regular"
                }}>
                  Log moods daily to earn XP and unlock new seasonal themes.
                </Text>
                
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                  <Text style={{ color: theme.text, fontWeight: "600" }}>Current XP</Text>
                  <Text style={{ color: theme.buttonBg, fontWeight: "bold" }}>{userXP}/75</Text>
                </View>
                
                <View style={{ 
                  height: 14, 
                  backgroundColor: `${theme.buttonBg}20`, 
                  borderRadius: 7, 
                  overflow: "hidden",
                  marginBottom: 8
                }}>
                  <View
                    style={{
                      width: `${Math.min(userXP / 75 * 100, 100)}%`,
                      height: "100%",
                      backgroundColor: theme.buttonBg,
                      borderRadius: 7
                    }}
                  />
                </View>
                
                <Text style={{ 
                  color: theme.accent1,
                  fontSize: 13,
                  fontWeight: "500",
                  textAlign: "right"
                }}>
                  {75 - userXP} XP needed to unlock all themes
                </Text>
              </View>
              {/* Theme Map Title */}
              <Text style={{ 
                color: theme.text, 
                fontSize: 18, 
                fontWeight: "bold", 
                marginBottom: 16,
                alignSelf: "flex-start"
              }}>
                Theme Map
              </Text>
              {/* Theme Map */}
              <View style={{ 
                width: "100%", 
                backgroundColor: theme.calendarBg,
                borderRadius: 16,
                padding: 16,
                marginBottom: 16
              }}>
                {/* Map Path - Curved Line Connecting All Themes */}
                <View style={{ 
                  position: "absolute", 
                  left: 45, 
                  top: 80, 
                  width: 2, 
                  height: 220,
                  backgroundColor: `${theme.dimmedText}60`,
                  borderRadius: 4,
                  zIndex: 1
                }} />
                {/* First Theme - Autumn (default) */}
                <TouchableOpacity
                  onPress={() => handleRewardSelect(palettes[0])}
                  style={{ 
                    flexDirection: "row", 
                    alignItems: "center", 
                    marginBottom: 24,
                    zIndex: 2
                  }}
                >
                  <View style={{
                    width: 50,
                    height: 50,
                    borderRadius: 25,
                    backgroundColor: palettes[0].color,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 16,
                    borderWidth: selectedReward === palettes[0].title ? 3 : 0,
                    borderColor: theme.text,
                    opacity: palettes[0].unlocked ? 1 : 0.5
                  }}>
                    <Ionicons name={palettes[0].icon} size={28} color="#fff" />
                  </View>
                  
                  <View style={{ flex: 1 }}>
                    <Text style={{ 
                      color: theme.text, 
                      fontWeight: "bold", 
                      fontSize: 16
                    }}>
                      {palettes[0].title}
                    </Text>
                    <Text style={{ color: theme.dimmedText, fontSize: 12 }}>
                      {palettes[0].description}
                    </Text>
                  </View>
                  
                  <View style={{
                    backgroundColor: theme.buttonBg,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 12
                  }}>
                    <Text style={{ color: "#fff", fontWeight: "bold" }}>DEFAULT</Text>
                  </View>
                </TouchableOpacity>
                {/* Second Theme - Spring */}
                <TouchableOpacity
                  onPress={() => handleRewardSelect(palettes[1])}
                  style={{ 
                    flexDirection: "row", 
                    alignItems: "center", 
                    marginBottom: 24,
                    zIndex: 2
                  }}
                >
                  <View style={{
                    width: 50,
                    height: 50,
                    borderRadius: 25,
                    backgroundColor: palettes[1].unlocked ? palettes[1].color : `${theme.dimmedText}60`,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 16,
                    borderWidth: selectedReward === palettes[1].title ? 3 : 0,
                    borderColor: theme.text,
                    opacity: palettes[1].unlocked ? 1 : 0.5
                  }}>
                    <Ionicons name={palettes[1].icon} size={28} color="#fff" />
                    {!palettes[1].unlocked && (
                      <Ionicons name="lock-closed" size={16} color="#fff" style={{ position: "absolute", bottom: 0, right: 0 }} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ 
                      color: theme.text, 
                      fontWeight: "bold", 
                      fontSize: 16
                    }}>
                      {palettes[1].title}
                    </Text>
                    <Text style={{ color: theme.dimmedText, fontSize: 12 }}>
                      {palettes[1].description}
                    </Text>
                  </View>
                  
                  <View style={{
                    backgroundColor: palettes[1].unlocked ? theme.accent1 : `${theme.dimmedText}40`,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 12
                  }}>
                    <Text style={{ color: "#fff", fontWeight: "bold" }}>{palettes[1].unlocked ? "UNLOCKED" : `${palettes[1].requiredXP} XP`}</Text>
                  </View>
                </TouchableOpacity>
                {/* Third Theme - Summer */}
                <TouchableOpacity
                  onPress={() => handleRewardSelect(palettes[2])}
                  style={{ 
                    flexDirection: "row", 
                    alignItems: "center", 
                    marginBottom: 24,
                    zIndex: 2
                  }}
                >
                  <View style={{
                    width: 50,
                    height: 50,
                    borderRadius: 25,
                    backgroundColor: palettes[2].unlocked ? palettes[2].color : `${theme.dimmedText}60`,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 16,
                    borderWidth: selectedReward === palettes[2].title ? 3 : 0,
                    borderColor: theme.text,
                    opacity: palettes[2].unlocked ? 1 : 0.5
                  }}>
                    <Ionicons name={palettes[2].icon} size={28} color="#fff" />
                    {!palettes[2].unlocked && (
                      <Ionicons name="lock-closed" size={16} color="#fff" style={{ position: "absolute", bottom: 0, right: 0 }} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ 
                      color: theme.text, 
                      fontWeight: "bold", 
                      fontSize: 16
                    }}>
                      {palettes[2].title}
                    </Text>
                    <Text style={{ color: theme.dimmedText, fontSize: 12 }}>
                      {palettes[2].description}
                    </Text>
                  </View>
                  
                  <View style={{
                    backgroundColor: palettes[2].unlocked ? theme.buttonBg : `${theme.dimmedText}40`,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 12
                  }}>
                    <Text style={{ color: "#fff", fontWeight: "bold" }}>{palettes[2].unlocked ? "UNLOCKED" : `${palettes[2].requiredXP} XP`}</Text>
                  </View>
                </TouchableOpacity>
                {/* Fourth Theme - Winter */}
                <TouchableOpacity
                  onPress={() => handleRewardSelect(palettes[3])}
                  style={{ 
                    flexDirection: "row", 
                    alignItems: "center",
                    zIndex: 2
                  }}
                >
                  <View style={{
                    width: 50,
                    height: 50,
                    borderRadius: 25,
                    backgroundColor: palettes[3].unlocked ? palettes[3].color : `${theme.dimmedText}60`,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 16,
                    borderWidth: selectedReward === palettes[3].title ? 3 : 0,
                    borderColor: theme.text,
                    opacity: palettes[3].unlocked ? 1 : 0.5
                  }}>
                    <Ionicons name={palettes[3].icon} size={28} color="#fff" />
                    {!palettes[3].unlocked && (
                      <Ionicons name="lock-closed" size={16} color="#fff" style={{ position: "absolute", bottom: 0, right: 0 }} />
                    )}
                  </View>
                  
                  <View style={{ flex: 1 }}>
                    <Text style={{ 
                      color: theme.text, 
                      fontWeight: "bold", 
                      fontSize: 16
                    }}>
                      {palettes[3].title}
                    </Text>
                    <Text style={{ color: theme.dimmedText, fontSize: 12 }}>
                      {palettes[3].description}
                    </Text>
                  </View>
                  
                  <View style={{
                    backgroundColor: palettes[3].unlocked ? theme.accent3 : `${theme.dimmedText}40`,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 12
                  }}>
                    <Text style={{ color: "#fff", fontWeight: "bold" }}>{palettes[3].unlocked ? "UNLOCKED" : `${palettes[3].requiredXP} XP`}</Text>
                  </View>
                </TouchableOpacity>
              </View>
              
              {/* Current Theme Info */}
              <View style={{ 
                width: "100%", 
                backgroundColor: theme.calendarBg, 
                borderRadius: 12, 
                padding: 16,
                flexDirection: "row", 
                alignItems: "center" 
              }}>
                <Ionicons name="color-palette-outline" size={24} color={theme.buttonBg} style={{ marginRight: 10 }} />
                
                <View>
                  <Text style={{ color: theme.text, fontWeight: "bold" }}>Current Theme</Text>
                  <Text style={{ color: theme.buttonBg, fontWeight: "600" }}>{theme.name || "Dark Theme"}</Text>
                </View>
              </View>
              {/* Total Entries Stats */}
              <View style={{ 
                width: "100%", 
                backgroundColor: theme.calendarBg, 
                borderRadius: 12, 
                padding: 16,
                marginTop: 16,
                flexDirection: "row", 
                justifyContent: "space-between"
              }}>
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text style={{ color: theme.dimmedText, fontSize: 14, marginBottom: 4 }}>Total Entries</Text>
                  <Text style={{ color: theme.buttonBg, fontSize: 20, fontWeight: "bold" }}>{calendarEntries.length}</Text>
                </View>
                
                <View style={{ width: 1, height: "80%", backgroundColor: `${theme.dimmedText}30`, alignSelf: "center" }} />
                
                <View style={{ alignItems: "center", flex: 1 }}>
                  <Text style={{ color: theme.dimmedText, fontSize: 14, marginBottom: 4 }}>Monthly Goal</Text>
                  <Text style={{ color: theme.buttonBg, fontSize: 20, fontWeight: "bold" }}>
                    {Math.min(
                      Object.entries(moodMap)
                        .filter(([date]) => date.startsWith(format(selectedMonth, 'yyyy-MM')))
                        .reduce((total, [, entries]) => total + entries.length, 0), 
                      30
                    )}/30
                  </Text>
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {/* Calendar Mood Modal */}
      {selectedDate && (
        <CalendarMoodModal
          visible={moodModalVisible}
          date={selectedDate}
          onClose={() => setMoodModalVisible(false)}
          existingEntries={selectedDayEntries}
          theme={theme}
        />
      )}

      {/* Settings Modal */}
      <Modal
        visible={settingsModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSettingsModalVisible(false)}
      >
        <SettingsModal
          visible={settingsModalVisible}
          onClose={closeSettingsModal}
          nickname={nickname}
        />
      </Modal>
    </SafeAreaView>
  );
}

                        