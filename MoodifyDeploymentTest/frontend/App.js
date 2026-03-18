import React from 'react';
import { Text, View } from 'react-native';

export default function App() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
      <Text style={{ fontSize: 18 }}>Moodify Test App</Text>
      <Text style={{ marginTop: 10 }}>If you can see this, the app is working!</Text>
    </View>
  );
} 