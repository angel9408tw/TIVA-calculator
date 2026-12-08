import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { CALC_DRUGS, TRIPLE_WARNING, comboById } from '../../data/drugs';
import { updateCase, useStore } from '../../state/store';
import { NoCase } from '../../ui/NoCase';
import { Btn, H, M, Notice, Screen, Steps, useTheme } from '../../ui/kit';

export default function DrugStep() {
  const c = useTheme();
  const cur = useStore(s => s.current);
  const defaults = useStore(s => s.settings.defaultConc);
  if (!cur) return <NoCase />;
  const combo = cur.comboId ? comboById(cur.comboId) : null;

  const pick = (id: string) => updateCase(x => {
    const cb = comboById(id)!;
    const drugs = Object.fromEntries(cb.drugs.map(d => [d, x.drugs[d] ? { ...x.drugs[d]!, confirmed: false } : { conc: defaults[d], unit: CALC_DRUGS[d].rateUnits[0], dose: null, confirmed: false }]));
    return { ...x, comboId: id, drugs };
  });

  const Group = ({ title, ids }: { title: string; ids: string[] }) => (
    <View style={{ gap: 8 }}>
      <H size={17}>{title}</H>
      {ids.map(id => {
        const cb = comboById(id)!;
        const on = cur.comboId === id;
        return (
          <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => pick(id)}
            style={{ padding: 14, borderRadius: 14, borderWidth: on ? 2.5 : 1, borderColor: on ? c.accent : c.line, backgroundColor: c.card, gap: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {cb.drugs.map((d, i) => (
                <React.Fragment key={d}>
                  {i ? <Text style={{ color: c.mute }}>＋</Text> : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <View style={{ width: 8, height: 18, borderRadius: 2, backgroundColor: CALC_DRUGS[d].color }} />
                    <Text style={{ color: c.ink, fontSize: 16, fontWeight: '800' }}>{CALC_DRUGS[d].name}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
            <Text style={{ color: c.mute, fontSize: 13 }}>優勢：{cb.pros}</Text>
            <Text style={{ color: c.mute, fontSize: 13 }}>注意：{cb.cautions}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Screen>
      <Steps step={3} total={6} label="Drug Selection" />
      <M>Hypnotics：Propofol、Byfavo　Analgesics：Alfentanil、Remifentanil</M>
      <Group title="單一催眠藥" ids={['P', 'B']} />
      <Group title="雙藥組合" ids={['PA', 'PR', 'BA', 'BR']} />
      <Group title="三藥組合" ids={['PBA', 'PBR']} />
      <Notice>Propofol 與 Byfavo 都沒有足夠的臨床止痛作用。</Notice>
      {combo?.triple ? <Notice tone="warn">{TRIPLE_WARNING}</Notice> : null}
      <Btn big kind="primary" label="下一步：Drug Recommendation" disabled={!combo} onPress={() => router.push('/case/recommend')} />
    </Screen>
  );
}
