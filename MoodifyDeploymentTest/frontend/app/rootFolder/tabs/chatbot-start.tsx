import React, { useEffect } from "react";
import { View, Text, Image, TouchableOpacity, SafeAreaView } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useWindowDimensions } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import images from "@/constants/images";
import { useTheme } from "@/app/rootFolder/properties/themecontext";

type ChatbotStackParamList = {
  ChatbotPage: undefined;
};

// Storage key for tab bar visibility
const TAB_BAR_VISIBILITY_KEY = "tab_bar_visible";

export default function StartConversationModal() {
  const { width, height } = useWindowDimensions();
  const navigation = useNavigation<NativeStackNavigationProp<ChatbotStackParamList>>();
  const { theme } = useTheme();

  const handleStartChat = async () => {
    // Hide the tab bar by setting AsyncStorage value
    await AsyncStorage.setItem(TAB_BAR_VISIBILITY_KEY, 'hidden');
    
    // Navigate to the chat page
    navigation.navigate("ChatbotPage");
  };

  return (
    <SafeAreaView className="flex-1 justify-center items-center" style={{ backgroundColor: theme.background }}>
      <Image
        source={images.moodiwave}
        style={{
          width: width * 2,
          marginBottom: height * -0.2,
          height: width * 1.7,
          marginLeft: height * 0.22,
          marginTop: height * 0.1,
          resizeMode: "contain",
        }}
      />
      
      <View className="absolute w-90 p-6 rounded-lg" style={{ backgroundColor: theme.calendarBg }}>
        <Text className="text-3xl mb-4 text-left font-LeagueSpartan-Bold" style={{ color: theme.buttonBg }}>
          Start a Conversation
        </Text>
        <Text className="text-xl mb-6 text-center font-LeagueSpartan" style={{ color: theme.text }}>
          Would you like to talk to Moodi?
        </Text>
        <TouchableOpacity onPress={handleStartChat}>
          <Text className="text-lg text-right font-LeagueSpartan-Bold" style={{ color: theme.buttonBg }}>
            START
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
