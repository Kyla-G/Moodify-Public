import React, { useState, useEffect, useRef } from "react";
import { 
  View, 
  Text, 
  TouchableOpacity, 
  Modal, 
  Image, 
  useWindowDimensions, 
  ScrollView,
  Platform,
  Animated,
  StyleSheet
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format, getDaysInMonth, startOfMonth, getDay, addMonths, subMonths } from "date-fns";
import icons from "@/constants/icons";

// Hours and minutes for the time picker
const hours = Array.from({ length: 12 }, (_, i) => i + 1);
const minutes = Array.from({ length: 60 }, (_, i) => i);
const periods = ["AM", "PM"];

// Weekday names
const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const moodIcons = {
  rad: icons.MoodRad,
  good: icons.MoodGood,
  meh: icons.MoodMeh,
  bad: icons.MoodBad,
  awful: icons.MoodAwful,
};

// Map mood types to theme color properties
const moodToThemeMap: Record<string, string> = {
  "rad": "buttonBg",
  "good": "accent1",
  "meh": "accent2",
  "bad": "accent3",
  "awful": "accent4"
};

// Define day info type
interface CalendarDay {
  date: Date | null;
  isCurrentMonth: boolean;
}

// Theme type
interface ThemeProps {
  background: string;
  text: string;
  calendarBg: string;
  buttonBg: string;
  accent1?: string;
  accent2?: string;
  accent3?: string;
  accent4?: string;
  [key: string]: string | undefined;
}

interface MoodSelectionModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectMood: (mood: string) => void;
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  isDatePickerVisible: boolean;
  setDatePickerVisible: (visible: boolean) => void;
  isTimePickerVisible: boolean;
  setTimePickerVisible: (visible: boolean) => void;
  theme: ThemeProps;
  isEditing?: boolean; // Add editing flag
  originalEntry?: any | null; // Add original entry for editing
}

// TimePickerColumn Component
interface TimePickerColumnProps {
  title: string;
  items: number[];
  selectedItem: number;
  onSelect: (item: number) => void;
  theme: ThemeProps;
  isSmallScreen: boolean;
}

const TimePickerColumn: React.FC<TimePickerColumnProps> = ({ 
  title, 
  items, 
  selectedItem, 
  onSelect, 
  theme, 
  isSmallScreen 
}) => {
  return (
    <View style={[
      styles.timePickerColumn,
      { flex: isSmallScreen ? items.length > 12 ? 0.8 : 1 : 1 }
    ]}>
      <Text style={[
        styles.timePickerTitle,
        { 
          color: theme.text,
          marginBottom: 4 // Reduced margin
        }
      ]}>
        {title}
      </Text>
      <View style={[
        styles.timePickerScroller,
        { borderColor: `${theme.text}20` }
      ]}>
        <ScrollView 
          showsVerticalScrollIndicator={false} 
          style={styles.timePickerScrollView}
          contentContainerStyle={styles.timePickerScrollContent}
        >
          {items.map((item) => (
            <TouchableOpacity
              key={`${title}-${item}`}
              style={[
                styles.timeItem,
                {
                  backgroundColor: selectedItem === item 
                    ? theme.buttonBg 
                    : 'transparent',
                  padding: 6 // Reduced padding
                }
              ]}
              onPress={() => onSelect(item)}
            >
              <Text style={[
                styles.timeItemText,
                {
                  color: selectedItem === item 
                    ? theme.calendarBg 
                    : theme.text,
                  fontWeight: selectedItem === item 
                    ? "bold" 
                    : "normal",
                  fontSize: isSmallScreen ? 14 : 16
                }
              ]}>
                {String(item).padStart(2, '0')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </View>
  );
};

const MoodSelectionModal: React.FC<MoodSelectionModalProps> = ({
  visible,
  onClose,
  onSelectMood,
  selectedDate,
  setSelectedDate,
  isDatePickerVisible,
  setDatePickerVisible,
  isTimePickerVisible,
  setTimePickerVisible,
  theme,
  isEditing = false,
  originalEntry = null
}) => {
  const { width, height } = useWindowDimensions();
  const isSmallScreen = width < 350;
  const isMediumScreen = width >= 350 && width < 500;
  const isLargeScreen = width >= 500;
  
  // Reduced padding values
  const modalPadding = isSmallScreen ? 8 : isLargeScreen ? 24 : 16;
  const iconSize = isSmallScreen ? 22 : isLargeScreen ? 32 : 28;
  const fontSize = isSmallScreen ? 22 : isLargeScreen ? 36 : 28;
  const calendarWidth = isLargeScreen ? "80%" : "100%";
  
  // Animation ref for modal appearance
  const fadeAnim = useRef(new Animated.Value(0)).current;
  
  // State for managing picker visibility
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  
  // States for custom calendar
  const [currentMonth, setCurrentMonth] = useState(new Date(selectedDate));
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);
  
  // Get current values for time picker
  const currentHour = selectedDate.getHours();
  const displayHour = currentHour > 12 ? currentHour - 12 : currentHour === 0 ? 12 : currentHour;
  const currentMinute = selectedDate.getMinutes();
  const currentPeriod = currentHour >= 12 ? "PM" : "AM";
  
  // State for time picker values
  const [selectedHour, setSelectedHour] = useState(displayHour);
  const [selectedMinute, setSelectedMinute] = useState(currentMinute);
  const [selectedPeriod, setSelectedPeriod] = useState(currentPeriod);
  
  // Calculate sizes based on screen dimensions
  const getResponsiveItemSize = () => {
    return isSmallScreen ? "20%" : isLargeScreen ? "15%" : "20%";
  };
  
  const getMoodIconSize = () => {
    return isSmallScreen ? 32 : isLargeScreen ? 52 : 40;
  };

  // Get mood color from theme
  const getMoodThemeColor = (mood: string): string => {
    if (!mood) return theme.calendarBg;
    
    // Convert to lowercase for mapping
    const normalizedMood = mood.toLowerCase();
    const themeProperty = moodToThemeMap[normalizedMood];
    
    if (themeProperty && theme[themeProperty]) {
      return theme[themeProperty] as string;
    }
    
    return theme.text; // Fallback
  };
  
  // Animation when modal appears
  useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
      
      // Reset the time picker values based on the currently selected date
      const newHour = selectedDate.getHours();
      const newDisplayHour = newHour > 12 ? newHour - 12 : newHour === 0 ? 12 : newHour;
      const newMinute = selectedDate.getMinutes();
      const newPeriod = newHour >= 12 ? "PM" : "AM";
      
      setSelectedHour(newDisplayHour);
      setSelectedMinute(newMinute);
      setSelectedPeriod(newPeriod);
      
      // Update the current month for the calendar
      setCurrentMonth(new Date(selectedDate));
    } else {
      fadeAnim.setValue(0);
    }
  }, [visible, fadeAnim, selectedDate]);

  // Generate calendar days for the current month
  useEffect(() => {
    const daysArray: CalendarDay[] = [];
    const daysInMonth = getDaysInMonth(currentMonth);
    const monthStart = startOfMonth(currentMonth);
    const startDay = getDay(monthStart); // 0 for Sunday, 1 for Monday, etc.

    // Add empty days for the start of the calendar
    for (let i = 0; i < startDay; i++) {
      daysArray.push({ date: null, isCurrentMonth: false });
    }

    // Add days of the month
    for (let i = 1; i <= daysInMonth; i++) {
      const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i);
      daysArray.push({ date, isCurrentMonth: true });
    }

    // Add empty days to complete the grid (if needed)
    const remainingDays = 7 - (daysArray.length % 7);
    if (remainingDays < 7) {
      for (let i = 0; i < remainingDays; i++) {
        daysArray.push({ date: null, isCurrentMonth: false });
      }
    }

    setCalendarDays(daysArray);
  }, [currentMonth]);

  // Handle date selection from calendar - preserve time component
  const handleDateSelect = (date: Date | null) => {
    if (date) {
      // Create a new date object with the selected date but preserve the time
      const newDate = new Date(selectedDate);
      newDate.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
      setSelectedDate(newDate);
      setShowDatePicker(false);
      if (setDatePickerVisible) setDatePickerVisible(false);
    }
  };

  // Handle month navigation
  const handlePrevMonth = () => {
    setCurrentMonth(subMonths(currentMonth, 1));
  };

  const handleNextMonth = () => {
    const nextMonth = addMonths(currentMonth, 1);
    // Prevent going to future months
    if (nextMonth <= new Date()) {
      setCurrentMonth(nextMonth);
    }
  };
  
  // Check if a date is equal to the selected date (only comparing year, month, day)
  const isDateEqual = (date1: Date, date2: Date): boolean => {
    return (
      date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate()
    );
  };

  // Check if a date is today
  const isToday = (date: Date): boolean => {
    const today = new Date();
    return isDateEqual(date, today);
  };

  // Apply time selection - preserve date component
  const handleTimeConfirm = () => {
    const newDate = new Date(selectedDate);
    let hours = selectedHour;
    
    // Convert to 24-hour format
    if (selectedPeriod === "PM" && selectedHour < 12) {
      hours += 12;
    } else if (selectedPeriod === "AM" && selectedHour === 12) {
      hours = 0;
    }
    
    newDate.setHours(hours, selectedMinute, 0, 0);
    setSelectedDate(newDate);
    setShowTimePicker(false);
    if (setTimePickerVisible) setTimePickerVisible(false);
  };

  // Connect custom pickers with the external visibility state
  useEffect(() => {
    setShowDatePicker(isDatePickerVisible);
  }, [isDatePickerVisible]);

  useEffect(() => {
    setShowTimePicker(isTimePickerVisible);
  }, [isTimePickerVisible]);

  // Update time picker values when picker opens
  useEffect(() => {
    if (showTimePicker) {
      const currentHour = selectedDate.getHours();
      const displayHour = currentHour > 12 ? currentHour - 12 : currentHour === 0 ? 12 : currentHour;
      const currentMinute = selectedDate.getMinutes();
      const currentPeriod = currentHour >= 12 ? "PM" : "AM";
      
      setSelectedHour(displayHour);
      setSelectedMinute(currentMinute);
      setSelectedPeriod(currentPeriod);
    }
  }, [showTimePicker, selectedDate]);
  
  return (
    <Modal visible={visible} transparent animationType="fade">
      <SafeAreaView edges={["top", "left", "right", "bottom"]} style={styles.safeArea}>
        <Animated.View 
          style={[
            styles.modalWrapper, 
            { opacity: fadeAnim }
          ]}
        >
          <View
            style={[
              styles.modalContainer,
              {
                paddingHorizontal: modalPadding,
                width: isLargeScreen ? "90%" : "95%",
                maxWidth: isLargeScreen ? 650 : 500,
                backgroundColor: theme.background,
                // Enhanced shadow for better visibility without background
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.25,
                shadowRadius: 20,
                elevation: 15,
                // Reduced top padding
                paddingTop: isLargeScreen ? 50 : 40,
                // Reduced bottom padding
                paddingBottom: isLargeScreen ? 20 : 16
              }
            ]}
          >
            {/* Close Button */}
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeButton,
                {
                  backgroundColor: `${theme.text}10`,
                  top: isLargeScreen ? 14 : 10,
                  right: isLargeScreen ? 14 : 10,
                }
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={iconSize} color={theme.buttonBg} />
            </TouchableOpacity>

            {/* Display editing information when in edit mode */}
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
                  fontWeight: 'bold',
                  marginBottom: 6,
                  fontSize: isSmallScreen ? 16 : 18,
                  textAlign: 'center'
                }}>
                  Editing Mood Entry
                </Text>
                <Text style={{
                  color: theme.text,
                  fontSize: isSmallScreen ? 14 : 16,
                  marginBottom: 4
                }}>
                  Previous Mood Entry: <Text style={{ fontWeight: 'bold', color: getMoodThemeColor(originalEntry.mood) }}>{originalEntry.mood}</Text>
                </Text>
                {originalEntry.timestamp && (
                  <Text style={{
                    color: theme.text,
                    fontSize: isSmallScreen ? 14 : 16
                  }}>
                    Date: {format(new Date(originalEntry.timestamp), "MMM dd, yyyy · h:mm a")}
                  </Text>
                )}
              </View>
            )}

            {/* Date & Time Selection - reduced margin */}
            <View style={[
              styles.dateTimeContainer,
              { marginTop: 10, marginBottom: 12 } // Reduced margins
            ]}>
              {/* Date Picker Button */}
              <TouchableOpacity
                onPress={() => {
                  setShowDatePicker(true);
                  setShowTimePicker(false);
                  setCurrentMonth(new Date(selectedDate));
                  if (setDatePickerVisible) setDatePickerVisible(true);
                  if (setTimePickerVisible) setTimePickerVisible(false);
                }}
                style={[
                  styles.dateTimeButton,
                  { backgroundColor: theme.calendarBg || "#222" }
                ]}
              >
                <Ionicons 
                  name="calendar-outline" 
                  size={iconSize} 
                  color={theme.buttonBg} 
                  style={styles.dateTimeIcon} 
                />
                <Text style={[
                  styles.dateTimeText,
                  { color: theme.text, fontSize: isSmallScreen ? 14 : 16, fontFamily: "LeagueSpartan-Bold" }
                ]}>
                  {format(selectedDate, "MMM dd, yyyy")}
                </Text>
              </TouchableOpacity>

              {/* Time Picker Button */}
              <TouchableOpacity
                onPress={() => {
                  setShowTimePicker(true);
                  setShowDatePicker(false);
                  if (setTimePickerVisible) setTimePickerVisible(true);
                  if (setDatePickerVisible) setDatePickerVisible(false);
                }}
                style={[
                  styles.dateTimeButton,
                  { backgroundColor: theme.calendarBg || "#222" }
                ]}
              >
                <Ionicons 
                  name="time-outline" 
                  size={iconSize} 
                  color={theme.buttonBg} 
                  style={styles.dateTimeIcon} 
                />
                <Text style={[
                  styles.dateTimeText,
                  { color: theme.text, fontSize: isSmallScreen ? 14 : 16, fontFamily: "LeagueSpartan-Bold" }
                ]}>
                  {format(selectedDate, "h:mm a")}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Date Picker */}
            {showDatePicker && (
              <View style={[
                styles.calendarContainer,
                {
                  backgroundColor: theme.calendarBg || "#222",
                  width: calendarWidth,
                  alignSelf: "center",
                  maxWidth: 450,
                  marginTop: 10,
                  marginBottom: 12
                }
              ]}>
                {/* Month Navigation */}
                <View style={[
                  styles.monthNavigation,
                  { marginBottom: 10 }
                ]}>
                  <TouchableOpacity onPress={handlePrevMonth}>
                    <Ionicons name="chevron-back" size={iconSize} color={theme.text} />
                  </TouchableOpacity>
                  <Text style={[
                    styles.monthTitle,
                    {
                      color: theme.text,
                      fontSize: isSmallScreen ? 16 : 18
                    }
                  ]}>
                    {format(currentMonth, "MMMM yyyy")}
                  </Text>
                  <TouchableOpacity onPress={handleNextMonth}>
                    <Ionicons name="chevron-forward" size={iconSize} color={theme.text} />
                  </TouchableOpacity>
                </View>
                
                {/* Weekday headers */}
                <View style={[
                  styles.weekdayHeader,
                  { marginBottom: 6 }
                ]}>
                  {weekDays.map((day) => (
                    <Text 
                      key={day} 
                      style={[
                        styles.weekdayText,
                        { color: theme.text }
                      ]}
                    >
                      {day}
                    </Text>
                  ))}
                </View>
                
                {/* Calendar grid */}
                <View style={styles.calendarGrid}>
                  {calendarDays.map((item, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.calendarDay}
                      disabled={!item.date || (item.date && item.date > new Date())}
                      onPress={() => item.date && handleDateSelect(item.date)}
                    >
                      <View 
                        style={[
                          styles.dayCircle,
                          {
                            backgroundColor: item.date && isDateEqual(item.date, selectedDate) 
                              ? theme.buttonBg
                              : item.date && isToday(item.date)
                                ? `${theme.buttonBg}30`
                                : 'transparent'
                          }
                        ]}
                      >
                        {item.date && (
                          <Text 
                            style={[
                              styles.dayText,
                              {
                                color: item.date && isDateEqual(item.date, selectedDate)
                                  ? theme.calendarBg
                                  : theme.text,
                                fontWeight: (item.date && (isDateEqual(item.date, selectedDate) || isToday(item.date)))
                                  ? "bold"
                                  : "normal"
                              }
                            ]}
                          >
                            {item.date.getDate()}
                          </Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Time Picker */}
            {showTimePicker && (
              <View style={[
                styles.timePickerContainer,
                {
                  backgroundColor: theme.calendarBg || "#222",
                  width: calendarWidth,
                  alignSelf: "center",
                  maxWidth: 450,
                  marginTop: 10,
                  marginBottom: 12,
                  padding: 12
                }
              ]}>
                <View style={styles.timePickerContent}>
                  <TimePickerColumn
                    title="Hour"
                    items={hours}
                    selectedItem={selectedHour}
                    onSelect={setSelectedHour}
                    theme={theme}
                    isSmallScreen={isSmallScreen}
                  />
                  
                  <TimePickerColumn
                    title="Minute"
                    items={minutes}
                    selectedItem={selectedMinute}
                    onSelect={setSelectedMinute}
                    theme={theme}
                    isSmallScreen={isSmallScreen}
                  />
                  
                  <View style={[
                    styles.amPmContainer,
                    { flex: isSmallScreen ? 0.8 : 1 }
                  ]}>
                    <Text style={[
                      styles.timePickerTitle,
                      { color: theme.text }
                    ]}>AM/PM</Text>
                    <View style={[
                      styles.amPmSelector,
                      { borderColor: `${theme.text}20` }
                    ]}>
                      {periods.map((period) => (
                        <TouchableOpacity
                          key={`period-${period}`}
                          style={[
                            styles.periodButton,
                            {
                              backgroundColor: selectedPeriod === period ? theme.buttonBg : 'transparent'
                            }
                          ]}
                          onPress={() => setSelectedPeriod(period)}
                        >
                          <Text style={[
                            styles.periodText,
                            {
                              color: selectedPeriod === period ? theme.calendarBg : theme.text,
                              fontWeight: selectedPeriod === period ? "bold" : "normal"
                            }
                          ]}>
                            {period}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>
                
                <TouchableOpacity
                  onPress={handleTimeConfirm}
                  style={[
                    styles.confirmButton,
                    { 
                      backgroundColor: theme.buttonBg,
                      marginTop: 12
                    }
                  ]}
                >
                  <Text style={[
                    styles.confirmButtonText,
                    { color: theme.calendarBg }
                  ]}>Confirm Time</Text>
                </TouchableOpacity>
              </View>
            )}

           {/* Mood Selection */}
           {!showDatePicker && !showTimePicker && (
              <View style={[
                styles.moodGrid,
                { 
                  justifyContent: isLargeScreen ? "center" : "space-between",
                  marginTop: 0,
                  marginBottom: 10
                }
              ]}>
                {Object.keys(moodIcons).map((mood) => {
                  const moodColor = getMoodThemeColor(mood);
                  
                  return (
                    <TouchableOpacity
                      key={mood}
                      style={[
                        styles.moodButton,
                        { 
                          width: getResponsiveItemSize(),
                          padding: isLargeScreen ? 16 : 8,
                          marginVertical: 6
                        }
                      ]}
                      onPress={() => onSelectMood(mood)}
                      activeOpacity={0.7}
                    >
                      <View style={[
                        styles.moodIconContainer,
                        {
                          backgroundColor: `${moodColor}15`,
                          padding: isLargeScreen ? 10 : 6,
                          borderRadius: isLargeScreen ? 30 : 20
                        }
                      ]}>
                        <Image 
                          source={moodIcons[mood]}
                          style={[
                            styles.moodIcon,
                            {
                              width: getMoodIconSize(),
                              height: getMoodIconSize(),
                              tintColor: moodColor
                            }
                          ]}
                        />
                      </View>
                      <Text style={[
                        styles.moodLabel,
                        {
                          color: theme.text,
                          fontSize: isSmallScreen ? 12 : isLargeScreen ? 16 : 14,
                          marginTop: isLargeScreen ? 8 : 4
                        }
                      ]}>
                        {mood.charAt(0).toUpperCase() + mood.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </Animated.View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    borderRadius: 24,
    alignItems: 'center',
    borderWidth: 0,
  },
  closeButton: {
    position: 'absolute',
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateTimeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 4,
  },
  dateTimeButton: {
    flex: 1,
    marginHorizontal: 6,
    borderRadius: 12,
    padding: 6,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  dateTimeIcon: {
    marginRight: 6,
  },
  dateTimeText: {
    fontWeight: 'bold',
  },
  calendarContainer: {
    borderRadius: 16,
    padding: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  monthNavigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthTitle: {
    fontWeight: 'bold',
  },
  weekdayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekdayText: {
    fontWeight: 'bold',
    textAlign: 'center',
    width: `${100/7}%`,
    fontSize: 14,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDay: { 
    width: `${100/7}%`, 
    aspectRatio: 1,
  },
  dayCircle: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    margin: 3,
    borderRadius: 100,
  },
  dayText: {
    // No fontFamily
  },
  timePickerContainer: {
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  timePickerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timePickerColumn: {
    marginHorizontal: 2,
  },
  timePickerTitle: {
    textAlign: 'center',
    fontWeight: 'bold',
  },
  timePickerScroller: {
    height: 150,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  timePickerScrollView: {
    flex: 1,
  },
  timePickerScrollContent: {
    paddingVertical: 6,
  },
  timeItem: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeItemText: {
    textAlign: 'center',
  },
  amPmContainer: {
    marginHorizontal: 2,
  },
  amPmSelector: {
    height: 150,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
  },
  periodButton: {
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodText: {
    textAlign: 'center',
  },
  confirmButton: {
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmButtonText: {
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 16,
  },
  moodTitle: {
    fontWeight: 'bold',
    textAlign: 'center',
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
  },
  moodButton: {
    alignItems: 'center',
  },
  moodIconContainer: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  moodIcon: {
    resizeMode: 'contain',
  },
  moodLabel: {
    textAlign: 'center',
  },
});

export default MoodSelectionModal;
