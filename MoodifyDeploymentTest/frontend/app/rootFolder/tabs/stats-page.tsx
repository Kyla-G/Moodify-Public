import { useState, useEffect, useCallback, useMemo } from "react";
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Dimensions, Modal, Image } from "react-native";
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
  isSameDay,
  isWithinInterval,
  parseISO,
  getHours
} from "date-fns";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/app/rootFolder/properties/themecontext";
import { onMoodEntryChanged } from "@/app/services/moodSyncEvents";
import { getLocalMoodEntries } from "@/app/services/localMoodStorage";
import { useFocusEffect } from '@react-navigation/native';
import SettingsModal from "./settings-page"; 
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getUserFromLocalStorage } from "@/app/services/userService";
import NetInfo from '@react-native-community/netinfo';
import images from "@/constants/images";

const { width, height } = Dimensions.get("window");
const screenWidth = width - 40;
const chartWidth = screenWidth - 16;

// Theme storage key for AsyncStorage
const THEME_STORAGE_KEY = "app_selected_theme";

// Define MoodEntry interface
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

// Define StatsData interface
interface StatsData {
  moodCounts: Record<string, number>;
  avgScore: number;
  streak: number;
  topEmotions: Array<{emotion: string, count: number}>;
  journalPercentage: number;
  weeklyTrend: Array<{day?: string, week?: string, quarter?: string, score: number}>;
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
  // Added daily viewMode option to match home page
  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'monthly'>("weekly");
  const [selectedDate, setSelectedDate] = useState(new Date());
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

  // Define ordered moods (from highest to lowest)
  const orderedMoods = ["rad", "good", "meh", "bad", "awful"];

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
  // Generate empty trend data
  const generateEmptyTrend = useCallback(() => {
    if (viewMode === "weekly") {
      return Array(7).fill(0).map((_, index) => ({
        day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][index],
        score: 0
      }));
    } else if (viewMode === "daily") {
      // For daily view, we'll return data points for quarters of the day
      return Array(4).fill(0).map((_, index) => ({
        quarter: [
          'Morning (6-12)',
          'Afternoon (12-6)',
          'Evening (6-12)',
          'Night (12-6)'
        ][index],
        score: 0
      }));
    } else {
      return Array(4).fill(0).map((_, index) => ({
        week: `Week ${index + 1}`,
        score: 0
      }));
    }
  }, [viewMode]);

  // Calculate user's mood entry streak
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

  // Get quarter of the day from hour (0-23)
  const getQuarterFromHour = (hour: number): number => {
    if (hour >= 6 && hour < 12) return 0;      // Morning (6am-12pm)
    if (hour >= 12 && hour < 18) return 1;     // Afternoon (12pm-6pm)
    if (hour >= 18 && hour < 24) return 2;     // Evening (6pm-12am)
    return 3;                                  // Night (12am-6am)
  };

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
      } else if (viewMode === "daily") {
        // For daily view, calculate mood scores by quarter of day
        const quarterScores = Array(4).fill(0).map(() => ({ count: 0, total: 0 }));
        
        filteredEntries.forEach(entry => {
          if (!entry) return;
          
          try {
            // Safely parse the date
            let entryDate;
            if (entry.timestamp) {
              entryDate = new Date(entry.timestamp);
            } else if (entry.logged_date) {
              entryDate = parseISO(entry.logged_date);
            } else {
              return;
            }
            
            if (isNaN(entryDate.getTime())) return;
            
            // Only process entries for the selected day
            if (!isSameDay(entryDate, selectedDate)) return;
            
            const hour = getHours(entryDate);
            const quarterIndex = getQuarterFromHour(hour);
            
            const moodKey = entry.mood ? entry.mood.toLowerCase() : '';
            const moodScore = moodScores[moodKey] || 0;
            
            quarterScores[quarterIndex].count += 1;
            quarterScores[quarterIndex].total += moodScore;
          } catch (e) {
            console.error("Error processing entry for quarter trend data:", e);
          }
        });
        
        return quarterScores.map((data, index) => ({
          quarter: [
            'Morning',
            'Afternoon',
            'Evening',
            'Night'
          ][index],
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

      // Get the current streak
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

  // Filter entries based on view mode
  const filterEntriesByPeriod = useCallback(() => {
    if (!entries || entries.length === 0) {
      setFilteredEntries([]);
      return;
    }

    let entriesForPeriod: MoodEntry[] = []; 
    
    try {
      if (viewMode === "daily") {
        // Daily view - filter entries for just the selected date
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
            
            return isSameDay(entryDate, selectedDate);
          } catch (err) {
            console.error("Error filtering entry:", err);
            return false;
          }
        });
      } else if (viewMode === "weekly") {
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
  // Apply filters and calculate stats when changes occur
  useEffect(() => {
    filterEntriesByPeriod();
  }, [filterEntriesByPeriod]);

  useEffect(() => {
    calculateStats();
  }, [calculateStats]);
  
  // Format date range text for display
  const getDateRangeText = useMemo(() => {
    try {
      if (viewMode === "daily") {
        return format(selectedDate, "MMMM d, yyyy");
      } else if (viewMode === "weekly") {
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
    if (viewMode === "daily") {
      setSelectedDate(prevDate => {
        const newDate = new Date(prevDate);
        newDate.setDate(prevDate.getDate() - 1);
        return newDate;
      });
    } else if (viewMode === "weekly") {
      setSelectedDate(prevDate => subWeeks(prevDate, 1));
    } else {
      setSelectedDate(prevDate => subMonths(prevDate, 1));
    }
  }, [viewMode]);
  
  const goToNext = useCallback(() => {
    if (viewMode === "daily") {
      setSelectedDate(prevDate => {
        const newDate = new Date(prevDate);
        newDate.setDate(prevDate.getDate() + 1);
        return newDate;
      });
    } else if (viewMode === "weekly") {
      setSelectedDate(prevDate => addWeeks(prevDate, 1));
    } else {
      setSelectedDate(prevDate => addMonths(prevDate, 1));
    }
  }, [viewMode]);

  // Toggle between daily, weekly, and monthly views
  const toggleViewMode = useCallback(() => {
    if (viewMode === "daily") {
      setViewMode("weekly");
    } else if (viewMode === "weekly") {
      setViewMode("monthly");
    } else {
      setViewMode("daily");
    }
  }, [viewMode]);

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
  
  // Helper function to get icon name based on view mode
  const getViewModeIcon = useCallback(() => {
    if (viewMode === "daily") {
      return "today-outline";
    } else if (viewMode === "weekly") {
      return "calendar-outline";
    } else {
      return "calendar-number-outline";
    }
  }, [viewMode]);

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
    if (viewMode === "daily") {
      // For daily view by quarters
      return {
        labels: stats.weeklyTrend.map(item => item.quarter || ""),
        datasets: [{
          data: stats.weeklyTrend.map(item => 
            Number.isFinite(item.score) ? item.score : 0
          ),
          color: (opacity = 1) => theme.buttonBg || moodColors.good,
          strokeWidth: 2
        }]
      };
    } else {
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
    }
  }, [stats.weeklyTrend, viewMode, theme]);
  // Custom chart configuration with mood labels instead of numerical values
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
    },
    // Custom Y axis setup to show mood icons instead of numbers
    formatYLabel: (value: string) => {
      const numValue = Number(value);
      if (numValue >= 4.5) return "Rad";
      if (numValue >= 3.5) return "Good";
      if (numValue >= 2.5) return "Meh";
      if (numValue >= 1.5) return "Bad";
      return "Awful";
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
          <Text style={{ color: theme.text, marginTop: 16, fontFamily: "LaoSansPro-Regular" }}>Loading your mood data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style={theme.background === "#000000" ? "light" : "dark"} backgroundColor="transparent" />

      {/* Background Image - Added to match home page */}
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

      {/* Background Gradient */}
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
      
      {/* Header Navigation with Daily/Weekly/Monthly Toggle - Made identical to home page */}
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
            {getDateRangeText}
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
        
        {/* View Mode Indicator - Made identical to home page */}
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
              accessibilityRole="button"
              accessibilityState={{ selected: viewMode === "daily" }}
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
                paddingHorizontal: 12,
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
          fontFamily: "LeagueSpartan-Bold", 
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
            fontFamily: "LeagueSpartan-Bold",
          }}
          accessibilityRole="header">
            {viewMode === "daily" ? "Daily" : viewMode === "weekly" ? "Weekly" : "Monthly"} Summary
          </Text>
          
          <View style={{ flexDirection: "row", justifyContent: "space-around", marginBottom: 16 }}>
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: theme.dimmedText || "#999999", fontSize: 14, marginBottom: 4, fontFamily: "LaoSansPro-Regular" }}>
                Avg. Mood
              </Text>
              <Text style={{ color: theme.buttonBg || moodColors.good, fontSize: 24, fontWeight: "bold", fontFamily: "LeagueSpartan-Bold" }}>
                {stats.avgScore.toFixed(1)}
              </Text>
            </View>
            
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: theme.dimmedText || "#999999", fontSize: 14, marginBottom: 4, fontFamily: "LaoSansPro-Regular" }}>
                Entries
              </Text>
              <Text style={{ color: theme.buttonBg || moodColors.good, fontSize: 24, fontWeight: "bold", fontFamily: "LeagueSpartan-Bold" }}>
                {filteredEntries.length}
              </Text>
            </View>
            
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: theme.dimmedText || "#999999", fontSize: 14, marginBottom: 4, fontFamily: "LaoSansPro-Regular" }}>
                Journal %
              </Text>
              <Text style={{ color: theme.buttonBg || moodColors.good, fontSize: 24, fontWeight: "bold", fontFamily: "LeagueSpartan-Bold" }}>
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
                fontFamily: "LeagueSpartan-Bold",
              }}>
                {stats.streak} day streak
              </Text>
            </View>
          </View>
        </View>
        
        {/* Mood Distribution Chart - Rearranged from Rad to Awful (top to bottom) */}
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
            fontFamily: "LeagueSpartan-Bold",
          }}
          accessibilityRole="header">
            Mood Distribution
          </Text>
          
          {Object.keys(stats.moodCounts).length > 0 ? (
            <>
              {/* Bar chart with percentages - ordered from Rad to Awful */}
              {orderedMoods.map((mood) => {
                // Skip moods that don't have any entries
                if (!stats.moodCounts[mood]) return null;
                
                const percentage = (stats.moodCounts[mood] / filteredEntries.length) * 100;
                const displayMood = moodNames[mood] || mood;
                const moodColor = getMoodThemeColor(mood);
                
                return (
                  <View key={mood} style={{ marginBottom: 12 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                      <Text style={{ 
                        color: moodColor, 
                        fontWeight: "bold",
                        fontSize: 16,
                        fontFamily: "LeagueSpartan-Bold",
                      }}>
                        {displayMood}
                      </Text>
                      <Text style={{ 
                        color: theme.text, 
                        fontFamily: "LaoSansPro-Regular",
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
              marginVertical: 20,
              fontFamily: "LaoSansPro-Regular",
            }}>
              No mood entries for this {viewMode === "daily" ? "day" : viewMode === "weekly" ? "week" : "month"}
            </Text>
          )}
        </View>
     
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
            fontFamily: "LeagueSpartan-Bold",
          }}
          accessibilityRole="header">
            {viewMode === "daily" ? "Daily Mood by Time" : viewMode === "weekly" ? "Daily" : "Weekly"} Mood Trend
          </Text>
          
          {hasValidTrendData && filteredEntries.length > 0 ? (
            <View style={{ alignItems: "center", marginBottom: 8 }}>
              {/* Improved mood labels at y-axis positions */}
              <View style={{ 
                position: 'absolute', 
                left: 0, 
                top: 0, 
                height: 240, // Increased height to accommodate "No entries"
                width: 45, 
                justifyContent: 'space-between', 
                paddingVertical: 10, 
                zIndex: 10
              }}>
                {/* Rad - Top position */}
                <View style={{ alignItems: 'flex-start' }}>
                  <Text style={{ 
                    color: getMoodThemeColor("rad"), 
                    fontFamily: "LeagueSpartan-Bold", 
                    fontSize: width < 350 ? 10 : 12
                  }}>
                    Rad
                  </Text>
                </View>
                
                {/* Good */}
                <View style={{ alignItems: 'flex-start' }}>
                  <Text style={{ 
                    color: getMoodThemeColor("good"), 
                    fontFamily: "LeagueSpartan-Bold", 
                    fontSize: width < 350 ? 10 : 12
                  }}>
                    Good
                  </Text>
                </View>
                
                {/* Meh */}
                <View style={{ alignItems: 'flex-start' }}>
                  <Text style={{ 
                    color: getMoodThemeColor("meh"), 
                    fontFamily: "LeagueSpartan-Bold", 
                    fontSize: width < 350 ? 10 : 12
                  }}>
                    Meh
                  </Text>
                </View>
                
                {/* Bad */}
                <View style={{ alignItems: 'flex-start' }}>
                  <Text style={{ 
                    color: getMoodThemeColor("bad"), 
                    fontFamily: "LeagueSpartan-Bold", 
                    fontSize: width < 350 ? 10 : 12
                  }}>
                    Bad
                  </Text>
                </View>
                
                {/* Awful */}
                <View style={{ alignItems: 'flex-start' }}>
                  <Text style={{ 
                    color: getMoodThemeColor("awful"), 
                    fontFamily: "LeagueSpartan-Bold", 
                    fontSize: width < 350 ? 10 : 12
                  }}>
                    Awful
                  </Text>
                </View>
                
                {/* No entries - Bottom position */}
                <View style={{ alignItems: 'flex-start' }}>
                  <Text style={{ 
                    color: theme.dimmedText, 
                    fontFamily: "LeagueSpartan-Bold", 
                    fontSize: width < 350 ? 10 : 12
                  }}>
                    No entries
                  </Text>
                </View>
              </View>
              
              {/* Horizontal lines at each mood level for better readability */}
              <View style={{ 
                position: 'absolute', 
                left: 45, 
                top: 0, 
                height: 240, // Increased height to accommodate "No entries"
                width: chartWidth * 0.9 - 45, 
                justifyContent: 'space-between', 
                paddingVertical: 12, 
                zIndex: 5
              }}>
                {/* Rad line */}
                <View style={{ 
                  height: 1, 
                  width: '100%',
                  backgroundColor: `${getMoodThemeColor("rad")}30`,
                }} />
                
                {/* Good line */}
                <View style={{ 
                  height: 1, 
                  width: '100%',
                  backgroundColor: `${getMoodThemeColor("good")}30`,
                }} />
                
                {/* Meh line */}
                <View style={{ 
                  height: 1, 
                  width: '100%',
                  backgroundColor: `${getMoodThemeColor("meh")}30`,
                }} />
                
                {/* Bad line */}
                <View style={{ 
                  height: 1, 
                  width: '100%',
                  backgroundColor: `${getMoodThemeColor("bad")}30`,
                }} />
                
                {/* Awful line */}
                <View style={{ 
                  height: 1, 
                  width: '100%',
                  backgroundColor: `${getMoodThemeColor("awful")}30`,
                }} />
                
                {/* No entries line */}
                <View style={{ 
                  height: 1, 
                  width: '100%',
                  backgroundColor: `${theme.dimmedText}30`,
                  borderStyle: 'dashed',
                  borderWidth: 1,
                  borderColor: `${theme.dimmedText}40`,
                }} />
              </View>
              
              <LineChart
                data={validTrendData}
                width={chartWidth * 0.9}
                height={240} // Increased height to accommodate "No entries"
                chartConfig={{
                  ...chartConfig,
                  // Dynamic line color based on mood level
                  color: (opacity = 1, value) => {
                    // Map score ranges to mood colors
                    const score = typeof value === 'number' ? value : 0;
                    if (score >= 4.5) return getMoodThemeColor("rad");
                    if (score >= 3.5) return getMoodThemeColor("good");
                    if (score >= 2.5) return getMoodThemeColor("meh");
                    if (score >= 1.5) return getMoodThemeColor("bad");
                    if (score > 0) return getMoodThemeColor("awful");
                    return theme.dimmedText; // For zero/no entries
                  },
                  // Add gradient under the line
                  fillShadowGradient: theme.buttonBg || moodColors.good,
                  fillShadowGradientOpacity: 0.3,
                  fillShadowGradientFrom: theme.buttonBg || moodColors.good,
                  fillShadowGradientTo: `${theme.background}00`,
                  // Increase stroke width for better visibility
                  strokeWidth: 3,
                  // Remove default Y-axis labels since we have our own
                  propsForYLabels: {
                    opacity: 0
                  },
                  // Add dots at data points
                  propsForDots: {
                    r: "5",
                    strokeWidth: "2",
                    stroke: theme.background
                  }
                }}
                bezier
                style={{ 
                  borderRadius: 16, 
                  paddingLeft: 44,
                  marginTop: 5, 
                  marginBottom: 5
                }}
                withVerticalLines={true}
                withHorizontalLines={false} // We're adding our own horizontal lines
                withVerticalLabels={true}
                withHorizontalLabels={false}
                fromZero={true} // Changed to true to include the zero line for "No entries"
                yAxisInterval={1}
                yAxisSuffix=""
                yAxisLabel=""
                segments={6} // Increased to 6 to include "No entries"
                yMin={0} // Changed to 0 to include "No entries"
                yMax={5}
                formatYLabel={(value) => {
                  const numValue = parseFloat(value);
                  if (numValue >= 4.5) return "Rad";
                  if (numValue >= 3.5) return "Good";
                  if (numValue >= 2.5) return "Meh";
                  if (numValue >= 1.5) return "Bad";
                  if (numValue >= 0.5) return "Awful";
                  return "No entries";
                }}
                // Better accessibility
                accessible={true}
                accessibilityLabel={`${viewMode === "daily" ? "Daily by time" : viewMode === "weekly" ? "Daily" : "Weekly"} mood trend chart`}
              />
              
              {/* Add a legend to explain the chart */}
              <View style={{ 
                flexDirection: 'row', 
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 15,
                flexWrap: 'wrap'
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 16, marginBottom: 8 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: theme.buttonBg, marginRight: 4 }} />
                  <Text style={{ color: theme.dimmedText, fontSize: 12 }}>Current Mood</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 16, marginBottom: 8 }}>
                  <View style={{ 
                    width: 12, 
                    height: 3, 
                    backgroundColor: `${theme.dimmedText}50`, 
                    marginRight: 4,
                    borderStyle: 'dashed',
                    borderWidth: 1,
                    borderColor: `${theme.dimmedText}70`,
                  }} />
                  <Text style={{ color: theme.dimmedText, fontSize: 12 }}>No entries</Text>
                </View>
                {viewMode === 'daily' ? (
                  <Text style={{ color: theme.dimmedText, fontSize: 12, textAlign: 'center' }}>
                    Shows mood variations throughout your day
                  </Text>
                ) : viewMode === 'weekly' ? (
                  <Text style={{ color: theme.dimmedText, fontSize: 12, textAlign: 'center' }}>
                    Shows daily mood average for this week
                  </Text>
                ) : (
                  <Text style={{ color: theme.dimmedText, fontSize: 12, textAlign: 'center' }}>
                    Shows weekly mood average for this month
                  </Text>
                )}
              </View>
            </View>
          ) : (
            <View style={{ marginVertical: 40, alignItems: 'center' }}>
              <Ionicons name="analytics-outline" size={42} color={`${theme.dimmedText}60`} style={{ marginBottom: 12 }} />
              <Text style={{ 
                color: theme.dimmedText || "#999999", 
                textAlign: "center",
                fontFamily: "LaoSansPro-Regular",
              }}>
                Not enough data to display {viewMode === "daily" ? "time-based" : viewMode === "weekly" ? "daily" : "weekly"} trend
              </Text>
              <Text style={{ 
                color: `${theme.dimmedText}80` || "#999999", 
                textAlign: "center",
                fontSize: 12,
                marginTop: 8,
                fontFamily: "LaoSansPro-Regular",
                paddingHorizontal: 20
              }}>
                Add more mood entries to see your trend data here
              </Text>
            </View>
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
            fontFamily: "LeagueSpartan-Bold",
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
                    fontSize: 15,
                    fontFamily: "LeagueSpartan-Bold",
                  }}>
                    {item.count}×
                  </Text>
                  <Text style={{ 
                    color: theme.text, 
                    marginLeft: 4,
                    fontFamily: "LaoSansPro-Regular",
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
              marginVertical: 20,
              fontFamily: "LaoSansPro-Regular",
            }}>
              No emotion data available for this {viewMode === "daily" ? "day" : viewMode === "weekly" ? "week" : "month"}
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
            fontFamily: "LeagueSpartan-Bold",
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
                    flex: 1,
                    fontFamily: "LaoSansPro-Regular",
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
                    flex: 1,
                    fontFamily: "LaoSansPro-Regular",
                  }}>
                    {filteredEntries.length > 1 
                      ? `You've tracked ${filteredEntries.length} moods this ${viewMode === "daily" ? "day" : viewMode === "weekly" ? "week" : "month"}.`
                      : `Keep tracking to see more insights!`}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <Text style={{ 
              color: theme.dimmedText || "#999999", 
              textAlign: "center", 
              marginVertical: 20,
              fontFamily: "LaoSansPro-Regular",
            }}>
              No insights available yet for this {viewMode === "daily" ? "day" : viewMode === "weekly" ? "week" : "month"}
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