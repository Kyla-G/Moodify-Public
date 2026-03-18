import React, { FC } from 'react';
import { SafeAreaView } from 'react-native';
import DebugMoodService from '../debug-mood-service';

const DebugMoodPage: FC = () => {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <DebugMoodService />
    </SafeAreaView>
  );
};

export default DebugMoodPage; 