import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { QuickCalc } from '../../ui/QuickCalc';
import { Btn, H, M, Screen } from '../../ui/kit';

export default function CalculatorTab() {
  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Dilution" sub="藥物配製" onPress={() => router.push('/dilution')} style={{ flex: 1 }} />
        <Btn label="Bolus" sub="單次劑量" onPress={() => router.push('/bolus')} style={{ flex: 1 }} />
      </View>
      <H>Quick Calculator</H>
      <M>不需建立案件。Dose → mL/hr 或 mL/hr → Dose。</M>
      <QuickCalc />
    </Screen>
  );
}
