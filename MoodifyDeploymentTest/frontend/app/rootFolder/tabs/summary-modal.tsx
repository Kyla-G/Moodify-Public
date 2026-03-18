import React from "react";
import { View, Text, TouchableOpacity, Modal, Image, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format } from "date-fns";
import images from "@/constants/images";
import icons from "@/constants/icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import NetInfo from '@react-native-community/netinfo';
import { 
  getUserFromLocalStorage, 
  ensureXpRowExists, 
  STORAGE_KEYS
} from "@/app/services/userService";
import { addLocalMoodEntry } from "@/app/services/localMoodStorage";
import { emitMoodEntryChanged } from "@/app/services/moodSyncEvents";

// Tab bar visibility storage key
const TAB_BAR_VISIBILITY_KEY = "tab_bar_visible";
// Key to track chatbot start source
const CHATBOT_START_SOURCE_KEY = "chatbot_start_source";

// Map mood types to theme color properties
const moodToThemeMap = {
  "rad": "buttonBg",
  "good": "accent1",
  "meh": "accent2",
  "bad": "accent3",
  "awful": "accent4"
};

// Define props interface
interface SummaryModalProps {
  visible: boolean;
  onClose: () => void;
  selectedMood: string;
  selectedEmotions: string[];
  selectedDate: Date;
  onSaveEntry: () => void;
  theme: Record<string, any>;
  journalEntry?: string; // Add journal entry prop
  onStartConversation?: () => void; // Optional prop for backward compatibility
}

const SummaryModal = ({
  visible,
  onClose,
  selectedMood,
  selectedEmotions,
  selectedDate,
  onSaveEntry,
  theme,
  journalEntry = "", // Default to empty string
  onStartConversation
}: SummaryModalProps) => {
  const { width, height } = useWindowDimensions();
  const modalPadding = width < 350 ? 12 : 24;
  const iconSize = width < 350 ? 18 : 24;
  const navigation = useNavigation();

  // Get mood color from theme
  const getMoodThemeColor = (mood: string) => {
    if (!mood) return theme.calendarBg;
    
    // Convert "rad" to "Rad" if needed for mapping
    const normalizedMood = mood.toLowerCase();
    const themeProperty = moodToThemeMap[normalizedMood];
    
    if (themeProperty && theme[themeProperty]) {
      return theme[themeProperty];
    }
    
    return theme.text; // Fallback
  };

  const moodColor = getMoodThemeColor(selectedMood);

  // Format emotions for display
  const formattedEmotions = selectedEmotions.join(', ');

  // Function to save mood entry and set flags for XP
  const saveMoodEntry = async () => {
    try {
      // Get current user info
      const user = await getUserFromLocalStorage();
      if (!user || !user.user_id) {
        console.error("No user found - cannot save mood entry");
        return;
      }

      console.log("Saving mood entry:", {
        mood: selectedMood || "meh",
        emotions: selectedEmotions,
        journalEntry,
        date: selectedDate,
        userId: user.user_id.toString()
      });

      // Save mood entry to local storage
      const result = await addLocalMoodEntry(
        selectedMood || "meh",
        selectedEmotions,
        journalEntry,
        selectedDate,
        user.user_id.toString()
      );

      await AsyncStorage.setItem('last_mood_entry', JSON.stringify({
        mood: selectedMood || "meh",
        emotions: selectedEmotions,
        date: selectedDate.toISOString(),
        timestamp: new Date().toISOString()
      }));

      // Notify other components about the new entry
      emitMoodEntryChanged();
      
      // Check if XP can be claimed
      const nickname = await AsyncStorage.getItem(STORAGE_KEYS.NICKNAME);
      if (!nickname) {
        console.error("No nickname found - cannot set XP flags");
        return;
      }
      
      // Today's date in YYYY-MM-DD format
      const today = new Date().toISOString().split('T')[0];
      const claimKey = `${STORAGE_KEYS.DAILY_XP_CLAIM}_${user.user_id}_${nickname}`;
      
      // Check if XP was already claimed today
      const lastClaimDate = await AsyncStorage.getItem(claimKey);
      const canClaim = lastClaimDate !== today;
      
      if (canClaim) {
        // Set flags for mood entry XP (to be awarded in the chatbot)
        await AsyncStorage.setItem('mood_xp_earned', 'true');
        await AsyncStorage.setItem('mood_xp_amount', '5');
        console.log("Set flags for mood XP: 5 points");
      }
      
      console.log("Successfully saved mood entry");
      return result;
    } catch (error) {
      console.error("Error saving mood entry:", error);
      return null;
    }
  };

  // Handle Yes button click
  const handleYesClick = async () => {
    // First save the mood entry
    const result = await saveMoodEntry();
    if (!result) {
      console.error("Failed to save mood entry");
      // Still proceed to chatbot, but there may be issues
    }
    
    // Set a flag to indicate chatbot was started from summary modal
    // This will be used to determine the XP amount
    await AsyncStorage.setItem(CHATBOT_START_SOURCE_KEY, 'summary_modal');
    
    // Then close modal and navigate
    onClose();
    
    // Hide tab bar explicitly
    await AsyncStorage.setItem(TAB_BAR_VISIBILITY_KEY, 'hidden');
    
    // Use the onStartConversation prop if provided (for backward compatibility)
    if (onStartConversation) {
      setTimeout(() => {
        onStartConversation();
      }, 300);
    } else {
      // Navigate to ChatbotPage directly
      setTimeout(() => {
        // @ts-ignore: navigation type is generic
        navigation.navigate('Chatbot', { 
          screen: 'ChatbotPage',
          params: {
            fromSummary: true, // Optional param to indicate we're coming from summary
            mood: selectedMood,
            emotions: selectedEmotions,
            journal: journalEntry
          }
        });
      }, 300);
    }
  };

  // Handle No button click
  const handleNoClick = async () => {
    // Save entry but don't navigate to chatbot
    const result = await saveMoodEntry();
    
    // Still call the onSaveEntry callback to close everything
    onSaveEntry();
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: moodColor,
          paddingVertical: modalPadding,
          justifyContent: 'center',
          alignItems: 'center'
        }}
      >
        <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          {/* Close Button */}
          <TouchableOpacity
            onPress={onClose}
            style={{
              position: "absolute",
              top: height * 0.05,
              left: width * 0.05,
              zIndex: 10,
            }}
          >
            <Ionicons name="close" size={iconSize} color={theme.calendarBg} />
          </TouchableOpacity>

          <View
            style={{ 
              alignItems: 'center',
              justifyContent: 'center',
              padding: modalPadding 
            }}
          >
            <Text
              style={{ 
                color: theme.calendarBg,
                fontFamily: "LeagueSpartan",
                textAlign: "center",
                marginBottom: 2,
                fontSize: width < 350 ? 28 : 36
              }}
            >
              You're feeling
            </Text>

            <Text
              style={{ 
                color: theme.buttonText || theme.calendarBg,
                fontFamily: "LeagueSpartan-Bold",
                textAlign: "center",
                marginBottom: 40,
                fontSize: width < 350 ? 20 : 48
              }}
            >
              {selectedMood} and {formattedEmotions}
            </Text>

            <View style={{ 
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 40
            }}>
              <View style={{
                flexDirection: "row",
                alignItems: "center",
                marginRight: 16
              }}>
                <Ionicons 
                  name="calendar-outline" 
                  size={iconSize} 
                  color={theme.calendarBg} 
                  style={{ marginRight: 8 }} 
                />
                <Text
                  style={{ 
                    color: theme.calendarBg,
                    fontFamily: "LeagueSpartan",
                    textAlign: "center",
                    fontSize: width < 350 ? 16 : 20
                  }}
                >
                  {format(selectedDate, "MMMM dd, yyyy")}
                </Text>
              </View>

              <View style={{
                flexDirection: "row",
                alignItems: "center"
              }}>
                <Ionicons 
                  name="time-outline" 
                  size={iconSize} 
                  color={theme.calendarBg} 
                  style={{ marginRight: 8 }} 
                />
                <Text
                  style={{ 
                    color: theme.calendarBg,
                    fontFamily: "LeagueSpartan",
                    textAlign: "center",
                    fontSize: width < 350 ? 16 : 20
                  }}
                >
                  {format(selectedDate, "h:mm a")}
                </Text>
              </View>
            </View>
          </View>

          {/* Chatbot Section */}
          <View style={{ 
            padding: modalPadding, 
            width: '100%', 
            alignItems: 'flex-start' 
          }}>
            <Text
              style={{ 
                color: theme.calendarBg,
                fontFamily: "LeagueSpartan-Bold",
                marginBottom: 24,
                fontSize: width < 350 ? 20 : 24
              }}
            >
              Would you like to talk about it more?
            </Text>

            <View style={{
              alignItems: "flex-start"
            }}>
              <TouchableOpacity
                onPress={handleYesClick}
                style={{
                  paddingHorizontal: 24,
                  paddingVertical: 12,
                  borderRadius: 100,
                  alignItems: "center",
                  marginBottom: 8,
                  backgroundColor: theme.calendarBg
                }}
              >
                <Text
                  style={{ 
                    fontFamily: "LeagueSpartan-Bold",
                    fontSize: 24,
                    color: moodColor
                  }}
                >
                  Yes
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleNoClick}
                style={{
                  paddingHorizontal: 24,
                  paddingVertical: 12,
                  borderRadius: 100,
                  alignItems: "center",
                  marginBottom: 8,
                  backgroundColor: theme.calendarBg
                }}
              >
                <Text
                  style={{ 
                    fontFamily: "LeagueSpartan",
                    fontSize: 24,
                    color: moodColor
                  }}
                >
                  No
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <Image
            source={images.moodichat}
            style={{
              width: width * 1,
              height: width * 1,
              position: 'absolute',
              bottom: -130,
              left: 85,
              resizeMode: 'contain'
            }}
          />
        </SafeAreaView>
      </View>
    </Modal>
  );
};

export default SummaryModal;