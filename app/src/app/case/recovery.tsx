import React from 'react';
import { View } from 'react-native';
import { updateCase, useStore } from '../../state/store';
import { CaseData, CheckState } from '../../state/types';
import { NoCase } from '../../ui/NoCase';
import { Btn, Card, Chips, H, M, Notice, Row, Screen, T, hhmm } from '../../ui/kit';

const ITEMS: [string, string, (c: CaseData) => boolean][] = [
  ['conscious', '意識恢復', () => true],
  ['spont', '自主呼吸恢復', () => true],
  ['rr', '呼吸頻率', () => true],
  ['vt', '潮氣容積', c => c.airway === 'ett' || c.airway === 'sga' || c.airway === 'mask'],
  ['spo2', 'SpO₂', () => true],
  ['etco2', 'EtCO₂ waveform', () => true],
  ['patent', '氣道通暢', () => true],
  ['reflex', '氣道保護反射', () => true],
  ['hemo', '血流動力穩定', () => true],
  ['tof', 'TOF ratio ≥ 0.9（有使用肌肉鬆弛劑時）', () => true],
  ['analgesia', '術後止痛已安排', () => true],
  ['pacu', 'PACU 呼吸監測', () => true],
];
const TIMES: [keyof CaseData['recovery'], string][] = [['endAt', '麻醉結束'], ['awakeAt', '清醒'], ['extubatedAt', '拔管'], ['leftOrAt', '離開 OR']];

export default function Recovery() {
  const cur = useStore(s => s.current);
  if (!cur) return <NoCase />;
  const set = (k: string, v: CheckState) => updateCase(x => ({ ...x, recovery: { ...x.recovery, checks: { ...x.recovery.checks, [k]: v } } }));
  return (
    <Screen>
      <Notice tone="warn">Checklist 完成或倒數結束，不代表病人符合拔管或離開恢復室的條件；由醫師依臨床評估判斷。</Notice>
      <Card>
        <H size={17}>甦醒評估</H>
        {ITEMS.filter(([, , show]) => show(cur)).map(([k, label]) => (
          <View key={k} style={{ gap: 6, paddingVertical: 4 }}>
            <T>{label}</T>
            <Chips options={[{ value: 'yes' as CheckState, label: '已確認' }, { value: 'no' as CheckState, label: '未達成' }, { value: 'na' as CheckState, label: 'N/A' }]}
              value={cur.recovery.checks[k] ?? null} onChange={v => set(k, v)} />
          </View>
        ))}
      </Card>
      <Card>
        <H size={17}>實際時間</H>
        {TIMES.map(([k, label]) => (
          <View key={k} style={{ gap: 6 }}>
            <Row label={label} value={hhmm(cur.recovery[k] as number | null)} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="記錄現在" onPress={() => updateCase(x => ({ ...x, recovery: { ...x.recovery, [k]: Date.now() } }))} style={{ flex: 1 }} />
              <Btn kind="ghost" label="清除" onPress={() => updateCase(x => ({ ...x, recovery: { ...x.recovery, [k]: null } }))} style={{ flex: 1 }} />
            </View>
          </View>
        ))}
        <M>需要修正時間時，先清除再於正確時間記錄，或在 Case Summary 備註說明。</M>
      </Card>
    </Screen>
  );
}
