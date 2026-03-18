import React, { useEffect } from "react";
import { View, Text, Image, TouchableOpacity, SafeAreaView, Animated } from "react-native";
import { useNavigation, CommonActions } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useWindowDimensions } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import images from "@/constants/images";
import { useTheme } from "@/app/rootFolder/properties/themecontext";

type ChatbotStackParamList = {
  ChatbotPage: undefined;
};

// Storage key for tab bar visibility
const TAB_BAR_VISIBILITY_KEY = "tab_bar_visible";
// Key to track chatbot start source
const CHATBOT_START_SOURCE_KEY = "chatbot_start_source";

export default function StartConversationModal() {
  const { width, height } = useWindowDimensions();
  const navigation = useNavigation<NativeStackNavigationProp<ChatbotStackParamList>>();
  const { theme } = useTheme();
  
  // Animated values for smooth transitions
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const slideAnim = React.useRef(new Animated.Value(50)).current;
  
  // Run entrance animation on component mount
  useEffect(() => {
    // Ensure tab bar is visible when this screen mounts
    AsyncStorage.setItem(TAB_BAR_VISIBILITY_KEY, 'visible');
    
    // Start entrance animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      })
    ]).start();
  }, [fadeAnim, slideAnim]);

  const handleStartChat = async () => {
    // First, animate out
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 30,
        duration: 300,
        useNativeDriver: true,
      })
    ]).start(async () => {
      try {
        // Keep the tab bar visible when navigating
        await AsyncStorage.setItem(TAB_BAR_VISIBILITY_KEY, 'visible');
        
        // Set a flag to indicate chatbot was started directly from this modal
        // This will be used to determine the XP amount
        await AsyncStorage.setItem(CHATBOT_START_SOURCE_KEY, 'start_modal');
        
        // Use reset instead of navigate to ensure clean navigation state
        navigation.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [{ name: 'ChatbotPage' }],
          })
        );
      } catch (error) {
        console.error("Error starting chat:", error);
      }
    });
  };

  return (
    <SafeAreaView style={{ 
      flex: 1, 
      justifyContent: "center", 
      alignItems: "center", 
      backgroundColor: theme.background 
    }}>
      <Animated.View style={{
        position: 'absolute',
        transform: [{ translateY: slideAnim }],
        opacity: fadeAnim,
      }}>
        <Image
          source={images.moodiwave}
          style={{
            width: width * 2,
            height: height * 0.65,
            marginBottom: height * -0.32,
            marginLeft: width * 0.3,
            resizeMode: "contain",
          }}
        />
      </Animated.View>
      
      <Animated.View style={{
        position: 'absolute',
        width: width * 0.85, 
        padding: 24,
        borderRadius: 20,
        backgroundColor: theme.calendarBg,
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }],
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 5,
      }}>
        <Text style={{ 
          fontSize: 28, 
          marginBottom: 24, 
          textAlign: "left", 
          fontFamily: "LeagueSpartan-Bold", 
          color: theme.buttonBg 
        }}>
          Need to talk?
        </Text>
        
        <Text style={{ 
          fontSize: 20, 
          marginBottom: 24, 
          textAlign: "center", 
          fontFamily: "LeagueSpartan-Regular", 
          color: theme.text 
        }}>
          Moodi is ready when you are.
        </Text>
        
        <TouchableOpacity 
          onPress={handleStartChat}
          style={{
            backgroundColor: theme.buttonBg,
            paddingVertical: 14,
            borderRadius: 15,
            width: 180,
            alignItems: 'center',
            alignSelf: 'center',
          }}
        >
          <Text style={{ 
            fontSize: 20, 
            fontFamily: "LeagueSpartan-Bold", 
            color: theme.background === "#000000" ? "#000000" : "#FFFFFF" 
          }}>
            Begin Chat
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  );
}
