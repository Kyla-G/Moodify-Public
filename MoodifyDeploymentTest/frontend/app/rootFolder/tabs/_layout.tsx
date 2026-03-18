import * as React from 'react';
import { useEffect, useState } from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import HomeScreen from "./home-page";
import ChatbotStartScreen from "./chatbot-start";
import ChatbotPageScreen from "./chatbot-page";
import CalendarScreen from "./calendar-page";
import StatsScreen from "./stats-page";
import ChatbotHistoryPage from "./chatbot-history-page";
import { useTheme } from "../properties/themecontext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Storage key for theme persistence
const THEME_STORAGE_KEY = "app_selected_theme";
// Storage key for tab bar visibility
const TAB_BAR_VISIBILITY_KEY = "tab_bar_visible";

function ChatbotStack() {
  const { theme } = useTheme();
  
  return (
    <Stack.Navigator 
      screenOptions={{ 
        headerShown: false,
        contentStyle: { backgroundColor: theme.background }
      } as NativeStackNavigationOptions}
    >
      <Stack.Screen 
        name="ChatbotStart" 
        component={ChatbotStartScreen} 
      />
      <Stack.Screen 
        name="ChatbotPage" 
        component={ChatbotPageScreen}
        options={{ 
          gestureEnabled: false, // Prevent swipe back for immersive experience
        }}
        // Ensuring params are passed to the screen
        initialParams={{ fromSummary: false }}
      />
      <Stack.Screen 
        name="ChatbotHistoryPage" 
        component={ChatbotHistoryPage} 
      />
    </Stack.Navigator>
  );
}

export default function Layout() {
  const { theme, setThemeName } = useTheme();
  const [isTabBarVisible, setIsTabBarVisible] = useState(true);

  // Load saved theme and check tab bar visibility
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

    // to check tab bar visibility
    const checkTabBarVisibility = async () => {
      try {
        const value = await AsyncStorage.getItem(TAB_BAR_VISIBILITY_KEY);
        setIsTabBarVisible(value !== 'hidden');
      } catch (error) {
        console.error("Error checking tab bar visibility:", error);
      }
    };
    
    // Check immediately and set up interval
    checkTabBarVisibility();
    const interval = setInterval(checkTabBarVisibility, 300);
    
    return () => clearInterval(interval);
  }, []);

  return (
    <Tab.Navigator
      screenOptions={({ route }): BottomTabNavigationOptions => ({
        tabBarIcon: ({ color, size }) => {
          let iconName: string = "home";
          if (route.name === "Home") iconName = "home";
          else if (route.name === "Chatbot") iconName = "chatbubble-ellipses";
          else if (route.name === "Calendar") iconName = "calendar";
          else if (route.name === "Stats") iconName = "bar-chart";
          return <Ionicons name={iconName as any} size={size} color={color} />;
        },
        tabBarActiveTintColor: theme.buttonBg,
        tabBarInactiveTintColor: theme.dimmedText,
        tabBarStyle: {
          backgroundColor: theme.background,
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
          display: route.name === "Chatbot" && !isTabBarVisible ? 'none' : 'flex',
        },
        headerStyle: {
          backgroundColor: theme.background,
        },
        headerTintColor: theme.text,
        headerShown: false,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Chatbot" component={ChatbotStack} />
      <Tab.Screen name="Calendar" component={CalendarScreen} />
      <Tab.Screen name="Stats" component={StatsScreen} />
    </Tab.Navigator>
  );
}