import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { CALC_DRUGS, comboById } from '../../data/drugs';
import { updateCase, useStore } from '../../state/store';
import { AIRWAY_LABEL, Airway, DEPTH_LABEL, Depth, ModeKey, VENT_LABEL, Ventilation } from '../../state/types';
import { NoCase } from '../../ui/NoCase';
import { Btn, Card, Chips, H, M, Notice, Screen, Steps, useTheme } from '../../ui/kit';

export default function ModeStep() {
  const c = useTheme();
  const cur = useStore(s => s.current);
  const modes = useStore(s => s.settings.modes);
  const favorites = useStore(s => s.favorites);
  if (!cur) return <NoCase />;
  const ready = cur.mode && cur.airway && cur.ventilation && cur.depth;

  return (
    <Screen>
      <Steps step={1} total={6} label="TIVA · 麻醉方式" />
      {(['IVG', 'GM', 'GE'] as ModeKey[]).map(k => {
        const on = cur.mode === k;
        return (
          <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => updateCase(x => ({ ...x, mode: k }))}
            style={{ padding: 18, borderRadius: 16, borderWidth: on ? 2.5 : 1, borderColor: on ? c.accent : c.line, backgroundColor: c.card, minHeight: 88 }}>
            <Text style={{ color: c.ink, fontSize: 30, fontWeight: '800' }}>{modes[k].name}</Text>
            <Text style={{ color: c.mute, fontSize: 15 }}>{modes[k].desc}</Text>
          </Pressable>
        );
      })}
      <Notice>麻醉方式名稱不會自動決定氣道、通氣或麻醉深度，請分別選擇。</Notice>
      <Card>
        <H size={17}>Airway</H>
        <Chips options={(Object.keys(AIRWAY_LABEL) as Airway[]).map(v => ({ value: v, label: AIRWAY_LABEL[v] }))} value={cur.airway} onChange={v => updateCase(x => ({ ...x, airway: v }))} />
        <H size={17}>Ventilation</H>
        <Chips options={(Object.keys(VENT_LABEL) as Ventilation[]).map(v => ({ value: v, label: VENT_LABEL[v] }))} value={cur.ventilation} onChange={v => updateCase(x => ({ ...x, ventilation: v }))} />
        <H size={17}>Anesthesia depth</H>
        <Chips options={(Object.keys(DEPTH_LABEL) as Depth[]).map(v => ({ value: v, label: DEPTH_LABEL[v] }))} value={cur.depth} onChange={v => updateCase(x => ({ ...x, depth: v }))} />
        <M>參考劑量依「麻醉深度」篩選：Moderate／Deep sedation 使用鎮靜資料，General anesthesia 使用全麻資料。</M>
      </Card>
      {cur.ventilation === 'spontaneous' ? <Notice tone="warn">保留自主呼吸：須持續 capnography、SpO₂ 監測，並能立即救援氣道及正壓通氣。</Notice> : null}
      {favorites.length ? (
        <Card>
          <H size={17}>載入收藏方案</H>
          <M>載入後只帶入方式、組合、濃度與每公斤劑量；mL/hr 會依本病人體重重新計算，並需逐一確認。</M>
          <View style={{ gap: 8 }}>
            {favorites.map(f => (
              <Btn key={f.id} label={f.name} sub={`${f.mode ?? ''} ${comboById(f.comboId)?.drugs.map(d => CALC_DRUGS[d].name).join(' + ') ?? ''}`} onPress={() => updateCase(x => ({
                ...x, mode: f.mode ?? x.mode, depth: f.depth ?? x.depth, comboId: f.comboId, fromFavorite: f.id,
                drugs: Object.fromEntries(Object.entries(f.drugs).map(([k, v]) => [k, { conc: v!.conc, unit: v!.unit, dose: v!.dose, confirmed: false }])),
              }))} />
            ))}
          </View>
          {cur.fromFavorite ? <Notice tone="warn">已載入收藏方案，請在後續步驟逐一確認濃度、劑量與適用性。</Notice> : null}
        </Card>
      ) : null}
      <Btn big kind="primary" label="下一步：Patient Profile" disabled={!ready} onPress={() => router.push('/case/profile')} />
    </Screen>
  );
}
