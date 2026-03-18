import React from "react";
import { View, Text, TouchableOpacity, Modal, Image, useWindowDimensions } from "react-native";
import images from "@/constants/images";
import { useTheme } from "@/app/rootFolder/properties/themecontext";

interface WelcomeModalProps {
  visible: boolean;
  onClose: () => void;
  nickname: string;
  theme?: any; // Optional theme prop
}

const WelcomeModal: React.FC<WelcomeModalProps> = ({
  visible,
  onClose,
  nickname,
  theme: propTheme,
}) => {
  const { width, height } = useWindowDimensions();
  
  // Use the theme context
  const themeContext = useTheme();
  const theme = propTheme || themeContext.theme;

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={{
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        <View style={{
          width: width * 0.85,
          backgroundColor: theme.background,
          borderRadius: 24,
          padding: 24,
          alignItems: 'center',
          borderWidth: 1,
          borderColor: theme.calendarBg,
        }}>
          <Image
            source={images.moodiwave}
            style={{
              width: width * 0.3,
              height: width * 0.3,
              resizeMode: "contain"
            }}
          />

          <Text style={{ 
            color: theme.buttonBg,
            fontFamily: "LeagueSpartan-Bold",
            fontSize: width * 0.1,
            textAlign: "center",
            marginBottom: 40
          }}>
            Hi {nickname}!
          </Text>

          <Text style={{ 
            color: theme.text,
            fontFamily: "LeagueSpartan-Regular",
            fontSize: width * 0.045,
            textAlign: "center",
            marginBottom: 20
          }}>
            Welcome to <Text style={{ color: theme.buttonBg, fontFamily: "LeagueSpartan-Bold" }}>Moodify</Text>! I'm excited to be your companion on this journey to
            better wellness and self-awareness.
          </Text>

          <TouchableOpacity
            onPress={onClose}
            style={{
              backgroundColor: theme.buttonBg,
              paddingVertical: height * 0.015,
              paddingHorizontal: width * 0.1,
              borderRadius: 45,
              justifyContent: "center",
              alignItems: "center",
              marginTop: 20
            }}
          >
            <Text style={{
              color: theme.background === "#111111" ? "#FFFFFF" : "#111111",
              fontFamily: "LeagueSpartan-Bold",
              fontSize: width * 0.045
            }}>
              Let's Go!
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default WelcomeModal;