import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, Animated, Dimensions } from 'react-native';
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "@/app/rootFolder/properties/themecontext";

interface ChatbotRatingModalProps {
  onSubmit: (rating: number, feedback: string) => void;
  visible: boolean;
  theme?: any; // Optional theme prop
}

// Storage key for tab bar visibility
const TAB_BAR_VISIBILITY_KEY = "tab_bar_visible";
// Theme storage key for AsyncStorage
const THEME_STORAGE_KEY = "app_selected_theme";

const { width } = Dimensions.get('window');

const ChatbotRatingModal: React.FC<ChatbotRatingModalProps> = ({ onSubmit, visible, theme: propTheme }) => {
  const [rating, setRating] = useState<number>(0);
  const [feedback, setFeedback] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [showThankYou, setShowThankYou] = useState<boolean>(false);
  const fadeAnim = useState(new Animated.Value(0))[0];
  
  // Use provided theme prop or context theme
  const themeContext = useTheme();
  const theme = propTheme || themeContext.theme;
  
  // Load saved theme from AsyncStorage on component mount if no theme prop
  useEffect(() => {
    if (!propTheme) {
      const loadSavedTheme = async () => {
        try {
          const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
          if (savedTheme) {
            themeContext.setThemeName(savedTheme);
          }
        } catch (error) {
          console.error("Error loading saved theme:", error);
        }
      };
      
      loadSavedTheme();
    }
  }, [propTheme]);
  
  // Fade in animation when visible
  useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, fadeAnim]);

  const handleSubmit = async () => {
    if (rating === 0) {
      setError('Please select a rating before submitting.');
      return;
    }
    
    // Show thank you message before closing
    setShowThankYou(true);
    
    // Wait for animation and then submit
    setTimeout(async () => {
      // Show the tab bar again by removing the 'hidden' flag
      await AsyncStorage.removeItem(TAB_BAR_VISIBILITY_KEY);
      
      // Call the original onSubmit function
      onSubmit(rating, feedback);
    }, 1500);
  };

  const getRatingLabel = () => {
    switch(rating) {
      case 1: return "Poor";
      case 2: return "Fair";
      case 3: return "Good";
      case 4: return "Very Good";
      case 5: return "Excellent";
      default: return "";
    }
  };

  if (showThankYou) {
    return (
      <View style={{ 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center', 
        backgroundColor: 'rgba(0,0,0,0.7)' 
      }}>
        <Animated.View style={{ 
          backgroundColor: theme.calendarBg,
          borderRadius: 20, 
          padding: 30, 
          alignItems: 'center',
          width: width * 0.8,
          opacity: fadeAnim,
          transform: [{ scale: fadeAnim }]
        }}>
          <Ionicons name="checkmark-circle" size={70} color={theme.buttonBg} />
          <Text style={{ 
            fontSize: 24, 
            fontWeight: 'bold', 
            color: theme.text, 
            marginTop: 16,
            textAlign: 'center'
          }}>
            Thank You For Your Feedback!
          </Text>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={{ 
      flex: 1, 
      justifyContent: 'center', 
      alignItems: 'center', 
      backgroundColor: 'rgba(0,0,0,0.7)' 
    }}>
      <Animated.View style={{ 
        backgroundColor: theme.calendarBg,
        width: width * 0.85, 
        padding: 24, 
        borderRadius: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 5,
        opacity: fadeAnim,
        transform: [{ translateY: fadeAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [20, 0]
        })}]
      }}>
        <Text style={{ 
          fontSize: 26, 
          fontWeight: 'bold', 
          textAlign: 'center', 
          color: theme.buttonBg, 
          marginBottom: 20 
        }}>
          Rate Your Conversation
        </Text>
        
        <Text style={{ 
          fontSize: 18, 
          color: theme.text, 
          marginBottom: 8,
          fontWeight: '500'
        }}>
          How helpful was Moodi today?
        </Text>
        
        <View style={{ 
          flexDirection: 'row', 
          justifyContent: 'center', 
          marginBottom: 20,
          marginTop: 8
        }}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity 
              key={star} 
              onPress={() => {
                setRating(star);
                setError('');
              }}
              style={{ 
                padding: 8, 
                marginHorizontal: 4
              }}
            >
              <Ionicons 
                name={rating >= star ? "star" : "star-outline"} 
                size={44} 
                color={rating >= star ? "#FFD700" : theme.dimmedText} 
              />
            </TouchableOpacity>
          ))}
        </View>
        
        {/* Rating label */}
        {rating > 0 && (
          <Text style={{ 
            fontSize: 18, 
            color: theme.buttonBg, 
            textAlign: 'center',
            fontWeight: '600',
            marginBottom: 16
          }}>
            {getRatingLabel()}
          </Text>
        )}
        
        <Text style={{ 
          fontSize: 18, 
          color: theme.text, 
          marginBottom: 8,
          fontWeight: '500'
        }}>
          Share your feedback (optional):
        </Text>
        
        <TextInput
          style={{
            borderWidth: 1,
            borderColor: `${theme.dimmedText}50`,
            borderRadius: 12,
            padding: 12,
            marginBottom: 16,
            color: theme.text,
            backgroundColor: `${theme.background}30`,
            height: 120,
            textAlignVertical: 'top'
          }}
          placeholder="What did you like? How can we improve?"
          placeholderTextColor={theme.dimmedText}
          multiline
          numberOfLines={4}
          value={feedback}
          onChangeText={setFeedback}
        />
        
        {error ? (
          <Text style={{ 
            color: "#FF3535", 
            textAlign: 'center', 
            marginBottom: 16,
            fontSize: 16
          }}>
            {error}
          </Text>
        ) : null}
        
        <TouchableOpacity 
          style={{
            backgroundColor: theme.buttonBg,
            paddingVertical: 14,
            borderRadius: 12,
            alignItems: 'center',
            marginTop: 8
          }}
          onPress={handleSubmit}
        >
          <Text style={{ 
            color: theme.background === "#000000" ? "#000000" : "#FFFFFF", 
            fontWeight: 'bold', 
            fontSize: 18 
          }}>
            Submit Feedback
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

export default ChatbotRatingModal;