import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, TextInput, Animated, Dimensions, Easing, Keyboard, TouchableWithoutFeedback } from 'react-native';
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

  // Create animated values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const modalScale = useRef(new Animated.Value(0.9)).current;
  const thankYouOpacity = useRef(new Animated.Value(0)).current;
  const thankYouScale = useRef(new Animated.Value(0.8)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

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
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 300, // Overlay fades in slightly faster
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.timing(modalScale, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
          easing: Easing.out(Easing.back(1.5)),
        })
      ]).start();
    }
  }, [visible, fadeAnim, modalScale, overlayOpacity]);

  const handleSubmit = async () => {
    if (rating === 0) {
      setError('Please select a rating before submitting.');

      // Shake animation for error
      Animated.sequence([
        Animated.timing(modalScale, {
          toValue: 1.02,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(modalScale, {
          toValue: 0.98,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(modalScale, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();

      return;
    }

    // Animate out the rating form
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(modalScale, {
        toValue: 0.9,
        duration: 250,
        useNativeDriver: true,
      })
      // Keep overlay visible during transition between forms
    ]).start(() => {
      // Switch to thank you view and animate it in
      setShowThankYou(true);

      Animated.parallel([
        Animated.timing(thankYouOpacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.timing(thankYouScale, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
          easing: Easing.out(Easing.back(1.2)),
        })
      ]).start();

      // Wait for animation and then submit
      setTimeout(async () => {
        // Animate out both the thank you and the overlay together
        Animated.parallel([
          // Fade out overlay
          Animated.timing(overlayOpacity, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
          // Fade out thank you
          Animated.timing(thankYouOpacity, {
            toValue: 0,
            duration: 250,
            useNativeDriver: true,
          }),
          // Scale down thank you
          Animated.timing(thankYouScale, {
            toValue: 0.9,
            duration: 250,
            useNativeDriver: true,
          })
        ]).start(async () => {


          // Call the original onSubmit function
          onSubmit(rating, feedback);
        });
      }, 1200);
    });
  };

  const getRatingLabel = () => {
    switch (rating) {
      case 1: return "Poor";
      case 2: return "Fair";
      case 3: return "Good";
      case 4: return "Very Good";
      case 5: return "Excellent";
      default: return "";
    }
  };

  // Star selection animation
  const animateStarSelection = (selectedRating: number) => {
    setRating(selectedRating);
    setError('');

    // Subtle bounce animation
    Animated.sequence([
      Animated.timing(modalScale, {
        toValue: 1.02,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(modalScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
        easing: Easing.bounce,
      }),
    ]).start();
  };

  // Common overlay - used in both views
  const renderOverlay = () => (
    <Animated.View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        opacity: overlayOpacity,
      }}
    />
  );

  if (showThankYou) {
    return (
      <View style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center'
      }}>
        {renderOverlay()}
        <Animated.View style={{
          backgroundColor: theme.calendarBg,
          borderRadius: 20,
          padding: 30,
          alignItems: 'center',
          width: width * 0.8,
          opacity: thankYouOpacity,
          transform: [{ scale: thankYouScale }],
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.25,
          shadowRadius: 12,
          elevation: 8,
          zIndex: 10,
        }}>
          <Animated.View style={{
            transform: [{
              scale: thankYouScale.interpolate({
                inputRange: [0.8, 1],
                outputRange: [0.5, 1]
              })
            }]
          }}>
            <Ionicons name="checkmark-circle" size={70} color={theme.buttonBg} />
          </Animated.View>

          <Text style={{
            fontSize: 24,
            fontFamily: 'LeagueSpartan-Bold',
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
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          {renderOverlay()}
          <Animated.View style={{
            backgroundColor: theme.calendarBg,
            width: width * 0.85,
            padding: 24,
            borderRadius: 20,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.25,
            shadowRadius: 12,
            elevation: 8,
            opacity: fadeAnim,
            transform: [
              { scale: modalScale },
              {
                translateY: fadeAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 0]
                })
              }
            ]
          }}>
            <Text style={{
              fontSize: 28,
              fontFamily: 'LeagueSpartan-Bold',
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
              fontFamily: 'LeagueSpartan-Regular',
              textAlign: 'center',
            }}>
              How helpful was Moodi today?
            </Text>

            <View style={{
              flexDirection: 'row',
              justifyContent: 'center',
              marginBottom: 15,
              marginTop: 8
            }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => animateStarSelection(star)}
                  style={{
                    padding: 8,
                    marginHorizontal: 4
                  }}
                >
                  <Animated.View style={{
                    transform: [{ scale: rating === star ? modalScale : 1 }]
                  }}>
                    <Ionicons
                      name={rating >= star ? "star" : "star-outline"}
                      size={44}
                      color={rating >= star ? "#FFD700" : theme.dimmedText}
                    />
                  </Animated.View>
                </TouchableOpacity>
              ))}
            </View>

            {/* Rating label */}
            {rating > 0 && (
              <Animated.Text style={{
                fontSize: 18,
                color: theme.buttonBg,
                textAlign: 'center',
                fontFamily: 'LeagueSpartan-Bold',
                marginBottom: 20,
                opacity: fadeAnim
              }}>
                {getRatingLabel()}
              </Animated.Text>
            )}

            <Text style={{
              fontSize: 18,
              color: theme.text,
              marginBottom: 8,
              fontFamily: 'LeagueSpartan-Regular'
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
                fontSize: 16,
                fontFamily: 'LeagueSpartan-Regular',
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
              autoFocus={true}
            />

            {error ? (
              <Animated.Text style={{
                color: "#FF3535",
                textAlign: 'center',
                marginBottom: 16,
                fontSize: 16,
                opacity: fadeAnim
              }}>
                {error}
              </Animated.Text>
            ) : null}

            <TouchableOpacity
              style={{
                backgroundColor: theme.buttonBg,
                paddingVertical: 14,
                borderRadius: 15,
                width: 200,
                alignItems: 'center',
                alignSelf: 'center',
                marginTop: 8
              }}
              onPress={handleSubmit}
            >
              <Text style={{
                color: theme.background === "#000000" ? "#000000" : "#FFFFFF",
                fontFamily: "LeagueSpartan-Bold",
                fontSize: 20
              }}>
                Submit Feedback
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
    </TouchableWithoutFeedback>
  );
};

export default ChatbotRatingModal;