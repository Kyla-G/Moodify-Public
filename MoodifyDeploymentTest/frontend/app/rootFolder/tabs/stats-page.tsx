import { useState, useEffect, useCallback, useMemo } from "react";
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Dimensions, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LineChart } from "react-native-chart-kit";
import Ionicons from "@expo/vector-icons/Ionicons";
import { 
  format, 
  subMonths, 
  addMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek,
  endOfWeek,
  subWeeks,
  addWeeks,
  isWithinInterval,
  parseISO
} from "date-fns";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/app/rootFolder/properties/themecontext";
import { onMoodEntryChanged } from "@/app/services/moodSyncEvents";
import { getLocalMoodEntries } from "@/app/services/localMoodStorage";
import { useFocusEffect } from '@react-navigation/native';
import SettingsModal from "./settings-page"; 
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getUserFromLocalStorage } from "@/app/services/userService";

const { width, height } = Dimensions.get("window");
const screenWidth = width - 40;
const chartWidth = screenWidth - 16;

// Theme storage key for AsyncStorage
const THEME_STORAGE_KEY = "app_selected_theme";

// Define MoodEntry interface
interface MoodEntry {
  id?: string;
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

// Define StatsData interface
interface StatsData {
  moodCounts: Record<string, number>;
  avgScore: number;
  streak: number;
  topEmotions: Array<{emotion: string, count: number}>;
  journalPercentage: number;
  weeklyTrend: Array<{day?: string, week?: string, score: number}>;
}

// Daily affirmations
const affirmations = [
  "Today I choose joy and positivity",
  "I am worthy of all good things",
  "Every day is a fresh start",
  "I am getting stronger each day",
  "My feelings are valid and important",
  "Small steps lead to big changes",
  "I celebrate my progress today",
  "I deserve peace and happiness",
];

// Map mood to theme properties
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

// Map mood values to numerical scores
const moodScores: Record<string, number> = {
  "rad": 5,
  "good": 4,
  "meh": 3,
  "bad": 2,
  "awful": 1
};

// Define mood names with proper capitalization
const moodNames: Record<string, string> = {
  "rad": "Rad",
  "good": "Good",
  "meh": "Meh",
  "bad": "Bad",
  "awful": "Awful"
};

// Custom mood colors for dark theme
const moodColors: Record<string, string> = {
  "rad": "#f3ff42",    // Yellow for rad
  "good": "#a0e65c",   // Green for good
  "meh": "#4287ff",    // Blue for meh
  "bad": "#ff4242",    // Red for bad
  "awful": "#c642ff",  // Purple for awful
};

export default function StatsScreen() {
  const { theme, setThemeName } = useTheme();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState("weekly");
  const [todayAffirmation, setTodayAffirmation] = useState("");
  const [entries, setEntries] = useState<MoodEntry[]>([]);
  const [filteredEntries, setFilteredEntries] = useState<MoodEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [nickname, setNickname] = useState<string>("Friend");
  const [stats, setStats] = useState<StatsData>({
    moodCounts: {},
    avgScore: 0,
    streak: 0,
    topEmotions: [],
    journalPercentage: 0,
    weeklyTrend: []
  });
  
  // Settings modal state
  const [settingsModalVisible, setSettingsModalVisible] = useState<boolean>(false);

  // Load saved theme from AsyncStorage on component mount
  useEffect(() => {
    const loadSavedTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme) {
          setThemeName(savedTheme);
        }

        // Load user's nickname
        const user = await getUserFromLocalStorage();
        if (user && user.nickname) {
          setNickname(user.nickname);
        }
      } catch (error) {
        console.error("Error loading saved theme:", error);
      }
    };
    
    loadSavedTheme();
  }, []);
  
  // Open settings modal
  const openSettingsModal = () => {
    setSettingsModalVisible(true);
  };

  // Close settings modal
  const closeSettingsModal = () => {
    setSettingsModalVisible(false);
  };

  // Get a random affirmation on mount
  useEffect(() => {
    const randomIndex = Math.floor(Math.random() * affirmations.length);
    setTodayAffirmation(affirmations[randomIndex]);
  }, []);

  // Load data when screen is focused
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  // Load mood entries from storage
  const loadData = async () => {
    try {
      setLoading(true);
      const moodEntries = await getLocalMoodEntries();
      
      // Normalize entries to ensure consistent structure
      const normalizedEntries = moodEntries.map((entry: any) => ({
        ...entry,
        mood: entry.mood ? entry.mood.toLowerCase() : "meh", 
        emotions: Array.isArray(entry.emotions)
          ? entry.emotions
          : typeof entry.emotions === "string"
            ? entry.emotions.split(",").map((e: string) => e.trim()).filter(Boolean)
            : [],
        logged_date: entry.logged_date || entry.created_at || new Date().toISOString(),
      }));
      
      setEntries(normalizedEntries);
    } catch (error) {
      console.error("Error loading mood entries:", error);
      setEntries([]);
    } finally {
      setLoading(false);
    }
  };
  // Listen for mood entry changes
  useEffect(() => {
    const unsubscribe = onMoodEntryChanged(() => loadData());
    // Cleanup function to prevent memory leaks
    return () => { 
      if (typeof unsubscribe === 'function') {
        unsubscribe(); 
      }
    };
  }, []);

  // Generate empty trend data - Define this before it's used in calculateStats
  const generateEmptyTrend = useCallback(() => {
    if (viewMode === "weekly") {
      return Array(7).fill(0).map((_, index) => ({
        day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][index],
        score: 0
      }));
    } else {
      return Array(4).fill(0).map((_, index) => ({
        week: `Week ${index + 1}`,
        score: 0
      }));
    }
  }, [viewMode]);

  // Calculate user's mood entry streak - Define this before it's used in calculateStats
  const calculateStreak = useCallback(() => {
    if (!entries || entries.length === 0) return 0;
    
    try {
      // Sort entries by date (descending - newest first)
      const sortedEntries = [...entries].sort((a, b) => {
        let dateA, dateB;
        
        try {
          dateA = a.timestamp ? new Date(a.timestamp) : parseISO(a.logged_date);
          dateB = b.timestamp ? new Date(b.timestamp) : parseISO(b.logged_date);
          
          if (isNaN(dateA.getTime())) dateA = new Date(0);
          if (isNaN(dateB.getTime())) dateB = new Date(0);
        } catch (e) {
          console.error("Error parsing dates:", e);
          return 0;
        }
        
        return dateB.getTime() - dateA.getTime();
      });
      
      // Normalize dates to avoid time issues
      const normalizedDates = sortedEntries.map(entry => {
        try {
          const date = entry.timestamp 
            ? new Date(entry.timestamp) 
            : parseISO(entry.logged_date);
            
          if (isNaN(date.getTime())) return null;
          
          date.setHours(12, 0, 0, 0);
          return date;
        } catch (e) {
          console.error("Error normalizing date:", e);
          return null;
        }
      }).filter(Boolean) as Date[];
      
      if (normalizedDates.length === 0) return 0;
      
      // Start with the most recent entry
      let currentStreak = 1;
      let prevDate = normalizedDates[0];
      
      // Check for consecutive days
      for (let i = 1; i < normalizedDates.length; i++) {
        const currentDate = normalizedDates[i];
        if (!currentDate) continue;
        
        const diffTime = prevDate.getTime() - currentDate.getTime();
        const diffDays = Math.round(diffTime / (24 * 60 * 60 * 1000));
        
        if (diffDays === 1) {
          currentStreak++;
          prevDate = currentDate;
        } else if (diffDays === 0) {
          // Same day entries, continue checking
          continue;
        } else {
          // Gap in streak, stop counting
          break;
        }
      }
      
      return currentStreak;
    } catch (error) {
      console.error("Error calculating streak:", error);
      return 0;
    }
  }, [entries]);
  // Generate trend data from entries
  const generateTrendData = useCallback(() => {
    if (!filteredEntries || filteredEntries.length === 0) {
      return generateEmptyTrend();
    }
  
    try {
      if (viewMode === "weekly") {
        const dayScores = Array(7).fill(0).map(() => ({ count: 0, total: 0 }));
        
        filteredEntries.forEach(entry => {
          if (!entry || !entry.logged_date) return;
          
          try {
            // Safely parse the date
            let date;
            if (entry.timestamp) {
              date = new Date(entry.timestamp);
            } else {
              date = parseISO(entry.logged_date);
            }
            
            if (isNaN(date.getTime())) return;
            
            const dayIndex = date.getDay();
            if (dayIndex < 0 || dayIndex > 6) return;
            
            const moodKey = entry.mood ? entry.mood.toLowerCase() : '';
            const moodScore = moodScores[moodKey] || 0;
            
            dayScores[dayIndex].count += 1;
            dayScores[dayIndex].total += moodScore;
          } catch (e) {
            console.error("Error processing entry for trend data:", e);
          }
        });
        
        return dayScores.map((data, index) => ({
          day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][index],
          score: data.count > 0 ? data.total / data.count : 0
        }));
      } else {
        const monthStart = startOfMonth(selectedDate);
        const weekData = Array(4).fill(0).map(() => ({ count: 0, total: 0 }));
        
        filteredEntries.forEach(entry => {
          if (!entry || !entry.logged_date) return;
          
          try {
            // Safely parse the date
            let entryDate;
            if (entry.timestamp) {
              entryDate = new Date(entry.timestamp);
            } else {
              entryDate = parseISO(entry.logged_date);
            }
            
            if (isNaN(entryDate.getTime())) return;
            
            const weeksDiff = Math.floor((entryDate.getTime() - monthStart.getTime()) / (7 * 24 * 60 * 60 * 1000));
            const safeIndex = Math.min(Math.max(weeksDiff, 0), 3);
            
            const moodKey = entry.mood ? entry.mood.toLowerCase() : '';
            const moodScore = moodScores[moodKey] || 0;
            
            weekData[safeIndex].count += 1;
            weekData[safeIndex].total += moodScore;
          } catch (e) {
            console.error("Error processing entry for trend data:", e);
          }
        });
        
        return weekData.map((data, index) => ({
          week: `Week ${index + 1}`,
          score: data.count > 0 ? data.total / data.count : 0
        }));
      }
    } catch (error) {
      console.error("Error generating trend data:", error);
      return generateEmptyTrend();
    }
  }, [filteredEntries, viewMode, selectedDate, generateEmptyTrend]);
  
  // Calculate statistics based on filtered entries
  const calculateStats = useCallback(() => {
    if (!filteredEntries || filteredEntries.length === 0) {
      setStats({
        moodCounts: {},
        avgScore: 0,
        streak: calculateStreak(),
        topEmotions: [],
        journalPercentage: 0,
        weeklyTrend: generateEmptyTrend()
      });
      return;
    }

    try {
      // Calculate mood counts
      const moodCounts: Record<string, number> = {};
      
      filteredEntries.forEach(entry => {
        if (!entry.mood) return;
        const normalizedMood = entry.mood.toLowerCase();
        moodCounts[normalizedMood] = (moodCounts[normalizedMood] || 0) + 1;
      });

      // Calculate average mood score
      let totalScore = 0;
      let validEntries = 0;
      
      filteredEntries.forEach(entry => {
        if (!entry.mood) return;
        const normalizedMood = entry.mood.toLowerCase();
        const score = moodScores[normalizedMood];
        if (typeof score === 'number') {
          totalScore += score;
          validEntries++;
        }
      });
      
      const avgScore = validEntries > 0 ? totalScore / validEntries : 0;

      // Calculate journal completion percentage
      const entriesWithJournal = filteredEntries.filter(entry => 
        entry.journal && entry.journal.trim().length > 0
      );
      
      const journalPercentage = filteredEntries.length > 0 
        ? (entriesWithJournal.length / filteredEntries.length) * 100 
        : 0;

      // Count emotions and get top ones
      const emotionCounts: Record<string, number> = {};
      
      filteredEntries.forEach(entry => {
        if (!entry.emotions || !Array.isArray(entry.emotions)) return;
        
        entry.emotions.forEach(emotion => {
          if (emotion && typeof emotion === 'string') {
            emotionCounts[emotion] = (emotionCounts[emotion] || 0) + 1;
          }
        });
      });
      
      const topEmotions = Object.entries(emotionCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([emotion, count]) => ({ emotion, count }));

      // Generate trend data
      const weeklyTrend = generateTrendData();

      // Get the current streak - avoid redundant calculation
      const currentStreak = calculateStreak();

      setStats({
        moodCounts,
        avgScore,
        streak: currentStreak, 
        topEmotions,
        journalPercentage,
        weeklyTrend
      });
    } catch (error) {
      console.error("Error calculating stats:", error);
      setStats({
        moodCounts: {},
        avgScore: 0,
        streak: calculateStreak(),
        topEmotions: [],
        journalPercentage: 0,
        weeklyTrend: generateEmptyTrend()
      });
    }
  }, [filteredEntries, calculateStreak, generateEmptyTrend, generateTrendData]);

  // Filter entries based on view mode - memoize this function to avoid redundant calculations
  const filterEntriesByPeriod = useCallback(() => {
    if (!entries || entries.length === 0) {
      setFilteredEntries([]);
      return;
    }

    let entriesForPeriod: MoodEntry[] = []; 
    
    try {
      if (viewMode === "weekly") {
        const weekStart = startOfWeek(selectedDate, { weekStartsOn: 0 });
        const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 0 });
        
        entriesForPeriod = entries.filter(entry => {
          try {
            // Safely parse date from entry
            const entryDate = entry.timestamp 
              ? new Date(entry.timestamp) 
              : (entry.logged_date ? parseISO(entry.logged_date) : new Date());
              
            // Check if date is valid before using it
            if (isNaN(entryDate.getTime())) {
              return false;
            }
            
            return isWithinInterval(entryDate, { start: weekStart, end: weekEnd });
          } catch (err) {
            console.error("Error filtering entry:", err);
            return false;
          }
        });
      } else {
        const monthStart = startOfMonth(selectedDate);
        const monthEnd = endOfMonth(selectedDate);
        
        entriesForPeriod = entries.filter(entry => {
          try {
            // Safely parse date from entry
            const entryDate = entry.timestamp 
              ? new Date(entry.timestamp) 
              : (entry.logged_date ? parseISO(entry.logged_date) : new Date());
              
            // Check if date is valid before using it
            if (isNaN(entryDate.getTime())) {
              return false;
            }
            
            return isWithinInterval(entryDate, { start: monthStart, end: monthEnd });
          } catch (err) {
            console.error("Error filtering entry:", err);
            return false;
          }
        });
      }
    } catch (error) {
      console.error("Error in filterEntriesByPeriod:", error);
      entriesForPeriod = [];
    }
    
    setFilteredEntries(entriesForPeriod);
  }, [selectedDate, entries, viewMode]);

  // Filter entries when selectedDate, entries, or viewMode changes
  useEffect(() => {
    filterEntriesByPeriod();
  }, [filterEntriesByPeriod]);

  // Calculate stats when filtered entries change
  useEffect(() => {
    calculateStats();
  }, [calculateStats]);
  
  // Format date range text for display
  const getDateRangeText = useMemo(() => {
    try {
      if (viewMode === "weekly") {
        const weekStart = startOfWeek(selectedDate, { weekStartsOn: 0 });
        const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 0 });
        return `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d, yyyy")}`;
      } else {
        return format(selectedDate, "MMMM yyyy");
      }
    } catch (error) {
      console.error("Error formatting date range:", error);
      return "Date range unavailable";
    }
  }, [selectedDate, viewMode]);

  // Navigation functions
  const goToPrevious = useCallback(() => {
    if (viewMode === "weekly") {
      setSelectedDate(prevDate => subWeeks(prevDate, 1));
    } else {
      setSelectedDate(prevDate => subMonths(prevDate, 1));
    }
  }, [viewMode]);
  
  const goToNext = useCallback(() => {
    if (viewMode === "weekly") {
      setSelectedDate(prevDate => addWeeks(prevDate, 1));
    } else {
      setSelectedDate(prevDate => addMonths(prevDate, 1));
    }
  }, [viewMode]);

  // Toggle between weekly and monthly views
  const toggleViewMode = useCallback(() => {
    setViewMode(prevMode => prevMode === "weekly" ? "monthly" : "weekly");
  }, []);

  // Get mood color from theme
  const getMoodThemeColor = useCallback((mood: string | undefined): string => {
    if (!mood) return theme.calendarBg || "#222222";
    
    const normalizedMood = mood.toLowerCase();
    const themeProperty = moodToThemeMap[normalizedMood];
    
    if (themeProperty && theme[themeProperty]) {
      return theme[themeProperty];
    }
    
    return moodColors[normalizedMood] || "#999999";
  }, [theme]);
  
  // Chart data preparation - memoize to prevent recalculating on every render
  const validTrendData = useMemo(() => {
    // Ensure we have valid data
    if (!stats.weeklyTrend || stats.weeklyTrend.length === 0) {
      return {
        labels: [],
        datasets: [{ data: [0] }]
      };
    }
    
    // Create a properly formatted data object
    return {
      labels: stats.weeklyTrend.map(item => 
        viewMode === "weekly" 
          ? (item.day || "") 
          : (item.week || "")
      ),
      datasets: [{
        data: stats.weeklyTrend.map(item => 
          Number.isFinite(item.score) ? item.score : 0
        ),
        color: (opacity = 1) => theme.buttonBg || moodColors.good,
        strokeWidth: 2
      }]
    };
  }, [stats.weeklyTrend, viewMode, theme]);
  
  const chartConfig = useMemo(() => ({
    backgroundColor: theme.calendarBg || "#222222",
    backgroundGradientFrom: theme.calendarBg || "#222222",
    backgroundGradientTo: theme.calendarBg || "#222222",
    decimalPlaces: 1,
    color: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
    labelColor: (opacity = 1) => theme.text || "#FFFFFF",
    barPercentage: 0.7,
    propsForVerticalLabels: {
      fontSize: 10,
      fill: theme.text || "#FFFFFF"
    },
    propsForHorizontalLabels: {
      fontSize: 10,
      fill: theme.text || "#FFFFFF"
    },
    propsForBackgroundLines: {
      strokeDasharray: '',
      strokeWidth: 0.5,
      stroke: `${theme.dimmedText || "#999999"}33`
    }
  }), [theme]);

  const hasValidTrendData = useMemo(() => 
    stats.weeklyTrend.length > 0 && 
    stats.weeklyTrend.every(item => Number.isFinite(item.score)),
  [stats.weeklyTrend]);
  
  // Responsive styles based on screen size
  const getResponsiveStyles = useMemo(() => ({
    fontSize: {
      small: width < 350 ? 16 : 18,
      medium: width < 350 ? 18 : 22,
      large: width < 350 ? 24 : 30,
      xlarge: width < 350 ? 36 : 42
    },
    padding: {
      small: width < 350 ? 8 : 12,
      medium: width < 350 ? 12 : 16,
      large: width < 350 ? 16 : 20
    },
    iconSize: {
      small: width < 350 ? 20 : 24,
      medium: width < 350 ? 22 : 28
    }
  }), [width]);
  
  // Render loading state
  if (loading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: theme.background }}>
        <StatusBar style={theme.background === "#000000" ? "light" : "dark"} backgroundColor="transparent" />
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color={theme.buttonBg || moodColors.good} />
          <Text style={{ color: theme.text, marginTop: 16 }}>Loading your mood data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style={theme.background === "#000000" ? "light" : "dark"} backgroundColor="transparent" />

      {/* Background Gradient */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: height * 0.5,
          zIndex: 5,
        }}
      >
        <LinearGradient
          colors={[
            `${theme.background}90`,
            `${theme.background}50`,
            "transparent"
          ]}
          start={{ x: 0, y: 1 }}
          end={{ x: 0, y: 0 }}
          style={{ flex: 1 }}
        />
      </View>
      
      {/* Header Navigation with Weekly/Monthly Toggle */}
      <View style={{ zIndex: 20 }}>
        <View style={{ 
          paddingHorizontal: getResponsiveStyles.padding.medium, 
          flexDirection: "row", 
          justifyContent: "space-between", 
          alignItems: "center", 
          width: "100%", 
          paddingTop: 24, 
          paddingBottom: 16 
        }}>
          <TouchableOpacity 
            accessibilityRole="button"
            onPress={openSettingsModal}
          >
            <Ionicons 
              name="settings-outline" 
              size={getResponsiveStyles.iconSize.medium} 
              color={theme.text} 
            />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={goToPrevious}
            accessibilityRole="button"
          >
            <Ionicons 
              name="chevron-back-outline" 
              size={getResponsiveStyles.iconSize.medium} 
              color={theme.dimmedText} 
            />
          </TouchableOpacity>
          <Text style={{ 
            color: theme.text, 
            fontWeight: "bold", 
            fontSize: getResponsiveStyles.fontSize.medium,
            flex: 1,
            textAlign: "center"
          }}>
            {getDateRangeText}
          </Text>
          <TouchableOpacity 
            onPress={goToNext}
            accessibilityRole="button"
          >
            <Ionicons 
              name="chevron-forward-outline" 
              size={getResponsiveStyles.iconSize.medium} 
              color={theme.dimmedText} 
            />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={toggleViewMode} 
            style={{ paddingHorizontal: 5 }}
            accessibilityRole="button"
          >
            <Ionicons 
              name={viewMode === "weekly" ? "calendar-outline" : "calendar-number-outline"} 
              size={getResponsiveStyles.iconSize.medium} 
              color={theme.text} 
            />
          </TouchableOpacity>
        </View>
        {/* View Mode Indicator */}
        <View style={{ 
          alignItems: "center", 
          paddingBottom: 10 
        }}>
          <View style={{ 
            flexDirection: "row", 
            backgroundColor: theme.calendarBg || "#222222", 
            borderRadius: 16, 
            padding: 4, 
          }}>
            <TouchableOpacity
              style={{
                paddingHorizontal: 16,
                paddingVertical: 6,
                borderRadius: 12,
                backgroundColor: viewMode === "weekly" ? theme.buttonBg : "transparent",
              }}
              onPress={() => setViewMode("weekly")}
              accessibilityRole="button"
              accessibilityState={{ selected: viewMode === "weekly" }}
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
                paddingHorizontal: 16,
                paddingVertical: 6,
                borderRadius: 12,
                backgroundColor: viewMode === "monthly" ? theme.buttonBg : "transparent",
              }}
              onPress={() => setViewMode("monthly")}
              accessibilityRole="button"
              accessibilityState={{ selected: viewMode === "monthly" }}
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
        
        {/* Affirmation Banner */}
        <View style={{
          backgroundColor: theme.accent2 || "#4287ff",
          paddingVertical: 20,
          paddingHorizontal: 16,
          borderRadius: 16,
          marginHorizontal: 16,
          marginBottom: 16,
          alignItems: "center",
          flexDirection: "row",
          justifyContent: "center"
        }}>
          <Ionicons 
            name="sunny-outline" 
            size={20} 
            color={theme.background === "#000000" ? "#000000" : "#FFFFFF"} 
            style={{ marginRight: 8 }}
          />
          <Text style={{
            color: theme.background === "#000000" ? "#000000" : "#FFFFFF",
            fontWeight: "600",
            textAlign: "center",
            fontSize: 16
          }}>
            {todayAffirmation}
          </Text>
        </View>
      </View>
      {/* Main Title */}
      <View style={{ 
        paddingHorizontal: 16, 
        marginTop: 3, 
        marginBottom: 20,
        alignItems: "center"
      }}>
        <Text style={{ 
          color: theme.buttonBg || moodColors.good, 
          fontWeight: "bold", 
          fontSize: getResponsiveStyles.fontSize.large,
          textAlign: "center",
          letterSpacing: -1,
        }}
        accessibilityRole="header">
          Your Mood Stats
        </Text>
      </View>
      
      <ScrollView 
        contentContainerStyle={{ 
          paddingBottom: 32, 
          paddingHorizontal: 16 
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Monthly Mood Summary */}
        <View style={{ 
          width: "100%", 
          backgroundColor: theme.calendarBg || "#222222", 
          padding: getResponsiveStyles.padding.large, 
          marginBottom: 16, 
          borderRadius: 20,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.22,
          shadowRadius: 2.22,
          elevation: 3
        }}>
          <Text style={{ 
            color: theme.text, 
            fontSize: 20, 
            marginBottom: 16, 
            fontWeight: "bold",
          }}
          accessibilityRole="header">
            {viewMode === "weekly" ? "Weekly" : "Monthly"} Summary
          </Text>
          
          <View style={{ flexDirection: "row", justifyContent: "space-around", marginBottom: 16 }}>
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: theme.dimmedText || "#999999", fontSize: 14, marginBottom: 4 }}>
                Avg. Mood
              </Text>
              <Text style={{ color: theme.buttonBg || moodColors.good, fontSize: 24, fontWeight: "bold" }}>
                {stats.avgScore.toFixed(1)}
              </Text>
            </View>
            
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: theme.dimmedText || "#999999", fontSize: 14, marginBottom: 4 }}>
                Entries
              </Text>
              <Text style={{ color: theme.buttonBg || moodColors.good, fontSize: 24, fontWeight: "bold" }}>
                {filteredEntries.length}
              </Text>
            </View>
            
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: theme.dimmedText || "#999999", fontSize: 14, marginBottom: 4 }}>
                Journal %
              </Text>
              <Text style={{ color: theme.buttonBg || moodColors.good, fontSize: 24, fontWeight: "bold" }}>
                {stats.journalPercentage.toFixed(0)}%
              </Text>
            </View>
          </View>
          
          {/* Streak Badge */}
          <View style={{ 
            alignItems: "center", 
            marginTop: 8, 
            marginBottom: 8, 
            backgroundColor: `${theme.buttonBg || moodColors.good}20`,
            borderRadius: 16,
            padding: 12
          }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Ionicons name="flame" size={24} color={theme.buttonBg || moodColors.good} style={{ marginRight: 8 }} />
              <Text style={{ 
                color: theme.buttonBg || moodColors.good, 
                fontSize: 18, 
                fontWeight: "bold",
              }}>
                {stats.streak} day streak
              </Text>
            </View>
          </View>
        </View>
        {/* Mood Distribution Chart */}
        <View style={{ 
          width: "100%", 
          backgroundColor: theme.calendarBg || "#222222", 
          padding: getResponsiveStyles.padding.large, 
          marginBottom: 16, 
          borderRadius: 20,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.22,
          shadowRadius: 2.22,
          elevation: 3
        }}>
          <Text style={{ 
            color: theme.text, 
            fontSize: 20, 
            marginBottom: 16, 
            fontWeight: "bold",
          }}
          accessibilityRole="header">
            Mood Distribution
          </Text>
          
          {Object.keys(stats.moodCounts).length > 0 ? (
            <>
              {/* Bar chart with percentages */}
              {Object.keys(stats.moodCounts).map((mood) => {
                const percentage = (stats.moodCounts[mood] / filteredEntries.length) * 100;
                const displayMood = moodNames[mood] || mood;
                const moodColor = getMoodThemeColor(mood);
                
                return (
                  <View key={mood} style={{ marginBottom: 12 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                      <Text style={{ 
                        color: moodColor, 
                        fontWeight: "bold",
                        fontSize: 16
                      }}>
                        {displayMood}
                      </Text>
                      <Text style={{ 
                        color: theme.text, 
                      }}>
                        {stats.moodCounts[mood]} ({percentage.toFixed(0)}%)
                      </Text>
                    </View>
                    <View style={{ 
                      height: 12, 
                      backgroundColor: `${theme.text}20`, 
                      borderRadius: 6, 
                      overflow: "hidden"
                    }}
                    accessible={true}
                    accessibilityLabel={`${displayMood} mood ${percentage.toFixed(0)} percent`}
                    >
                      <View
                        style={{
                          height: "100%",
                          width: `${percentage}%`,
                          backgroundColor: moodColor,
                          borderRadius: 6,
                        }}
                      />
                    </View>
                  </View>
                );
              })}
            </>
          ) : (
            <Text style={{ 
              color: theme.dimmedText || "#999999", 
              textAlign: "center", 
              marginVertical: 20
            }}>
              No mood entries for this {viewMode === "weekly" ? "week" : "month"}
            </Text>
          )}
        </View>
        {/* Trend Chart */}
        <View style={{ 
          width: "100%", 
          backgroundColor: theme.calendarBg || "#222222", 
          padding: getResponsiveStyles.padding.large, 
          marginBottom: 16, 
          borderRadius: 20,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.22,
          shadowRadius: 2.22,
          elevation: 3
        }}>
          <Text style={{ 
            color: theme.text, 
            fontSize: 20, 
            marginBottom: 16, 
            fontWeight: "bold",
          }}
          accessibilityRole="header">
            {viewMode === "weekly" ? "Daily" : "Weekly"} Mood Trend
          </Text>
          
          {hasValidTrendData && filteredEntries.length > 0 ? (
            <View style={{ alignItems: "center", marginBottom: 8 }}>
              <LineChart
                data={validTrendData}
                width={chartWidth}
                height={220}
                chartConfig={{
                  ...chartConfig,
                  fillShadowGradientFrom: theme.buttonBg || moodColors.good,
                  fillShadowGradientTo: `${theme.buttonBg || moodColors.good}00`,
                  strokeWidth: 2,
                }}
                bezier
                style={{ borderRadius: 16 }}
                withVerticalLines={false}
                withHorizontalLines={true}
                withVerticalLabels={true}
                withHorizontalLabels={true}
                fromZero={true}
                yAxisLabel=""
                yAxisSuffix=""
                accessible={true}
                accessibilityLabel={`${viewMode === "weekly" ? "Daily" : "Weekly"} mood trend chart`}
              />
            </View>
          ) : (
            <Text style={{ 
              color: theme.dimmedText || "#999999", 
              textAlign: "center", 
              marginVertical: 40
            }}>
              Not enough data to display {viewMode === "weekly" ? "daily" : "weekly"} trend
            </Text>
          )}
        </View>
        {/* Top Emotions */}
        <View style={{ 
          width: "100%", 
          backgroundColor: theme.calendarBg || "#222222", 
          padding: getResponsiveStyles.padding.large, 
          marginBottom: 16, 
          borderRadius: 20,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.22,
          shadowRadius: 2.22,
          elevation: 3
        }}>
          <Text style={{ 
            color: theme.text, 
            fontSize: 20, 
            marginBottom: 16, 
            fontWeight: "bold",
          }}
          accessibilityRole="header">
            Top Emotions
          </Text>
          
          {stats.topEmotions.length > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {stats.topEmotions.map((item, index) => (
                <View 
                  key={index} 
                  style={{ 
                    backgroundColor: `${theme.buttonBg || moodColors.good}20`, 
                    paddingHorizontal: 12, 
                    paddingVertical: 8, 
                    borderRadius: 16, 
                    marginRight: 8,
                    marginBottom: 8,
                    flexDirection: "row",
                    alignItems: "center"
                  }}
                  accessible={true}
                  accessibilityLabel={`${item.emotion} ${item.count} times`}
                >
                  <Text style={{ 
                    color: theme.buttonBg || moodColors.good, 
                    fontWeight: "bold",
                    fontSize: 15
                  }}>
                    {item.count}×
                  </Text>
                  <Text style={{ 
                    color: theme.text, 
                    marginLeft: 4
                  }}>
                    {item.emotion}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={{ 
              color: theme.dimmedText || "#999999", 
              textAlign: "center", 
              marginVertical: 20
            }}>
              No emotion data available for this {viewMode === "weekly" ? "week" : "month"}
            </Text>
          )}
        </View>
        {/* Insights */}
        <View style={{ 
          width: "100%", 
          backgroundColor: theme.calendarBg || "#222222", 
          padding: getResponsiveStyles.padding.large, 
          marginBottom: 16, 
          borderRadius: 20,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.22,
          shadowRadius: 2.22,
          elevation: 3
        }}>
          <Text style={{ 
            color: theme.text, 
            fontSize: 20, 
            marginBottom: 16, 
            fontWeight: "bold",
          }}
          accessibilityRole="header">
            Mood Insights
          </Text>
          
          {filteredEntries.length > 0 ? (
            <>
              <View style={{ 
                backgroundColor: `${theme.buttonBg || moodColors.good}15`, 
                padding: 16, 
                borderRadius: 12, 
                marginBottom: 12
              }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Ionicons name="sunny" size={18} color={theme.buttonBg || moodColors.good} style={{ marginRight: 8 }} />
                  <Text style={{ 
                    color: theme.text, 
                    flex: 1
                  }}>
                    {stats.avgScore > 3 
                      ? "Your overall mood has been positive!" 
                      : "You've been experiencing some challenges lately."}
                  </Text>
                </View>
              </View>
              
              <View style={{ 
                backgroundColor: `${theme.accent1 || "#5fa55a"}15`, 
                padding: 16, 
                borderRadius: 12 
              }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Ionicons name="trending-up" size={18} color={theme.accent1 || "#5fa55a"} style={{ marginRight: 8 }} />
                  <Text style={{ 
                    color: theme.text, 
                    flex: 1
                  }}>
                    {filteredEntries.length > 1 
                      ? `You've tracked ${filteredEntries.length} moods this ${viewMode === "weekly" ? "week" : "month"}.`
                      : `Keep tracking to see more insights!`}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <Text style={{ 
              color: theme.dimmedText || "#999999", 
              textAlign: "center", 
              marginVertical: 20
            }}>
              No insights available yet for this {viewMode === "weekly" ? "week" : "month"}
            </Text>
          )}
        </View>
      </ScrollView>
      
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