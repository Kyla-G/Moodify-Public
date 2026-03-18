// Renamed to _layout.tsx for TypeScript support
import * as React from 'react';
import { useEffect } from "react";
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

// Storage key for theme persistence (should match with other components)
const THEME_STORAGE_KEY = "app_selected_theme";

function ChatbotStack() {
  const { theme } = useTheme();
  return (
    <Stack.Navigator 
      screenOptions={{ 
        headerShown: false,
        contentStyle: { backgroundColor: theme.background }
      } as NativeStackNavigationOptions}
    >
      <Stack.Screen name="ChatbotStart" component={ChatbotStartScreen} />
      <Stack.Screen name="ChatbotPage" component={ChatbotPageScreen} />
      <Stack.Screen name="ChatbotHistoryPage" component={ChatbotHistoryPage} />
    </Stack.Navigator>
  );
}

export default function Layout() {
  const { theme, setThemeName } = useTheme();

  // Load saved theme on initial mount
  useEffect(() => {
    const loadSavedTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme) {
          setThemeName(savedTheme);
          console.log(`Layout: Applied saved theme: ${savedTheme}`);
        }
      } catch (error) {
        console.error("Layout: Error loading saved theme:", error);
      }
    };
    loadSavedTheme();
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