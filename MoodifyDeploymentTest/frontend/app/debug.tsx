import React, { FC } from 'react';
import { SafeAreaView } from 'react-native';
import DebugServices from '../debug-services'

const DebugPage: FC = () => {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <DebugServices />
    </SafeAreaView>
  );
};

export default DebugPage; 