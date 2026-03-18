// @ts-ignore: React import issue
import React, { useEffect, useState, useMemo } from "react";
import { 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  useWindowDimensions, 
  Modal, 
  Animated,
  StyleSheet,
  Linking,
  Platform,
  StatusBar
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  nickname: string;
  theme?: any;
}

export default function SettingsModal({ 
  visible, 
  onClose, 
  nickname,
  theme 
}: SettingsModalProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  
  // State for privacy policy modal
  const [privacyPolicyModalVisible, setPrivacyPolicyModalVisible] = useState(false);
  
  // Animation value for fade-in effect
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  
  // Animation effect when modal opens
  useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [visible, fadeAnim]);
  
  // Apply theme colors or use defaults
  const backgroundColor = theme?.background || "#000000";
  const textColor = theme?.text || "#EEEED0";
  const accentColor = theme?.buttonBg || "#FF6B35";
  const cardColor = theme?.calendarBg || "#202020";
  const dimmedTextColor = theme?.dimmedText || "#777777";
  const borderColor = "rgba(100, 100, 100, 0.2)";
  
  // Handle opening the privacy policy modal
  const openPrivacyPolicy = () => {
    setPrivacyPolicyModalVisible(true);
  };
  
  // Handle link to about page
  const openAboutPage = () => {
    Linking.openURL("https://airacolleen.wixsite.com/moodifyapp");
  };
  
  // Handle contact us
  const openContactUs = () => {
    Linking.openURL("mailto:moodify2025@gmail.com");
  };

  // Responsive sizing calculations
  const responsiveSizes = useMemo(() => {
    // Identify device size category
    const isSmallDevice = width < 350;
    const isLargeDevice = width > 500;
    const isLandscape = width > height;
    
    return {
      headerIconSize: isSmallDevice ? 24 : 28,
      headerFontSize: isSmallDevice ? 18 : isLargeDevice ? 24 : 20,
      welcomeTitleSize: isSmallDevice ? 20 : isLargeDevice ? 28 : 24,
      welcomeSubtitleSize: isSmallDevice ? 14 : isLargeDevice ? 18 : 16,
      sectionTitleSize: isSmallDevice ? 12 : isLargeDevice ? 15 : 13,
      settingIconSize: isSmallDevice ? 20 : isLargeDevice ? 24 : 22,
      settingTextSize: isSmallDevice ? 14 : isLargeDevice ? 18 : 16,
      chevronSize: isSmallDevice ? 18 : 20,
      versionTextSize: isSmallDevice ? 12 : 13,
      horizontalPadding: isSmallDevice ? 16 : isLargeDevice ? 24 : 20,
      cardPadding: isSmallDevice ? 12 : isLargeDevice ? 18 : 16,
      modalWidth: isLandscape ? "70%" : "90%",
      privacyTitleSize: isSmallDevice ? 20 : 22,
      privacySubtitleSize: isSmallDevice ? 16 : 18,
      privacyTextSize: isSmallDevice ? 14 : 16,
      privacyLineHeight: isSmallDevice ? 20 : 22,
    };
  }, [width, height]);

  // Get status bar height specifically for modal positioning
  const statusBarHeight = Platform.OS === 'ios' ? insets.top : StatusBar.currentHeight || 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true} // Changed to true for transparent background
      statusBarTranslucent={true} // Allow translucent status bar
      onRequestClose={onClose}
    >
      {/* Overlay that covers the entire screen */}
      <View style={[styles.fullScreenOverlay, { backgroundColor }]}>
        {/* Content container that starts below status bar */}
        <View style={[
          styles.modalContentContainer,
          { marginTop: statusBarHeight } // Position below status bar
        ]}>
          <Animated.View style={{ opacity: fadeAnim, flex: 1 }}>
            {/* Header */}
            <View style={[
              styles.header,
              { paddingHorizontal: responsiveSizes.horizontalPadding }
            ]}>
              <TouchableOpacity
                onPress={onClose}
                style={styles.backButton}
                activeOpacity={0.7}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
              >
                <Ionicons name="arrow-back-outline" size={responsiveSizes.headerIconSize} color={textColor} />
              </TouchableOpacity>
              <Text style={[
                styles.headerTitle, 
                { color: accentColor, fontSize: responsiveSizes.headerFontSize, fontFamily: "LeagueSpartan-Bold" }
              ]}>
                Settings
              </Text>
              <View style={styles.headerRight} />
            </View>

            {/* Welcome message */}
            <View style={[
              styles.welcomeSection, 
              { borderBottomColor: borderColor, paddingHorizontal: responsiveSizes.horizontalPadding }
            ]}>
              <Text 
                style={[
                  styles.welcomeTitle,
                  { 
                    color: textColor, 
                    fontSize: responsiveSizes.welcomeTitleSize,
                    fontFamily: "LeagueSpartan-Bold" 
                  }
                ]}
              >
                Hello, {nickname}
              </Text>
              <Text 
                style={[
                  styles.welcomeSubtitle, 
                  { 
                    color: dimmedTextColor, 
                    fontSize: responsiveSizes.welcomeSubtitleSize,
                    fontFamily: "LeagueSpartan-Regular" 
                  }
                ]}
              >
                Customize your Moodify experience
              </Text>
            </View>

            <ScrollView 
              contentContainerStyle={[
                styles.scrollContent,
                { paddingHorizontal: responsiveSizes.horizontalPadding }
              ]}
              showsVerticalScrollIndicator={false}
            >
              {/* Section Title */}
              <Text style={[
                styles.sectionTitle, 
                { 
                  color: dimmedTextColor, 
                  marginTop: 24, 
                  fontSize: responsiveSizes.sectionTitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                SUPPORT
              </Text>
              
              {/* Contact Us */}
              <TouchableOpacity 
                style={[styles.settingCard, { backgroundColor: cardColor }]}
                activeOpacity={0.7}
                onPress={openContactUs}
              >
                <View style={[styles.settingRow, { padding: responsiveSizes.cardPadding }]}>
                  <Ionicons 
                    name="mail-outline" 
                    size={responsiveSizes.settingIconSize} 
                    color={accentColor} 
                  />
                  <Text style={[
                    styles.settingText, 
                    { 
                      color: textColor, 
                      fontSize: responsiveSizes.settingTextSize, 
                      fontFamily: "LeagueSpartan-Regular" 
                    }
                  ]}>
                    Contact Us
                  </Text>
                  <Ionicons 
                    name="chevron-forward" 
                    size={responsiveSizes.chevronSize} 
                    color={dimmedTextColor} 
                  />
                </View>
              </TouchableOpacity>
              
              {/* Section Title */}
              <Text style={[
                styles.sectionTitle, 
                { 
                  color: dimmedTextColor, 
                  marginTop: 24,
                  fontSize: responsiveSizes.sectionTitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                ABOUT
              </Text>
              
              {/* Privacy Policy */}
              <TouchableOpacity 
                style={[styles.settingCard, { backgroundColor: cardColor }]}
                activeOpacity={0.7}
                onPress={openPrivacyPolicy}
              >
                <View style={[styles.settingRow, { padding: responsiveSizes.cardPadding }]}>
                  <Ionicons 
                    name="shield-checkmark-outline" 
                    size={responsiveSizes.settingIconSize} 
                    color={accentColor} 
                  />
                  <Text style={[
                    styles.settingText, 
                    { 
                      color: textColor,
                      fontSize: responsiveSizes.settingTextSize,
                      fontFamily: "LeagueSpartan-Regular" 
                    }
                  ]}>
                    Privacy Policy
                  </Text>
                  <Ionicons 
                    name="chevron-forward" 
                    size={responsiveSizes.chevronSize} 
                    color={dimmedTextColor} 
                  />
                </View>
              </TouchableOpacity>
              
              {/* About Moodify */}
              <TouchableOpacity 
                style={[styles.settingCard, { backgroundColor: cardColor }]}
                activeOpacity={0.7}
                onPress={openAboutPage}
              >
                <View style={[styles.settingRow, { padding: responsiveSizes.cardPadding }]}>
                  <Ionicons 
                    name="information-circle-outline" 
                    size={responsiveSizes.settingIconSize} 
                    color={accentColor} 
                  />
                  <Text style={[
                    styles.settingText, 
                    { 
                      color: textColor,
                      fontSize: responsiveSizes.settingTextSize,
                      fontFamily: "LeagueSpartan-Regular" 
                    }
                  ]}>
                    About Moodify
                  </Text>
                  <Ionicons 
                    name="chevron-forward" 
                    size={responsiveSizes.chevronSize} 
                    color={dimmedTextColor} 
                  />
                </View>
              </TouchableOpacity>
              
              {/* Version */}
              <View style={[styles.versionContainer, { marginBottom: insets.bottom + 20 }]}>
                <Text style={[
                  styles.versionText, 
                  { 
                    color: dimmedTextColor,
                    fontSize: responsiveSizes.versionTextSize,
                    fontFamily: "LeagueSpartan-Regular" 
                  }
                ]}>
                  Version 1.0.0
                </Text>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </View>

      {/* Privacy Policy Modal */}
      <Modal
        visible={privacyPolicyModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPrivacyPolicyModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[
            styles.privacyModalContent, 
            { 
              backgroundColor: cardColor, 
              maxHeight: height * 0.8,
              width: responsiveSizes.modalWidth
            }
          ]}>
            <View style={styles.privacyHeader}>
              <Text style={[
                styles.modalTitle, 
                { 
                  color: accentColor,
                  fontSize: responsiveSizes.headerFontSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                Privacy Policy
              </Text>
              <TouchableOpacity 
                onPress={() => setPrivacyPolicyModalVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={responsiveSizes.headerIconSize} color={textColor} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.privacyContent}>
              <Text style={[
                styles.privacyTitle, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacyTitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                Moodify Privacy Policy
              </Text>
              
              <Text style={[
                styles.privacyText, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacyTextSize,
                  lineHeight: responsiveSizes.privacyLineHeight,
                  fontFamily: "LeagueSpartan-Regular" 
                }
              ]}>
                Welcome to Moodify! Before you start using our app, please read our Privacy Policy:
              </Text>
              
              <Text style={[
                styles.privacySubtitle, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacySubtitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                1. Information We Collect
              </Text>
              <Text style={[
                styles.privacyText, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacyTextSize,
                  lineHeight: responsiveSizes.privacyLineHeight,
                  fontFamily: "LeagueSpartan-Regular" 
                }
              ]}>
                Moodify collects and processes only your name to enhance your experience. We also store your mood and emotion entries to provide our mood tracking services.
              </Text>
              
              <Text style={[
                styles.privacySubtitle, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacySubtitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                2. How We Use Your Information
              </Text>
              <Text style={[
                styles.privacyText, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacyTextSize,
                  lineHeight: responsiveSizes.privacyLineHeight,
                  fontFamily: "LeagueSpartan-Regular" 
                }
              ]}>
                Your data is used solely to provide personalized experiences within the app. Journal entries and chatbot conversations remain private and accessible only to you.
              </Text>
              
              <Text style={[
                styles.privacySubtitle, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacySubtitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                3. Data Storage
              </Text>
              <Text style={[
                styles.privacyText, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacyTextSize,
                  lineHeight: responsiveSizes.privacyLineHeight,
                  fontFamily: "LeagueSpartan-Regular" 
                }
              ]}>
                Your personal information is stored locally on your device. We do not share your information with third parties without your explicit consent.
              </Text>
              
              <Text style={[
                styles.privacySubtitle, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacySubtitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                4. Your Rights
              </Text>
              <Text style={[
                styles.privacyText, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacyTextSize,
                  lineHeight: responsiveSizes.privacyLineHeight,
                  fontFamily: "LeagueSpartan-Regular" 
                }
              ]}>
                You have the right to access, correct, and delete your personal information. You can request data deletion at any time through the app settings.
              </Text>
              
              <Text style={[
                styles.privacySubtitle, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacySubtitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                5. Security
              </Text>
              <Text style={[
                styles.privacyText, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacyTextSize,
                  lineHeight: responsiveSizes.privacyLineHeight,
                  fontFamily: "LeagueSpartan-Regular" 
                }
              ]}>
                We implement appropriate security measures to protect your personal information from unauthorized access, alteration, disclosure, or destruction.
              </Text>
              
              <Text style={[
                styles.privacySubtitle, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacySubtitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                6. Changes to This Policy
              </Text>
              <Text style={[
                styles.privacyText, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacyTextSize,
                  lineHeight: responsiveSizes.privacyLineHeight,
                  fontFamily: "LeagueSpartan-Regular" 
                }
              ]}>
                We may update our Privacy Policy from time to time. Any changes will be effective immediately upon posting the updated Privacy Policy in the app.
              </Text>
              
              <Text style={[
                styles.privacySubtitle, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacySubtitleSize,
                  fontFamily: "LeagueSpartan-Bold" 
                }
              ]}>
                7. Contact Us
              </Text>
              <Text style={[
                styles.privacyText, 
                { 
                  color: textColor,
                  fontSize: responsiveSizes.privacyTextSize,
                  lineHeight: responsiveSizes.privacyLineHeight,
                  fontFamily: "LeagueSpartan-Regular", 
                  marginBottom: 40 
                }
              ]}>
                If you have any questions about our Privacy Policy, please contact us at moodify2025@gmail.com.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullScreenOverlay: {
    flex: 1,
  },
  modalContentContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingTop: 12,
    paddingBottom: 12,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontWeight: "600",
  },
  headerRight: {
    width: 36,
  },
  welcomeSection: {
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  welcomeTitle: {
    fontWeight: "700",
  },
  welcomeSubtitle: {
    marginTop: 4,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 24,
  },
  sectionTitle: {
    fontWeight: "600",
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  settingCard: {
    borderRadius: 12,
    marginBottom: 12,
    overflow: "hidden",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  settingText: {
    fontWeight: "500",
    flex: 1,
    marginLeft: 12,
  },
  versionContainer: {
    alignItems: "center",
    marginTop: 40,
  },
  versionText: {
    fontSize: 13,
  },
  
  // Modal Styles
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: Platform.OS === 'web' ? 20 : 0,
  },
  modalContent: {
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
  },
  modalTitle: {
    fontWeight: "600",
    marginBottom: 20,
  },
  modalButtonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  modalButton: {
    flex: 1,
    height: 45,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    marginHorizontal: 5,
  },
  buttonText: {
    fontWeight: "500",
  },
  
  // Privacy Policy Modal
  privacyModalContent: {
    borderRadius: 16,
    padding: 20,
  },
  privacyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    marginBottom: 15,
  },
  privacyContent: {
    maxHeight: "90%",
  },
  privacyTitle: {
    fontWeight: "700",
    marginBottom: 20,
  },
  privacySubtitle: {
    fontWeight: "600",
    marginTop: 15,
    marginBottom: 5,
  },
  privacyText: {
    marginBottom: 10,
  }
});