import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Storage key for theme persistence
const THEME_STORAGE_KEY = "app_selected_theme";

// Define the theme structure with TypeScript interface
interface ThemeColors {
  [key: string]: string; // Allow dynamic string keys
  background: string;
  text: string;
  textDark: string;
  dimmedText: string;
  calendarBg: string;
  buttonBg: string;
  accent1: string;
  accent2: string;
  accent3: string;
  accent4: string;
  bgLight: string;
  name: string;
}

interface ThemeContextType {
  theme: ThemeColors;
  setThemeName: (themeName: string) => void;
  availableThemes: Record<string, ThemeColors>;
}

const themes: Record<string, ThemeColors> = {
  autumn: {
    background: "#111111", // Slightly lighter dark background
    text: "#FFFFFF",
    textDark: "#22223B",
    dimmedText: "#AAAAAA", // Lighter dimmed text to work with #eeeed0
    calendarBg: "#1A1A1A",
    buttonBg: "#D35400", // Warmer orange that works with #eeeed0
    accent1: "#2E8B57", // Forest green for good mood
    accent2: "#A9A9A9", // Gray for meh mood
    accent3: "#3366CC", // Royal blue for bad mood
    accent4: "#C0392B", // Darker red for awful mood
    bgLight: "#eeeed0", // Cream color as bgLight
    name: "Autumn"
  },
  spring: {
    background: "#111111", // Slightly lighter dark background 
    text: "#FFFFFF",
    textDark: "#22223B",
    dimmedText: "#AAAAAA",
    calendarBg: "#1A1A1A",
    buttonBg: "#DAA520", // Goldenrod yellow - works with cream
    accent1: "#7CB342", // Light green that complements cream
    accent2: "#E57373", // Light coral pink
    accent3: "#9575CD", // Soft purple
    accent4: "#5C6BC0", // Indigo
    bgLight: "#eeeed0", // Cream color
    name: "Spring"
  },
  winter: {
    background: "#111111", // Slightly lighter dark background
    text: "#FFFFFF",
    textDark: "#22223B",
    dimmedText: "#AAAAAA",
    calendarBg: "#1A1A1A",
    buttonBg: "#26A69A", // Teal that works with cream
    accent1: "#66BB6A", // Green
    accent2: "#42A5F5", // Blue
    accent3: "#5C6BC0", // Indigo
    accent4: "#7E57C2", // Purple
    bgLight: "#eeeed0", // Cream color
    name: "Winter"
  },
  summer: {
    background: "#111111", // Slightly lighter dark background
    text: "#FFFFFF",
    textDark: "#22223B",
    dimmedText: "#AAAAAA",
    calendarBg: "#1A1A1A",
    buttonBg: "#F57C00", // Darker orange
    accent1: "#FFA000", // Amber
    accent2: "#4CAF50", // Green
    accent3: "#00ACC1", // Cyan
    accent4: "#E53935", // Red
    bgLight: "#eeeed0", // Cream color
    name: "Summer"
  },
  light: {
    background: "#FAFAFA", // Very light gray
    text: "#212121", // Dark text
    textDark: "#22223B",
    dimmedText: "#757575", // Medium gray
    calendarBg: "#F5F5F5", // Lighter background for calendar
    buttonBg: "#D35400", // Using autumn orange
    accent1: "#7CB342", // Green from spring
    accent2: "#E57373", // Pink from spring
    accent3: "#42A5F5", // Blue from winter
    accent4: "#F57C00", // Orange from summer
    bgLight: "#eeeed0", // Cream color
    name: "Light"
  },
  // New theme palettes - refined to work with #eeeed0
  cosmic: {
    background: "#111111", // Slightly lighter dark background
    text: "#FFFFFF",
    textDark: "#22223B",
    dimmedText: "#AAAAAA",
    calendarBg: "#1E1E24",
    buttonBg: "#7B68EE", // Medium slate blue - works with cream
    accent1: "#9370DB", // Medium purple
    accent2: "#BA68C8", // Medium orchid
    accent3: "#5E35B1", // Deep purple
    accent4: "#283593", // Indigo
    bgLight: "#eeeed0", // Cream color
    name: "Cosmic"
  },
  neon: {
    background: "#111111", // Slightly lighter dark background
    text: "#FFFFFF",
    textDark: "#22223B",
    dimmedText: "#AAAAAA",
    calendarBg: "#1E1E1E", 
    buttonBg: "#FF1493", // Deep pink - works with cream
    accent1: "#00C853", // Green
    accent2: "#00B0FF", // Light blue
    accent3: "#FFAB00", // Amber
    accent4: "#D500F9", // Purple
    bgLight: "#eeeed0", // Cream color
    name: "Neon"
  },
  ocean: {
    background: "#0D1B2A", // Deep ocean background
    text: "#FFFFFF",
    textDark: "#22223B",
    dimmedText: "#AAAAAA",
    calendarBg: "#1B263B",
    buttonBg: "#1565C0", // Blue - works with cream
    accent1: "#0097A7", // Cyan
    accent2: "#00838F", // Teal
    accent3: "#0D47A1", // Deep blue
    accent4: "#006064", // Dark cyan
    bgLight: "#eeeed0", // Cream color
    name: "Ocean"
  },
  desert: {
    background: "#212121", // Dark background
    text: "#FFFFFF",
    textDark: "#22223B",
    dimmedText: "#AAAAAA",
    calendarBg: "#2C2C2C",
    buttonBg: "#B8860B", // Dark goldenrod - complements cream
    accent1: "#A1887F", // Brown
    accent2: "#8D6E63", // Brown
    accent3: "#D84315", // Deep orange
    accent4: "#6D4C41", // Brown
    bgLight: "#eeeed0", // Cream color
    name: "Desert"
  }
};

// Create the context with default values
const ThemeContext = createContext<ThemeContextType>({
  theme: themes.autumn,
  setThemeName: () => {},
  availableThemes: themes
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [theme, setTheme] = useState<ThemeColors>(themes.autumn);

  // Load saved theme on initial mount
  useEffect(() => {
    const loadSavedTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme && themes[savedTheme.toLowerCase()]) {
          setTheme(themes[savedTheme.toLowerCase()]);
          console.log(`Loaded saved theme: ${savedTheme}`);
        }
      } catch (error) {
        console.error("Error loading saved theme:", error);
      }
    };
    
    loadSavedTheme();
  }, []);

  const setThemeName = (themeName: string) => {
    const newTheme = themes[themeName.toLowerCase()];
    if (newTheme) {
      setTheme(newTheme);
      
      // Save theme to AsyncStorage
      AsyncStorage.setItem(THEME_STORAGE_KEY, themeName.toLowerCase())
        .then(() => console.log(`Theme ${themeName} saved to storage`))
        .catch(error => console.error("Error saving theme:", error));
    } else {
      console.warn(`Theme "${themeName}" not found`);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, setThemeName, availableThemes: themes }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);