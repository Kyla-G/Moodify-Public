import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Modal, Image, useWindowDimensions, ScrollView, TextInput } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format } from "date-fns";
import { useTheme } from "@/app/rootFolder/properties/themecontext";

// Import mood icons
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

// Map mood types to theme color properties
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
const moodEmotions: Record<string, string[]> = {
  rad: ["Happy", "Excited", "Energetic", "Peaceful", "Confident", "Grateful", "Proud"],
  good: ["Content", "Calm", "Hopeful", "Relaxed", "Satisfied", "Comfortable", "Optimistic"],
  meh: ["Neutral", "Okay", "Bored", "Indifferent", "Tired", "Uncertain", "Distracted"],
  bad: ["Sad", "Anxious", "Stressed", "Frustrated", "Disappointed", "Worried", "Lonely"],
  awful: ["Depressed", "Angry", "Fearful", "Hopeless", "Overwhelmed", "Exhausted", "Hurt"]
};

// Define props interface with updated properties
interface CalendarMoodModalProps {
  visible: boolean;
  date: Date | null;
  onClose: () => void;
  onSubmit: (mood: string, emotions: string[], journal: string | undefined) => void;
  existingEntry: MoodEntry | null;
  mode: 'view' | 'edit';
  theme?: any; // Added theme prop that can be passed from parent
}
/**
 * Calendar Mood Modal Component
 * Displays detailed information about a mood entry when a calendar day is clicked
 * Also allows creating new mood entries
 */
const CalendarMoodModal = ({
  visible,
  date,
  onClose,
  onSubmit,
  existingEntry = null,
  mode = 'view',
  theme: propTheme  // Get theme from props if provided
}: CalendarMoodModalProps) => {
  // Get theme from context if not provided as prop
  const themeContext = useTheme();
  const theme = propTheme || themeContext.theme;
  
  const { width, height } = useWindowDimensions();
  const iconSize = width < 350 ? 18 : 24;
  
  // States for form inputs
  const [selectedMood, setSelectedMood] = useState("");
  const [selectedEmotions, setSelectedEmotions] = useState<string[]>([]);
  const [journalEntry, setJournalEntry] = useState("");
  const [viewMode, setViewMode] = useState<"view" | "edit">(mode);

  // Reset form when modal opens
  useEffect(() => {
    if (visible) {
      if (existingEntry) {
        setSelectedMood(existingEntry.mood || "");
        setSelectedEmotions(existingEntry.emotions || []);
        setJournalEntry(existingEntry.journal || "");
        setViewMode(mode);
      } else {
        setSelectedMood("");
        setSelectedEmotions([]);
        setJournalEntry("");
        setViewMode("edit");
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
  const moodColor = getMoodThemeColor(selectedMood || (existingEntry?.mood || ""));
  
  // Toggle an emotion in the selected emotions array
  const toggleEmotion = (emotion: string) => {
    if (selectedEmotions.includes(emotion)) {
      setSelectedEmotions(selectedEmotions.filter(e => e !== emotion));
    } else {
      setSelectedEmotions([...selectedEmotions, emotion]);
    }
  };
  
  // Handle form submission
  const handleSubmit = () => {
    if (!selectedMood) {
      alert("Please select a mood");
      return;
    }
    
    onSubmit(selectedMood, selectedEmotions, journalEntry);
    onClose();
  };

  const dateString = date ? format(date, "EEEE, MMMM d, yyyy") : "";
  
 // VIEW MODE - Display existing entry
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
            {/* Header with Date */}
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
                  tintColor: "#888888" // Apply grey tint to match calendar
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
  // EDIT MODE - Create or update an entry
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
          maxHeight: height * 0.8,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.25,
          shadowRadius: 3.84,
          elevation: 5
        }}>
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Close Button */}
            <TouchableOpacity
              onPress={onClose}
              style={{
                position: "absolute",
                top: 12,
                right: 12,
                zIndex: 1
              }}
            >
              <Ionicons name="close" size={24} color={theme.text} />
            </TouchableOpacity>
            
            {/* Header with Date */}
            <View style={{
              marginBottom: 20,
              paddingTop: 12,
              paddingBottom: 16,
              borderBottomWidth: 1,
              borderBottomColor: theme.background === "#000000" ? "#333333" : "#EEEEEE"
            }}>
              <Text style={{
                fontSize: 22,
                fontWeight: "bold",
                color: theme.text,
                textAlign: "center"
              }}>
                {existingEntry ? "Edit Mood Entry" : "New Mood Entry"}
              </Text>
              <Text style={{
                fontSize: 16,
                color: theme.dimmedText,
                textAlign: "center",
                marginTop: 4
              }}>
                {dateString}
              </Text>
            </View>
            {/* Mood Selection */}
            <View style={{ marginBottom: 20 }}>
              <Text style={{
                fontSize: 18,
                fontWeight: "bold",
                color: theme.text,
                marginBottom: 12
              }}>
                How are you feeling?
              </Text>
              
              <View style={{ flexDirection: "row", justifyContent: "space-around", flexWrap: "wrap" }}>
                {["Rad", "Good", "Meh", "Bad", "Awful"].map((mood) => (
                  <TouchableOpacity
                    key={mood}
                    onPress={() => setSelectedMood(mood.toLowerCase())}
                    style={{
                      alignItems: "center",
                      padding: 8,
                      borderRadius: 12,
                      backgroundColor: selectedMood === mood.toLowerCase() 
                        ? getMoodThemeColor(mood.toLowerCase()) + "20" 
                        : "transparent",
                      borderWidth: selectedMood === mood.toLowerCase() ? 2 : 0,
                      borderColor: getMoodThemeColor(mood.toLowerCase()),
                      margin: 4,
                      width: width / 5 - 16
                    }}
                  >
                    <Image
                      source={moodIcons[mood]}
                      style={{
                        width: 36,
                        height: 36,
                        resizeMode: "contain",
                        tintColor: selectedMood === mood.toLowerCase() ? undefined : "#888888" // Grey for unselected
                      }}
                    />
                    <Text style={{
                      fontSize: 14,
                      color: theme.text,
                      marginTop: 4
                    }}>
                      {mood}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            
            {/* Emotions Selection - only show if mood is selected */}
            {selectedMood && (
              <View style={{ marginBottom: 20 }}>
                <Text style={{
                  fontSize: 18,
                  fontWeight: "bold",
                  color: theme.text,
                  marginBottom: 12
                }}>
                  Select emotions (optional)
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                  {moodEmotions[selectedMood]?.map((emotion: string) => (
                    <TouchableOpacity
                      key={emotion}
                      onPress={() => toggleEmotion(emotion)}
                      style={{
                        backgroundColor: selectedEmotions.includes(emotion) 
                          ? getMoodThemeColor(selectedMood) 
                          : theme.calendarBg,
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 16,
                        margin: 4
                      }}
                    >
                      <Text style={{
                        color: selectedEmotions.includes(emotion) ? "white" : theme.text,
                        fontWeight: "500"
                      }}>
                        {emotion}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
            
            {/* Journal Entry */}
            <View style={{ marginBottom: 24 }}>
              <Text style={{
                fontSize: 18,
                fontWeight: "bold",
                color: theme.text,
                marginBottom: 12
              }}>
                Journal Entry (optional)
              </Text>
              
              <TextInput
                style={{
                  backgroundColor: theme.calendarBg,
                  borderRadius: 12,
                  padding: 12,
                  fontSize: 16,
                  color: theme.text,
                  minHeight: 120,
                  textAlignVertical: "top"
                }}
                placeholder="Write your thoughts here..."
                placeholderTextColor={theme.dimmedText}
                multiline
                value={journalEntry}
                onChangeText={setJournalEntry}
              />
            </View>
            {/* Submit Button */}
            <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 8 }}>
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={!selectedMood}
                style={{
                  paddingHorizontal: 40,
                  paddingVertical: 14,
                  borderRadius: 100,
                  backgroundColor: selectedMood ? getMoodThemeColor(selectedMood) : theme.dimmedText
                }}
              >
                <Text style={{
                  color: "white",
                  fontWeight: "bold",
                  fontSize: 18
                }}>
                  Save
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export default CalendarMoodModal;
