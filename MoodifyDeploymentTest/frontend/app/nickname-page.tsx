import { useState, useEffect } from "react";
import { useRouter } from "expo-router";
import { Text, Image, TouchableOpacity, TextInput, View, Alert } from "react-native";
import { useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import images from "@/constants/images";
import { createUser, getUserByNickname, saveUserToLocalStorage } from "@/app/services/userService";
import NetInfo from '@react-native-community/netinfo';
// import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabase('Moodify.db');

db.transaction(tx => {
  tx.executeSql(
    'CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT);'
  );
});


const STORAGE_KEYS = {
  HAS_COMPLETED_ONBOARDING: 'has_completed_onboarding',
};

export default function NicknamePage() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [nickname, setNickname] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const checkOnboardingStatus = async () => {
      const hasCompletedOnboarding = await AsyncStorage.getItem(STORAGE_KEYS.HAS_COMPLETED_ONBOARDING);
      if (hasCompletedOnboarding === 'true') {
        // Skip onboarding and navigate directly to home
        router.push("/rootFolder/tabs/home-page");
      }
    };
    checkOnboardingStatus();
  }, []);

  const handleContinue = async () => {
    if (!nickname.trim()) return;
    
    setIsLoading(true);
    
    try {
      const netState = await NetInfo.fetch();
      if (netState.isConnected) {
        // Online: use Supabase as before
        const existingUser = await getUserByNickname(nickname.trim());
        
        if (existingUser) {
          console.log("✅ User already exists with nickname:", nickname.trim());
          await saveUserToLocalStorage(existingUser);
          await AsyncStorage.setItem('user_nickname', nickname.trim());
          await AsyncStorage.setItem(STORAGE_KEYS.HAS_COMPLETED_ONBOARDING, 'true');  // Mark onboarding complete
          router.push({
            pathname: "/rootFolder/tabs/home-page",
            params: { nickname: nickname.trim(), showWelcome: "true" },
          });
        } else {
          const newUser = await createUser(nickname.trim());
          
          if (newUser) {
            console.log("✅ Created new user with nickname:", nickname.trim());
            await saveUserToLocalStorage(newUser);
            await AsyncStorage.setItem('user_nickname', nickname.trim());
            await AsyncStorage.setItem(STORAGE_KEYS.HAS_COMPLETED_ONBOARDING, 'true');  // Mark onboarding complete
            router.push({
              pathname: "/rootFolder/tabs/home-page",
              params: { nickname: nickname.trim(), showWelcome: "true" },
            });
          } else {
            Alert.alert(
              "Error",
              "Unable to create user. Please try again.",
              [{ text: "OK" }]
            );
          }
        }
      } else {
        // Offline: check AsyncStorage for user or create one
        const usersKey = 'offline_users';
        let users: Record<string, any> = {};
        try {
          const usersStr = await AsyncStorage.getItem(usersKey);
          if (usersStr) users = JSON.parse(usersStr);
        } catch {}
        let user: any = users[nickname.trim()];
        if (!user) {
          const min = 1000000;
          const max = 2147483647;
          const randomId = Math.floor(Math.random() * (max - min + 1)) + min;
          user = { user_id: randomId, nickname: nickname.trim() };
          users[nickname.trim()] = user;
          await AsyncStorage.setItem(usersKey, JSON.stringify(users));
        }
        await saveUserToLocalStorage(user);
        await AsyncStorage.setItem('user_nickname', nickname.trim());
        await AsyncStorage.setItem(STORAGE_KEYS.HAS_COMPLETED_ONBOARDING, 'true');  // Mark onboarding complete
        router.push({ pathname: "/rootFolder/tabs/home-page", params: { nickname: nickname.trim(), showWelcome: "true" }, });
      }
    } catch (error) {
      console.error("❌ Error:", error);
      Alert.alert(
        "Error",
        "Something went wrong. Please try again.",
        [{ text: "OK" }]
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 justify-center items-center bg-bg-medium">
      <Image
        source={images.moodiwave}
        style={{
          width: width * 2,
          marginBottom: height * -0.32,
          height: height * .65,
          marginLeft: width * 0.3,
          resizeMode: "contain",
        }}
      />

      <Text
        style={{
          fontSize: width * 0.15,
          top: height * 0.13,
          right: width * 0.1,
        }}
        className="text-txt-orange font-LeagueSpartan-Bold absolute tracking-[.-4]"
      >
        Hi there!
      </Text>

      <View
        style={{
          top: height * 0.25,
          width: width * 0.8,
        }}
        className="absolute"
      >
        <Text
          style={{ fontSize: width * 0.06, marginBottom: height * 0.02 }}
          className="text-txt-darkblue font-LeagueSpartan-Bold"
        >
          What should I call you?
        </Text>

        <View className="bg-bg-light rounded-3xl overflow-hidden">
          <TextInput
            className="px-6 py-4 font-LeagueSpartan-Bold text-txt-orange"
            style={{ fontSize: width * 0.05 }}
            placeholder="Enter your nickname"
            placeholderTextColor="#999"
            value={nickname}
            onChangeText={setNickname}
            maxLength={20}
            autoFocus={true}
          />
        </View>

        <Text
          style={{ fontSize: width * 0.04, marginTop: height * 0.02 }}
          className="text-txt-darkblue font-LeagueSpartan"
        >
          This is how Moodi will address you
        </Text>
      </View>

      <TouchableOpacity
        onPress={handleContinue}
        disabled={!nickname.trim() || isLoading}
        style={{
          position: "absolute",
          bottom: height * 0.08,
          paddingVertical: height * 0.02,
          paddingHorizontal: width * 0.08,
          borderRadius: 45,
          opacity: nickname.trim() && !isLoading ? 1 : 0.5,
        }}
        className="bg-bg-orange flex-row justify-center items-center"
      >
        <Text
          style={{ fontSize: width * 0.05 }}
          className="text-txt-light font-LeagueSpartan-Bold text-center"
        >
          {isLoading ? "Processing..." : "Continue"}
        </Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}