import { createClient } from '@supabase/supabase-js';
// import AsyncStorage from '@react-native-async-storage/async-storage';
import SQLite * from 'expo-react';
// Your Supabase project configuration
const supabaseUrl = 'https://glqvdlgirzhomvnqqtae.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdscXZkbGdpcnpob212bnFxdGFlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDUxNjA1ODcsImV4cCI6MjA2MDczNjU4N30.g8bD-jnEVBpFh7Li1GY5UTQIkeTFFiZ7fmkq6YREiyY';

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export default supabase;

export async function logoutUser() {
  const userId = await AsyncStorage.getItem('user_id');
  if (userId) {
    await AsyncStorage.removeItem(`user_xp_${userId}`);
    await AsyncStorage.removeItem(`user_streak_${userId}`);
  }
  await AsyncStorage.removeItem('user_id');
  await AsyncStorage.removeItem('nickname');
  // ...remove any other user-specific keys if needed
}
