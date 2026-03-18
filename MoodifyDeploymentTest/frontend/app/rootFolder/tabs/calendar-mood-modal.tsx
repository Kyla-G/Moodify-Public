import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Modal, Image, useWindowDimensions, ScrollView, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format, isAfter, startOfDay } from "date-fns";
import { useTheme } from "@/app/rootFolder/properties/themecontext";
import MoodRad from "@/assets/icons/MoodRad.png";
import MoodGood from "@/assets/icons/MoodGood.png";
import MoodMeh from "@/assets/icons/MoodMeh.png";
import MoodBad from "@/assets/icons/MoodBad.png";
import MoodAwful from "@/assets/icons/MoodAwful.png";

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

// Define mood descriptions to match emotion journal modal
const moodDescriptions: Record<string, string> = {
  rad: "I'm feeling amazing today!",
  good: "I'm having a good day",
  meh: "Just an average day",
  bad: "Not feeling great today",
  awful: "I'm having a really difficult day"
};

// Use the same emotions from emotion journal modal
const baseEmotions = [
  { name: "energetic", themeKey: "buttonBg" },
  { name: "excited", themeKey: "buttonBg" },
  { name: "confident", themeKey: "buttonBg" },
  { name: "happy", themeKey: "accent1" },
  { name: "calm", themeKey: "accent1" },
  { name: "grateful", themeKey: "accent1" },
  { name: "hopeful", themeKey: "accent1" },
  { name: "bored", themeKey: "accent2" },
  { name: "nervous", themeKey: "accent2" },
  { name: "confused", themeKey: "accent2" },
  { name: "anxious", themeKey: "accent2" },
  { name: "sad", themeKey: "accent3" },
  { name: "fearful", themeKey: "accent3" },
  { name: "stressed", themeKey: "accent3" },
  { name: "irritated", themeKey: "accent4" },
  { name: "angry", themeKey: "accent4" },
];

interface CalendarMoodModalProps {
  visible: boolean;
  date: Date | null;
  onClose: () => void;
  onSubmit: (mood: string, emotions: string[], journal: string | undefined) => void;
  existingEntry: MoodEntry | null;
  mode: 'view' | 'edit';
  theme?: any; 
}
const CalendarMoodModal = ({
  visible,
  date,
  onClose,
  onSubmit,
  existingEntry = null,
  mode = 'view',
  theme: propTheme  
}: CalendarMoodModalProps) => {
  // Get theme from context if not provided as prop
  const themeContext = useTheme();
  const theme = propTheme || themeContext.theme;
  
  const { width, height } = useWindowDimensions();
  
  // Responsive sizing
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
  
  // States for form inputs
  const [selectedMood, setSelectedMood] = useState("");
  const [selectedEmotions, setSelectedEmotions] = useState<string[]>([]);
  const [journalEntry, setJournalEntry] = useState("");
  const [viewMode, setViewMode] = useState<"view" | "edit">(mode);
  const [currentStep, setCurrentStep] = useState<"mood" | "emotions" | "journal" | "summary">("mood");

  // Reset form when modal opens
  useEffect(() => {
    if (visible) {
      if (existingEntry) {
        setSelectedMood(existingEntry.mood || "");
        setSelectedEmotions(existingEntry.emotions || []);
        setJournalEntry(existingEntry.journal || "");
        setViewMode(mode);
        if (mode === 'edit') {
          setCurrentStep("mood");
        }
      } else {
        setSelectedMood("");
        setSelectedEmotions([]);
        setJournalEntry("");
        setViewMode("edit");
        setCurrentStep("mood");
      }
    }
  }, [visible, existingEntry, mode]);

  // Don't render anything if not visible or no date selected
  if (!visible || !date) return null;
  
  // Get the appropriate color from theme based on mood
  const getMoodThemeColor = (mood: string): string => {
    if (!mood) return theme.buttonBg;
    
    const normalizedMood = mood.toLowerCase();
    const themeProperty = moodToThemeMap[mood] || moodToThemeMap[normalizedMood];
    
    if (themeProperty && theme[themeProperty as keyof typeof theme]) {
      return theme[themeProperty as keyof typeof theme];
    }
    
    return theme.buttonBg; // Fallback
  };
  
  // Get emotion color from theme
  const getEmotionThemeColor = (emotion: string): string => {
    const baseEmotion = baseEmotions.find(e => e.name === emotion);
    
    if (baseEmotion && theme[baseEmotion.themeKey]) {
      return theme[baseEmotion.themeKey];
    }
    
    return "#828282"; // Default fallback
  };
  
  const moodColor = getMoodThemeColor(selectedMood || (existingEntry?.mood || ""));
  
  // Toggle an emotion with 3 emotion limit
  const toggleEmotion = (emotion: string) => {
    if (selectedEmotions.includes(emotion)) {
      setSelectedEmotions(selectedEmotions.filter(e => e !== emotion));
    } else if (selectedEmotions.length < 3) {
      setSelectedEmotions([...selectedEmotions, emotion]);
    }
  };
  // Handle navigation between steps
  const goToNextStep = () => {
    if (currentStep === "mood") {
      setCurrentStep("emotions");
    } else if (currentStep === "emotions") {
      setCurrentStep("journal");
    } else if (currentStep === "journal") {
      setCurrentStep("summary");
    }
  };
  
  const goToPreviousStep = () => {
    if (currentStep === "emotions") {
      setCurrentStep("mood");
    } else if (currentStep === "journal") {
      setCurrentStep("emotions");
    } else if (currentStep === "summary") {
      setCurrentStep("journal");
    }
  };
  
  const handleSubmit = () => {
    if (!selectedMood) {
      alert("Please select a mood");
      return;
    }
    
    onSubmit(selectedMood, selectedEmotions, journalEntry);
    onClose();
  };

  const dateString = date ? format(date, "EEEE, MMMM d, yyyy") : "";
  const isFutureDate = date ? isAfter(startOfDay(date), startOfDay(new Date())) : false;

  // Display existing entry in view mode
  if (viewMode === "view" && existingEntry) {
    return (
      <Modal
        visible={visible}
        transparent={true}
        animationType="fade"
        onRequestClose={onClose}
      >
        <View style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "rgba(0, 0, 0, 0.5)",
          padding: width < 350 ? 12 : 20
        }}>
          <View style={{
            width: "90%",
            backgroundColor: theme.background === "#000000" ? "#1A1A1A" : "white",
            borderRadius: 20,
            padding: 16,
            maxHeight: height * 0.7,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.25,
            shadowRadius: 3.84,
            elevation: 5
          }}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 16,
                paddingTop: 8,
                paddingBottom: 16,
                borderBottomWidth: 1,
                borderBottomColor: theme.background === "#000000" ? "#333333" : "#EEEEEE"
              }}>
                <Ionicons 
                  name="calendar-outline" 
                  size={iconSize} 
                  color={theme.text} 
                  style={{ marginRight: 8 }}
                />
                <Text style={{
                  fontSize: width < 350 ? 14 : 16,
                  fontWeight: "600",
                  color: theme.text
                }}>
                  {dateString}
                </Text>
              </View>
              
              {/* Mood Details */}
              <View style={{ 
                flexDirection: "row", 
                alignItems: "center", 
                marginBottom: 16,
                paddingRight: 24
              }}>
                <Image
                  source={moodIcons[existingEntry.mood] || moodIcons[existingEntry.mood.toLowerCase()]}
                  style={{
                    width: width < 350 ? 40 : 50,
                    height: width < 350 ? 40 : 50,
                    marginRight: width < 350 ? 12 : 16,
                    resizeMode: "contain",
                    tintColor: "#888888"
                  }}
                />
                
                <Text style={{
                  fontSize: width < 350 ? 26 : 32,
                  fontWeight: "600",
                  color: moodColor,
                  marginRight: 8
                }}>
                  {existingEntry.mood.charAt(0).toUpperCase() + existingEntry.mood.slice(1)}
                </Text>
              </View>
              
              {/* Emotions Section */}
              <View style={{
                marginBottom: 16,
                paddingBottom: 16,
                borderBottomWidth: 1,
                borderBottomColor: theme.background === "#000000" ? "#333333" : "#EEEEEE"
              }}>
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                  <Ionicons 
                    name="heart-outline" 
                    size={iconSize} 
                    color={moodColor} 
                    style={{ marginRight: 8 }} 
                  />
                  <Text style={{
                    fontSize: width < 350 ? 14 : 16,
                    fontWeight: "bold",
                    color: theme.text
                  }}>
                    Emotions
                  </Text>
                </View>
                
                <View style={{ flexDirection: "row", flexWrap: "wrap", paddingLeft: iconSize + 8 }}>
                  {existingEntry.emotions && existingEntry.emotions.length > 0 ? (
                    existingEntry.emotions.map((emotion, index) => (
                      <View 
                        key={index}
                        style={{
                          backgroundColor: moodColor,
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: 16,
                          margin: 4
                        }}
                      >
                        <Text style={{ color: "white", fontWeight: "500" }}>
                          {emotion}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text style={{
                      fontSize: width < 350 ? 16 : 18,
                      color: theme.dimmedText,
                      fontStyle: "italic"
                    }}>
                      No emotions recorded
                    </Text>
                  )}
                </View>
              </View>
              
              {/* Journal Section */}
              <View style={{
                marginBottom: 16
              }}>
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                  <Ionicons 
                    name="journal-outline" 
                    size={iconSize} 
                    color={moodColor} 
                    style={{ marginRight: 8 }} 
                  />
                  <Text style={{
                    fontSize: width < 350 ? 14 : 16,
                    fontWeight: "bold",
                    color: theme.text
                  }}>
                    Journal Entry
                  </Text>
                </View>
                
                {existingEntry.journal && existingEntry.journal.trim() ? (
                  <View style={{
                    padding: 12,
                    backgroundColor: theme.calendarBg,
                    borderRadius: 12
                  }}>
                    <Text style={{
                      color: theme.text,
                      fontSize: width < 350 ? 14 : 16,
                      lineHeight: width < 350 ? 20 : 24
                    }}>
                      {existingEntry.journal}
                    </Text>
                  </View>
                ) : (
                  <Text style={{
                    fontSize: width < 350 ? 16 : 18,
                    color: theme.dimmedText,
                    fontStyle: "italic",
                    paddingLeft: iconSize + 8
                  }}>
                    No journal entry
                  </Text>
                )}
              </View>
              
              {/* Actions */}
              <View style={{
                marginTop: 8,
                flexDirection: "row",
                justifyContent: "center",
                gap: 16
              }}>
                <TouchableOpacity
                  onPress={() => setViewMode("edit")}
                  style={{
                    paddingHorizontal: 28,
                    paddingVertical: 12,
                    borderRadius: 100,
                    backgroundColor: theme.dimmedText
                  }}
                >
                  <Text style={{
                    color: "white",
                    fontWeight: "bold",
                    fontSize: 16
                  }}>
                    Edit
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  onPress={onClose}
                  style={{
                    paddingHorizontal: 28,
                    paddingVertical: 12,
                    borderRadius: 100,
                    backgroundColor: moodColor
                  }}
                >
                  <Text style={{
                    color: "white",
                    fontWeight: "bold",
                    fontSize: 16
                  }}>
                    Close
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  }
  // EDIT MODE - Create or update an entry - Step-based UI
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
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
              
              {/* Close Button */}
              <TouchableOpacity
                onPress={onClose}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  zIndex: 10,
                  padding: 10,
                  borderRadius: 20
                }}
              >
                <Ionicons name={currentStep === "mood" ? "close" : "arrow-back"} 
                  size={iconSize} 
                  color={theme.text} 
                  onPress={currentStep === "mood" ? onClose : goToPreviousStep}
                />
              </TouchableOpacity>

              {/* Header with Date */}
              <Text
                style={{ 
                  color: theme.text, 
                  fontFamily: "LeagueSpartan-Bold", 
                  marginTop: 16, 
                  marginBottom: 4, 
                  textAlign: 'center',
                  fontSize: headingFontSize,
                  paddingHorizontal: 20
                }}
              >
                {existingEntry ? "Edit Mood Entry" : "New Mood Entry"}
              </Text>
              
              <Text
                style={{ 
                  color: theme.dimmedText, 
                  fontFamily: "LeagueSpartan", 
                  marginBottom: 12, 
                  textAlign: 'center',
                  fontSize: subheadingFontSize - 2,
                }}
              >
                {dateString}
              </Text>
              
              {/* Progress Dots */}
              <View style={{
                flexDirection: "row",
                justifyContent: "center",
                marginBottom: 24,
                paddingHorizontal: 20
              }}>
                {["mood", "emotions", "journal", "summary"].map((step, index) => {
                  const isActive = (step === "mood" && currentStep === "mood") ||
                                 (step === "emotions" && currentStep === "emotions") ||
                                 (step === "journal" && currentStep === "journal") ||
                                 (step === "summary" && currentStep === "summary");
                                 
                  const isPassed = (currentStep === "emotions" && step === "mood") ||
                                 (currentStep === "journal" && (step === "mood" || step === "emotions")) ||
                                 (currentStep === "summary" && (step === "mood" || step === "emotions" || step === "journal"));
                                 
                  const dotColor = isActive ? 
                    (selectedMood ? getMoodThemeColor(selectedMood) : theme.buttonBg) : 
                    isPassed ? theme.buttonBg : theme.dimmedText;
                    
                  return (
                    <View 
                      key={step}
                      style={{
                        width: isActive ? 16 : 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: dotColor,
                        marginHorizontal: 4,
                        marginTop: 4
                      }}
                    />
                  );
                })}
              </View>
              {/* STEP 1: Mood Selection */}
              {currentStep === "mood" && (
                <View style={{ paddingHorizontal: 8, width: '100%' }}>
                  <Text style={{
                    color: theme.text,
                    fontFamily: "LeagueSpartan-Bold",
                    marginBottom: 8,
                    textAlign: "center",
                    fontSize: headingFontSize
                  }}>
                    How are you feeling?
                  </Text>
                  
                  <Text style={{
                    color: theme.dimmedText,
                    fontFamily: "LeagueSpartan",
                    marginBottom: 24,
                    textAlign: "center",
                    fontSize: subheadingFontSize
                  }}>
                    Select the mood that best reflects how you felt on this day
                  </Text>
                  
                  {/* Mood Selection Grid */}
                  <View style={{ 
                    flexDirection: 'row', 
                    flexWrap: 'wrap', 
                    justifyContent: 'space-between', 
                    width: '100%',
                    marginBottom: 30
                  }}>
                    {["rad", "good", "meh", "bad", "awful"].map((mood) => {
                      const moodName = mood.charAt(0).toUpperCase() + mood.slice(1);
                      const isSelected = selectedMood === mood;
                      const themeColor = getMoodThemeColor(mood);
                      
                      return (
                        <TouchableOpacity
                          key={mood}
                          onPress={() => setSelectedMood(mood)}
                          style={{
                            backgroundColor: themeColor,
                            padding: emotionPadding,
                            borderRadius: 14,
                            width: '46%',
                            alignItems: "center",
                            margin: '2%',
                            opacity: isSelected ? 1 : 0.7,
                            transform: [{ scale: isSelected ? 1.05 : 1 }],
                            marginBottom: 12
                          }}
                        >
                          <Image
                            source={moodIcons[moodName]}
                            style={{
                              width: isSmallScreen ? 40 : 48,
                              height: isSmallScreen ? 40 : 48,
                              resizeMode: "contain",
                              marginBottom: 8,
                              tintColor: theme.text
                            }}
                          />
                          
                          <Text style={{
                            fontSize: isSmallScreen ? 16 : 18,
                            fontWeight: "600",
                            color: theme.text,
                            marginBottom: 4,
                            fontFamily: "LeagueSpartan-Bold",
                            textShadowColor: 'rgba(0, 0, 0, 0.25)',
                            textShadowOffset: { width: 1, height: 1 },
                            textShadowRadius: 2
                          }}>
                            {moodName}
                          </Text>
                          
                          <Text style={{
                            fontSize: isSmallScreen ? 12 : 14,
                            color: theme.text,
                            textAlign: "center",
                            fontFamily: "LeagueSpartan",
                            opacity: 0.9
                          }}>
                            {moodDescriptions[mood]}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  
                  {/* Next Button */}
                  <View style={{ alignItems: "center", marginTop: 16 }}>
                    <TouchableOpacity
                      onPress={goToNextStep}
                      disabled={!selectedMood}
                      style={{
                        paddingHorizontal: 40,
                        paddingVertical: 14,
                        borderRadius: 100,
                        backgroundColor: selectedMood ? getMoodThemeColor(selectedMood) : theme.dimmedText,
                        opacity: selectedMood ? 1 : 0.5,
                        width: "80%"
                      }}
                    >
                      <Text style={{
                        color: "white",
                        fontWeight: "bold",
                        fontSize: 16,
                        textAlign: "center",
                        fontFamily: "LeagueSpartan-Bold"
                      }}>
                        Next: Add Emotions
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              {/* STEP 2: Emotions Selection */}
              {currentStep === "emotions" && selectedMood && (
                <View style={{ paddingHorizontal: 8, width: '100%' }}>
                  <Text style={{
                    color: theme.text,
                    fontFamily: "LeagueSpartan-Bold",
                    marginBottom: 8,
                    textAlign: "center",
                    fontSize: headingFontSize
                  }}>
                    Which emotions did you feel?
                  </Text>
                  
                  <Text style={{
                    color: theme.dimmedText,
                    fontFamily: "LeagueSpartan",
                    marginBottom: 16,
                    textAlign: "center",
                    fontSize: subheadingFontSize
                  }}>
                    Select up to 3 emotions that describe how you're feeling
                  </Text>
                  
                  <Text style={{
                    color: theme.dimmedText,
                    fontFamily: "LeagueSpartan",
                    marginBottom: 24,
                    textAlign: "center",
                    fontSize: subheadingFontSize - 2
                  }}>
                    Selected: {selectedEmotions.length}/3
                  </Text>
                  
                  {/* Selected Mood Indicator */}
                  <View style={{
                    flexDirection: "row",
                    alignItems: "center",
                    padding: 12,
                    backgroundColor: theme.calendarBg,
                    borderRadius: 16,
                    marginBottom: 20
                  }}>
                    <Image
                      source={moodIcons[selectedMood.charAt(0).toUpperCase() + selectedMood.slice(1)]}
                      style={{
                        width: 30,
                        height: 30,
                        resizeMode: "contain",
                        marginRight: 12
                      }}
                    />
                    
                    <Text style={{
                      fontSize: 16,
                      fontWeight: "600",
                      color: getMoodThemeColor(selectedMood),
                      fontFamily: "LeagueSpartan-Bold"
                    }}>
                      You selected: {selectedMood.charAt(0).toUpperCase() + selectedMood.slice(1)}
                    </Text>
                  </View>
                  
                  {/* Emotions Grid */}
                  <View style={{ 
                    flexDirection: 'row', 
                    flexWrap: 'wrap', 
                    justifyContent: 'center', 
                    width: '100%',
                    marginBottom: 30
                  }}>
                    {baseEmotions.map((emotion) => (
                      <TouchableOpacity
                        key={emotion.name}
                        style={{
                          backgroundColor: getEmotionThemeColor(emotion.name),
                          padding: emotionPadding,
                          borderRadius: 14,
                          width: isSmallScreen ? '46%' : '30%',
                          alignItems: "center",
                          margin: 6,
                          opacity: selectedEmotions.includes(emotion.name) ? 1 : 0.7,
                          transform: [{ scale: selectedEmotions.includes(emotion.name) ? 1.05 : 1 }]
                        }}
                        onPress={() => toggleEmotion(emotion.name)}
                        disabled={!selectedEmotions.includes(emotion.name) && selectedEmotions.length >= 3}
                      >
                        <Text style={{
                          color: theme.text,
                          fontSize: emotionFontSize,
                          fontFamily: "LeagueSpartan-Bold",
                          textShadowColor: 'rgba(0, 0, 0, 0.25)',
                          textShadowOffset: { width: 1, height: 1 },
                          textShadowRadius: 2
                        }}>
                          {emotion.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  
                  {/* Navigation Buttons */}
                  <View style={{ 
                    flexDirection: "row", 
                    justifyContent: "space-between",
                    marginTop: 16,
                    width: '100%'
                  }}>
                    <TouchableOpacity
                      onPress={goToPreviousStep}
                      style={{
                        paddingHorizontal: 20,
                        paddingVertical: 14,
                        borderRadius: 100,
                        backgroundColor: theme.dimmedText,
                        width: "45%"
                      }}
                    >
                      <Text style={{
                        color: "white",
                        fontWeight: "600",
                        fontSize: 16,
                        textAlign: "center",
                        fontFamily: "LeagueSpartan-Bold"
                      }}>
                        Back
                      </Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      onPress={goToNextStep}
                      style={{
                        paddingHorizontal: 20,
                        paddingVertical: 14,
                        borderRadius: 100,
                        backgroundColor: getMoodThemeColor(selectedMood),
                        width: "45%"
                      }}
                    >
                      <Text style={{
                        color: "white",
                        fontWeight: "bold",
                        fontSize: 16,
                        textAlign: "center",
                        fontFamily: "LeagueSpartan-Bold"
                      }}>
                        Next: Journal
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              {/* STEP 3: Journal Entry */}
              {currentStep === "journal" && selectedMood && (
                <View style={{ paddingHorizontal: 8, width: '100%' }}>
                  <Text style={{
                    color: theme.text,
                    fontFamily: "LeagueSpartan-Bold",
                    marginBottom: 8,
                    textAlign: "center",
                    fontSize: headingFontSize
                  }}>
                    Journal Entry
                  </Text>
                  
                  <Text style={{
                    color: theme.dimmedText,
                    fontFamily: "LeagueSpartan",
                    marginBottom: 16,
                    textAlign: "center",
                    fontSize: subheadingFontSize
                  }}>
                    Write about your day (optional)
                  </Text>
                  
                  {/* Selected Mood & Emotions Summary */}
                  <View style={{
                    padding: 12,
                    backgroundColor: theme.calendarBg,
                    borderRadius: 16,
                    marginBottom: 20
                  }}>
                    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                      <Image
                        source={moodIcons[selectedMood.charAt(0).toUpperCase() + selectedMood.slice(1)]}
                        style={{
                          width: 24,
                          height: 24,
                          resizeMode: "contain",
                          marginRight: 8
                        }}
                      />
                      
                      <Text style={{
                        fontSize: 16,
                        fontWeight: "600",
                        color: getMoodThemeColor(selectedMood),
                        fontFamily: "LeagueSpartan-Bold"
                      }}>
                        {selectedMood.charAt(0).toUpperCase() + selectedMood.slice(1)}
                      </Text>
                    </View>
                    
                    {selectedEmotions.length > 0 && (
                      <View style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        marginTop: 4,
                        paddingLeft: 32
                      }}>
                        {selectedEmotions.map((emotion, index) => (
                          <View 
                            key={index}
                            style={{
                              backgroundColor: `${getEmotionThemeColor(emotion)}90`,
                              paddingHorizontal: 8,
                              paddingVertical: 4,
                              borderRadius: 12,
                              margin: 2
                            }}
                          >
                            <Text style={{ color: "white", fontSize: 12, fontFamily: "LeagueSpartan" }}>
                              {emotion}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                  
                  {/* Journal Text Input */}
                  <View style={{ marginBottom: 24 }}>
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
                        Add notes here...
                      </Text>
                      
                      <TextInput
                        style={{
                          color: theme.text,
                          minHeight: Math.min(120, height * 0.2),
                          maxHeight: height * 0.25,
                          fontSize: journalFontSize,
                          fontFamily: "LeagueSpartan-Regular",
                          textAlignVertical: "top",
                          paddingTop: 2
                        }}
                        placeholder=""
                        placeholderTextColor={theme.dimmedText}
                        multiline
                        value={journalEntry}
                        onChangeText={setJournalEntry}
                      />
                    </View>
                  </View>
                  
                  {/* Navigation Buttons */}
                  <View style={{ 
                    flexDirection: "row", 
                    justifyContent: "space-between",
                    marginTop: 16,
                    width: '100%'
                  }}>
                    <TouchableOpacity
                      onPress={goToPreviousStep}
                      style={{
                        paddingHorizontal: 20,
                        paddingVertical: 14,
                        borderRadius: 100,
                        backgroundColor: theme.dimmedText,
                        width: "45%"
                      }}
                    >
                      <Text style={{
                        color: "white",
                        fontWeight: "600",
                        fontSize: 16,
                        textAlign: "center",
                        fontFamily: "LeagueSpartan-Bold"
                      }}>
                        Back
                      </Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      onPress={goToNextStep}
                      style={{
                        paddingHorizontal: 20,
                        paddingVertical: 14,
                        borderRadius: 100,
                        backgroundColor: getMoodThemeColor(selectedMood),
                        width: "45%"
                      }}
                    >
                      <Text style={{
                        color: "white",
                        fontWeight: "bold",
                        fontSize: 16,
                        textAlign: "center",
                        fontFamily: "LeagueSpartan-Bold"
                      }}>
                        Next: Review
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              {/* STEP 4: Summary */}
              {currentStep === "summary" && selectedMood && (
                <View style={{ paddingHorizontal: 8, width: '100%' }}>
                  <View style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 20,
                    marginBottom: 40
                  }}>
                    <Text style={{
                      color: theme.text,
                      fontFamily: "LeagueSpartan",
                      textAlign: "center",
                      marginBottom: 2,
                      fontSize: isSmallScreen ? 24 : 30
                    }}>
                      You're feeling
                    </Text>

                    <Text style={{
                      color: theme.text,
                      fontFamily: "LeagueSpartan-Bold",
                      textAlign: "center",
                      marginBottom: 30,
                      fontSize: isSmallScreen ? 20 : 40
                    }}>
                      {selectedMood} {selectedEmotions.length > 0 && `and ${selectedEmotions.join(', ')}`}
                    </Text>

                    <View style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: 30
                    }}>
                      <View style={{
                        flexDirection: "row",
                        alignItems: "center",
                        marginRight: 16
                      }}>
                        <Ionicons 
                          name="calendar-outline" 
                          size={iconSize} 
                          color={theme.text} 
                          style={{ marginRight: 8 }} 
                        />
                        <Text style={{
                          color: theme.text,
                          fontFamily: "LeagueSpartan",
                          textAlign: "center",
                          fontSize: isSmallScreen ? 16 : 20
                        }}>
                          {format(date, "MMMM dd, yyyy")}
                        </Text>
                      </View>

                      <View style={{
                        flexDirection: "row",
                        alignItems: "center"
                      }}>
                        <Ionicons 
                          name="time-outline" 
                          size={iconSize} 
                          color={theme.text} 
                          style={{ marginRight: 8 }} 
                        />
                        <Text style={{
                          color: theme.text,
                          fontFamily: "LeagueSpartan",
                          textAlign: "center",
                          fontSize: isSmallScreen ? 16 : 20
                        }}>
                          {format(date, "h:mm a")}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Actions */}
                  <View style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    marginTop: 24,
                    width: '100%'
                  }}>
                    <TouchableOpacity
                      onPress={goToPreviousStep}
                      style={{
                        paddingHorizontal: 20,
                        paddingVertical: 14,
                        borderRadius: 100,
                        backgroundColor: theme.dimmedText,
                        width: "45%"
                      }}
                    >
                      <Text style={{
                        color: "white",
                        fontWeight: "600",
                        fontSize: 16,
                        textAlign: "center",
                        fontFamily: "LeagueSpartan-Bold"
                      }}>
                        Back
                      </Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      onPress={handleSubmit}
                      style={{
                        paddingHorizontal: 20,
                        paddingVertical: 14,
                        borderRadius: 100,
                        backgroundColor: getMoodThemeColor(selectedMood),
                        width: "45%"
                      }}
                    >
                      <Text style={{
                        color: "white",
                        fontWeight: "bold",
                        fontSize: 16,
                        textAlign: "center",
                        fontFamily: "LeagueSpartan-Bold"
                      }}>
                        Save Entry
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

export default CalendarMoodModal;
