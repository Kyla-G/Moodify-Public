import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Modal, Image, useWindowDimensions, ScrollView } from "react-native";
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

// Map mood to colors
const moodToThemeMap: Record<string, string> = {
  "rad": "buttonBg",
  "good": "accent1",
  "meh": "accent2",
  "bad": "accent3",
  "awful": "accent4"
};

const moodIcons: Record<string, any> = {
  rad: MoodRad,
  good: MoodGood,
  meh: MoodMeh,
  bad: MoodBad,
  awful: MoodAwful,
};

interface CalendarMoodModalProps {
  visible: boolean;
  date: Date | null;
  onClose: () => void;
  existingEntries: MoodEntry[]; 
  theme?: any;
}

const CalendarMoodModal = ({
  visible,
  date,
  onClose,
  existingEntries = [],
  theme: propTheme
}: CalendarMoodModalProps) => {
  // Get theme from context if not provided as prop
  const themeContext = useTheme();
  const theme = propTheme || themeContext.theme;

  const { width, height } = useWindowDimensions();

  // Responsive sizing
  const isSmallScreen = width < 350;
  const isMediumScreen = width >= 350 && width < 500;

  const iconSize = isSmallScreen ? 20 : isMediumScreen ? 24 : 28;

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

  const dateString = date ? format(date, "EEEE, MMMM d, yyyy") : "";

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
          backgroundColor: theme.calendarBg,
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
              paddingBottom: 16,
            }}>
              <Ionicons
                name="calendar-outline"
                size={iconSize}
                color={theme.buttonBg}
                style={{ marginRight: 8 }}
              />
              <Text style={{
                fontSize: width < 350 ? 14 : 18,
                fontFamily: "LeagueSpartan-Bold",
                color: theme.buttonBg,
              }}>
                {dateString} ({existingEntries.length} {existingEntries.length === 1 ? 'entry' : 'entries'})
              </Text>
            </View>

            {/* Map through all entries for this date */}
            {existingEntries.map((entry, index) => {
              const entryMood = entry.mood || "";
              const entryMoodColor = getMoodThemeColor(entryMood);
              const time = entry.timestamp ?
                format(new Date(entry.timestamp), "h:mm a") :
                "Time not available";

              return (
                <View key={index}>
                  {/* Entry Header with Time */}
                  <View style={{
                    flexDirection: "row",
                    alignSelf: "center",
                    alignItems: "center",
                    marginBottom: 20,
                    borderTopWidth: 1,
                    borderTopColor: theme.background === "#000000" ? "#333333" : "#EEEEEE"
                  }}>
                    <Ionicons
                      name="time-outline"
                      size={iconSize - 4}
                      color={theme.text}
                      style={{ marginRight: 4, marginTop: 20, }}
                    />
                    <Text style={{
                      fontSize: width < 350 ? 14 : 15,
                      marginTop: 20,
                      color: theme.text,
                      fontFamily: "LeagueSpartan-Regular"
                    }}>
                      {time}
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
                      source={moodIcons[entry.mood] || moodIcons[entry.mood.toLowerCase()]}
                      style={{
                        width: width < 350 ? 30 : 40,
                        height: width < 350 ? 30 : 40,
                        marginRight: width < 350 ? 8 : 10,
                        resizeMode: "contain",
                        tintColor: entryMoodColor
                      }}
                    />

                    <Text style={{
                      fontSize: width < 350 ? 24 : 30,
                      fontFamily: "LeagueSpartan-Bold",
                      color: entryMoodColor,
                      marginRight: 8
                    }}>
                      {entryMood}
                    </Text>
                  </View>

                  {/* Emotions Section */}
                  <View style={{
                    marginBottom: 20,
                  }}>
                    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                      <Ionicons
                        name="heart-outline"
                        size={iconSize}
                        color={entryMoodColor}
                        style={{ marginRight: 6 }}
                      />
                      <Text style={{
                        fontSize: width < 350 ? 16 : 18,
                        fontFamily: "LeagueSpartan-Bold",
                        color: theme.text
                      }}>
                        Emotions
                      </Text>
                    </View>

                    <View style={{ flexDirection: "row", flexWrap: "wrap", paddingLeft: iconSize + 8 }}>
                      {entry.emotions && entry.emotions.length > 0 ? (
                        entry.emotions.map((emotion, emotionIndex) => (
                          <View
                            key={emotionIndex}
                            style={{
                              backgroundColor: entryMoodColor,
                              paddingHorizontal: 12,
                              paddingVertical: 6,
                              borderRadius: 16,
                              margin: 4
                            }}
                          >
                            <Text style={{ color: "white", fontFamily: "LeagueSpartan-Bold", fontSize: width < 350 ? 14 : 16, }}>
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
                  {(entry.journal && entry.journal.trim()) && (
                    <View style={{}}>
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Ionicons
                          name="journal-outline"
                          size={iconSize}
                          color={entryMoodColor}
                          style={{ marginRight: 6 }}
                        />
                        <Text style={{
                          fontSize: width < 350 ? 16 : 18,
                          fontFamily: "LeagueSpartan-Bold",
                          color: theme.text
                        }}>
                          Journal Entry
                        </Text>
                      </View>

                      <View style={{
                        padding: 12,
                        backgroundColor: theme.calendarBg,
                        borderRadius: 12
                      }}>
                        <Text style={{
                          color: theme.text,
                          fontFamily: "LeagueSpartan-Regular",
                          fontSize: width < 350 ? 14 : 16,
                          lineHeight: width < 350 ? 20 : 24
                        }}>
                          {entry.journal}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}

            {/* Close Button */}
            <View style={{
              flexDirection: "row",
              justifyContent: "center"
            }}>
              <TouchableOpacity
                onPress={onClose}
                style={{
                  paddingHorizontal: 28,
                  paddingVertical: 12,
                  borderRadius: 100,
                  backgroundColor: theme.buttonBg
                }}
              >
                <Text style={{
                  color: "white",
                  fontFamily: "LeagueSpartan-Bold",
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
export default CalendarMoodModal;