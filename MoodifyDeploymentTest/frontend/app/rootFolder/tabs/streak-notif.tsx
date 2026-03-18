// Updated XpStreakPopup component with enhanced debugging and single instance control
import React, { useEffect, useState } from "react";
import { View, Text, Modal, TouchableOpacity, Image, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import images from "@/constants/images";
import ConfettiCannon from 'react-native-confetti-cannon';
import { getUserFromLocalStorage, STORAGE_KEYS } from "@/app/services/userService";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from "@/app/rootFolder/properties/themecontext";

interface XpStreakPopupModalProps {
  visible: boolean;
  onClose: () => void;
  totalXp: number;
  streak: number;
  xpAmount?: number;
  xpSource?: 'mood_entry' | 'chatbot_rating' | null;
  isPastDay?: boolean;
  theme?: any; // Optional theme prop
}

// Track if popup is currently showing at the module level
let isPopupActive = false;

const XpStreakPopup = ({ 
  visible, 
  onClose, 
  totalXp, 
  streak, 
  xpAmount, 
  xpSource, 
  isPastDay = false,
  theme: propTheme
}: XpStreakPopupModalProps) => {
  const { width } = useWindowDimensions();
  const [confettiActive, setConfettiActive] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const modalWidth = width * 0.9;
  
  // Use the theme context
  const themeContext = useTheme();
  const theme = propTheme || themeContext.theme;
  
  // Update popup active state
  useEffect(() => {
    if (visible) {
      setConfettiActive(true);
      console.log("XP Popup showing:", { xpSource, xpAmount, totalXp, streak });
      isPopupActive = true;
    } else {
      isPopupActive = false;
    }
    
    return () => {
      if (visible) isPopupActive = false;
    };
  }, [visible, xpSource, xpAmount, totalXp, streak]);

  // Skip rendering if for past day
  if (isPastDay) return null;
  
  let displayXpAmount = 5;
  if (typeof xpAmount === 'number') displayXpAmount = xpAmount;

  const getMessage = () => {
    if (xpSource === 'mood_entry') {
      return "Good job on logging your mood today!";
    } else if (xpSource === 'chatbot_rating') {
      return "Thanks for chatting with Moodi!";
    } else {
      return "Good job on logging your mood today!";
    }
  };

  const handleClaimXP = async () => {
    setIsUpdating(true);
    try {
      const user = await getUserFromLocalStorage();
      const nickname = await AsyncStorage.getItem(STORAGE_KEYS.NICKNAME);

      if (!user || !nickname) {
        console.error("No user or nickname found when trying to update XP");
        setIsUpdating(false);
        onClose();
        return;
      }

      console.log("XP modal confirmed - XP was already awarded");
      
      // Clear the session XP flag when closing from claim button
      await AsyncStorage.removeItem('session_xp_awarded');
      
    } catch (error) {
      console.error("Error in XP modal process:", error);
    } finally {
      setIsUpdating(false);
      onClose();
    }
  };
  
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={{
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          width: '100%',
        }}>
          <View style={{
            backgroundColor: theme.background,
            borderRadius: 24,
            padding: 24,
            alignItems: 'center',
            borderWidth: 1,
            borderColor: theme.calendarBg,
            width: modalWidth
          }}> 
            {confettiActive && (
              <ConfettiCannon 
                count={300} 
                origin={{ x: width/2, y: -10 }} 
                fadeOut={true} 
                autoStart={true}
                onAnimationEnd={() => setConfettiActive(false)}
                colors={[theme.buttonBg, theme.accent1, theme.accent2, theme.accent3, theme.accent4]}
              />
            )}

            <Image
              source={images.moodiwave}
              style={{
                width: 250,
                height: 180
              }}
              resizeMode="contain"
            />

            <Text style={{
              fontFamily: 'LeagueSpartan-Bold',
              color: theme.buttonBg,
              marginBottom: 10,
              textAlign: 'center',
              fontSize: 35
            }}>I'm here for you</Text>
            
            <Text style={{
              fontFamily: 'LeagueSpartan-Regular',
              color: theme.text,
              marginBottom: 25,
              textAlign: 'center',
              fontSize: 20
            }}>{getMessage()}</Text>
            
            <View style={{
              flexDirection: 'row',
              backgroundColor: theme.buttonBg,
              borderRadius: 10,
              padding: 10,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 25,
            }}>
              <Text style={{
                fontFamily: 'LeagueSpartan-Bold',
                color: theme.background === "#111111" ? "#FFFFFF" : "#111111",
                textAlign: 'center',
                fontSize: 28
              }}>+{displayXpAmount} XP</Text>
            </View>

            {/* Total XP display - without streak UI */}
            <View style={{
              backgroundColor: theme.calendarBg,
              borderRadius: 20,
              padding: 15,
              alignItems: 'center',
              width: '80%',
              marginBottom: 24
            }}>
              <Text style={{
                color: theme.text,
                fontSize: 20,
                fontFamily: 'LeagueSpartan-Bold'
              }}>Total XP</Text>
              <View style={{
                flexDirection: 'row',
                backgroundColor: theme.accent1,
                padding: 10,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                marginTop: 8
              }}>
                <Ionicons name="flash" size={24} color={theme.background === "#111111" ? "#FFFFFF" : "#111111"} />
                <Text style={{
                  fontSize: 20,
                  fontFamily: 'LeagueSpartan-Regular',
                  color: theme.background === "#111111" ? "#FFFFFF" : "#111111",
                  marginLeft: 5,
                }}>{totalXp}</Text>
              </View>
            </View>

            <TouchableOpacity 
              style={{
                backgroundColor: theme.buttonBg,
                borderRadius: 30,
                paddingVertical: 15,
                paddingHorizontal: 30,
                alignItems: 'center',
                marginTop: 20,
                opacity: isUpdating ? 0.7 : 1,
              }}
              disabled={isUpdating}
              onPress={handleClaimXP}
            >
              <Text style={{
                fontFamily: 'LeagueSpartan-Bold',
                color: theme.background === "#111111" ? "#FFFFFF" : "#111111",
                fontSize: 25
              }}>{isUpdating ? "Claiming..." : "Claim XP"}</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

// Export a helper to check if popup is currently active
export const isXpPopupActive = () => isPopupActive;

export default XpStreakPopup;
