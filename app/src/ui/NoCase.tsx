import React from 'react';
import { beginNewCase } from '../state/actions';
import { Btn, Card, H, M, Screen } from './kit';

export function NoCase() {
  return (
    <Screen>
      <Card>
        <H>目前沒有案件</H>
        <M>從 New Case 開始建立麻醉案件，或使用不需建立案件的 Quick Calculator。</M>
        <Btn kind="primary" label="New Case" onPress={() => beginNewCase()} />
      </Card>
    </Screen>
  );
}
