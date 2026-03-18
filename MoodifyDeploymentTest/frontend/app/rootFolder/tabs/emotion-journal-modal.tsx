// this is emotion-journal-modal.tsx

import React, { useMemo } from "react";
import { View, Text, TouchableOpacity, Modal, TextInput, ScrollView, useWindowDimensions, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

interface Theme {
  background: string;
  text: string;
  buttonBg: string;
  calendarBg: string;
  dimmedText: string;
  accent1: string;
  accent2: string;
  accent3: string;
  accent4: string;
  // Add other theme properties as needed
}

interface EmotionJournalModalProps {
  visible: boolean;
  onBack: () => void;
  selectedEmotions: string[];
  setSelectedEmotions: React.Dispatch<React.SetStateAction<string[]>>;
  journalEntry: string;
  setJournalEntry: React.Dispatch<React.SetStateAction<string>>;
  onContinue: () => void;
  theme: Theme;
  selectedMood?: string | null; // Add mood to adjust emotions ordering
  isEditing?: boolean; // Add editing flag
  originalEntry?: any | null; // Add original entry for editing
}

// Map emotion names to theme color properties
const emotionToThemeMap: Record<string, keyof Theme> = {
  "energetic": "buttonBg",
  "excited": "buttonBg",
  "confident": "buttonBg",
  "happy": "accent1",
  "calm": "accent1",
  "grateful": "accent1",
  "hopeful": "accent1",
  "bored": "accent2",
  "nervous": "accent2",
  "confused": "accent2",
  "anxious": "accent2",
  "sad": "accent3",
  "fearful": "accent3",
  "stressed": "accent3",
  "irritated": "accent4",
  "angry": "accent4",
};

// Map emotions to moods to determine relevance
const moodEmotionMapping: Record<string, string[]> = {
  "rad": ["energetic", "excited", "confident", "happy", "hopeful", "grateful", "calm", "bored", "nervous", "confused", "anxious", "stressed", "sad", "fearful", "irritated", "angry"],
  "good": ["happy", "grateful", "calm", "hopeful", "confident", "excited", "energetic", "bored", "nervous", "confused", "anxious", "stressed", "sad", "fearful", "irritated", "angry"],
  "meh": ["bored", "calm", "confused", "nervous", "anxious", "grateful", "happy", "hopeful", "confident", "energetic", "excited", "stressed", "sad", "fearful", "irritated", "angry"],
  "bad": ["sad", "anxious", "stressed", "nervous", "bored", "confused", "fearful", "irritated", "calm", "grateful", "hopeful", "happy", "confident", "energetic", "excited", "angry"],
  "awful": ["angry", "irritated", "fearful", "sad", "stressed", "anxious", "nervous", "confused", "bored", "calm", "grateful", "hopeful", "happy", "confident", "energetic", "excited"]
};

const EmotionJournalModal: React.FC<EmotionJournalModalProps> = ({
  visible,
  onBack,
  selectedEmotions,
  setSelectedEmotions,
  journalEntry,
  setJournalEntry,
  onContinue,
  theme,
  selectedMood = "meh", // Default to meh if not provided
  isEditing = false,
  originalEntry = null
}) => {
  const { width, height } = useWindowDimensions();
  
  // Responsive sizing based on screen dimensions
  const isSmallScreen = width < 350;
  const isMediumScreen = width >= 350 && width < 500;
  const isLargeScreen = width >= 500;
  
  const modalPadding = isSmallScreen ? 12 : isMediumScreen ? 18 : 24;
  const iconSize = isSmallScreen ? 20 : isMediumScreen ? 24 : 28;
  const headingFontSize = isSmallScreen ? 18 : isMediumScreen ? 20 : 22;
  const subheadingFontSize = isSmallScreen ? 14 : isMediumScreen ? 16 : 18;
  const emotionFontSize = isSmallScreen ? 14 : isMediumScreen ? 16 : 18;
  const emotionPadding = isSmallScreen ? 10 : isMediumScreen ? 12 : 14;
  const journalFontSize = isSmallScreen ? 14 : isMediumScreen ? 16 : 18;
  
  // Calculate emotion button size - smaller but still responsive
  const emotionButtonWidth = isSmallScreen ? '46%' : isMediumScreen ? '44%' : '30%';

  // Toggle emotion selection
  const toggleEmotion = (emotion: string) => {
    setSelectedEmotions(prev => {
      if (prev.includes(emotion)) {
        return prev.filter(e => e !== emotion);
      } else {
        if (prev.length < 3) {
          return [...prev, emotion];
        } else {
          return prev; // Do not add more than 3
        }
      }
    });
  };

  // Base emotions with default colors
  const baseEmotions = [
    { name: "energetic", defaultColor: "#FF6B35" },
    { name: "excited", defaultColor: "#FF6B35" },
    { name: "confident", defaultColor: "#FF6B35" },
    { name: "happy", defaultColor: "#31AC54" },
    { name: "calm", defaultColor: "#31AC54" },
    { name: "grateful", defaultColor: "#31AC54" },
    { name: "hopeful", defaultColor: "#31AC54" },
    { name: "bored", defaultColor: "#828282" },
    { name: "nervous", defaultColor: "#828282" },
    { name: "confused", defaultColor: "#828282" },
    { name: "anxious", defaultColor: "#828282" },
    { name: "sad", defaultColor: "#507EE3" },
    { name: "fearful", defaultColor: "#507EE3" },
    { name: "stressed", defaultColor: "#507EE3" },
    { name: "irritated", defaultColor: "#C22222" },
    { name: "angry", defaultColor: "#C22222" },
  ];

  // Get emotion color from theme
  const getEmotionThemeColor = (emotion: string): string => {
    const themeProperty = emotionToThemeMap[emotion];
    
    if (themeProperty && theme[themeProperty]) {
      return theme[themeProperty];
    }
    
    // Fallback to default color if not found in theme
    const baseEmotion = baseEmotions.find(e => e.name === emotion);
    return baseEmotion ? baseEmotion.defaultColor : "#828282";
  };

  // Order emotions based on selected mood
  const orderedEmotions = useMemo(() => {
    // If mood is not set or not found in mapping, use default order
    const normalizedMood = selectedMood?.toLowerCase() || "meh";
    const emotionOrder = moodEmotionMapping[normalizedMood] || Object.keys(emotionToThemeMap);
    
    // Map each emotion in order with its color
    return emotionOrder.map(emotionName => {
      const baseEmotion = baseEmotions.find(e => e.name === emotionName);
      return {
        name: emotionName,
        color: getEmotionThemeColor(emotionName),
        defaultColor: baseEmotion?.defaultColor || "#828282"
      };
    });
  }, [selectedMood, theme]);

  // Calculate journal input height based on screen size
  const journalHeight = Math.min(120, height * 0.2);

  return (
    <Modal visible={visible} transparent animationType="slide">
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: theme.background }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            style={{ 
              flex: 1, 
              backgroundColor: theme.background, 
              paddingTop: isSmallScreen ? 16 : 24 
            }}
            contentContainerStyle={{
              paddingHorizontal: modalPadding,
              paddingTop: height * 0.02,
              paddingBottom: height * 0.06
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={{ alignItems: 'center', width: '100%', position: 'relative' }}>
              <TouchableOpacity
                onPress={onBack}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  zIndex: 10,
                  padding: 10,
                  borderRadius: 20
                }}
              >
                <Ionicons name="arrow-back" size={iconSize} color={theme.text} />
              </TouchableOpacity>

              <Text
                style={{ 
                  color: theme.text, 
                  fontFamily: "LeagueSpartan-Bold", 
                  marginTop: 16, 
                  marginBottom: 12, 
                  textAlign: 'center',
                  fontSize: headingFontSize,
                  paddingHorizontal: 20
                }}
              >
                {isEditing ? "Edit emotions for your entry" : "Select up to 3 emotions that describe how you're feeling"}
              </Text>

              <Text
                style={{ 
                  color: theme.dimmedText, 
                  fontFamily: "LeagueSpartan", 
                  marginBottom: 24, 
                  textAlign: 'center',
                  fontSize: subheadingFontSize 
                }}
              >
                Selected: {selectedEmotions.length}/3
              </Text>

              {/* Show original emotions if editing */}
              {isEditing && originalEntry && (
                <View style={{
                  backgroundColor: `${theme.buttonBg}20`,
                  padding: 12,
                  borderRadius: 16,
                  marginBottom: 16,
                  width: '100%'
                }}>
                  <Text style={{
                    color: theme.text,
                    fontFamily: "LeagueSpartan-Bold",
                    marginBottom: 8,
                    fontSize: subheadingFontSize
                  }}>
                    Previous Emotion Entry:
                  </Text>
                  <Text style={{
                    color: theme.text,
                    fontFamily: "LeagueSpartan",
                    fontSize: subheadingFontSize
                  }}>
                    {Array.isArray(originalEntry.emotions) 
                      ? originalEntry.emotions.join(', ') 
                      : typeof originalEntry.emotions === 'string'
                        ? originalEntry.emotions
                        : 'None'}
                  </Text>
                </View>
              )}

              {/* Centered emotions container with improved spacing */}
              <View style={{ 
                flexDirection: 'row', 
                flexWrap: 'wrap', 
                justifyContent: 'center', 
                width: '100%',
                marginBottom: 30
              }}>
                {orderedEmotions.map((emotion) => (
                  <TouchableOpacity
                    key={emotion.name}
                    style={{
                      backgroundColor: emotion.color,
                      padding: emotionPadding,
                      borderRadius: 14,
                      width: emotionButtonWidth,
                      alignItems: "center",
                      margin: 6,
                      opacity: selectedEmotions.includes(emotion.name) ? 1 : 0.7,
                      transform: [{ scale: selectedEmotions.includes(emotion.name) ? 1.05 : 1 }]
                    }}
                    onPress={() => toggleEmotion(emotion.name)}
                  >
                    <Text
                      style={{
                        color: theme.text,
                        fontSize: emotionFontSize,
                        fontFamily: "LeagueSpartan-Bold",
                        textShadowColor: 'rgba(0, 0, 0, 0.25)',
                        textShadowOffset: { width: 1, height: 1 },
                        textShadowRadius: 2
                      }}
                    >
                      {emotion.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Journal Input Section with improved label spacing */}
              <View style={{ width: '100%' }}>
                <View style={{
                  backgroundColor: theme.calendarBg,
                  borderRadius: 16,
                  width: '100%',
                  paddingHorizontal: 16,
                  paddingTop: 16,
                  paddingBottom: 14
                }}>
                  <Text style={{ 
                    color: theme.dimmedText, 
                    fontSize: journalFontSize - 2,
                    fontFamily: "LeagueSpartan-Regular",
                    marginBottom: 8
                  }}>
                    {isEditing ? "Edit your journal entries here..." : "Add your journal entries here..."}
                  </Text>
                  
                  <TextInput
                    style={{
                      color: theme.text,
                      minHeight: journalHeight,
                      maxHeight: height * 0.25,
                      fontSize: journalFontSize,
                      fontFamily: "LeagueSpartan-Regular",
                      textAlignVertical: 'top',
                      paddingTop: 2
                    }}
                    placeholder=""
                    multiline
                    value={journalEntry}
                    onChangeText={setJournalEntry}
                  />
                </View>
              </View>

              <View style={{ 
                width: '100%', 
                alignItems: 'flex-end', 
                marginTop: 28
              }}>
                <TouchableOpacity
                  onPress={onContinue}
                  disabled={selectedEmotions.length < 1}
                  style={{
                    backgroundColor: theme.buttonBg,
                    padding: 16,
                    borderRadius: 40,
                    opacity: selectedEmotions.length < 1 ? 0.5 : 1
                  }}
                >
                  <Ionicons name="arrow-forward" size={iconSize} color={theme.background} />
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

export default EmotionJournalModal;