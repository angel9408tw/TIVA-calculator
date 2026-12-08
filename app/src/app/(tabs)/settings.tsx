import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { CALC_DRUGS, DRUG_ORDER } from '../../data/drugs';
import { parseNumber } from '../../engine/units';
import { updateSettings, useStore } from '../../state/store';
import { DEFAULT_SETTINGS, ModeKey } from '../../state/types';
import { Btn, Card, Chips, Field, H, M, Notice, Screen, T } from '../../ui/kit';

const list = (s: string) => s.split(/[,，\s]+/).map(Number).filter(n => Number.isFinite(n) && n > 0);

export default function SettingsTab() {
  const s = useStore(x => x.settings);
  const [txt, setTxt] = useState({ weights: s.quickWeights.join(', '), ml: s.remindMl.join(', '), min: s.remindMin.join(', ') });
  const pos = (t: string, fn: (n: number) => void) => { const p = parseNumber(t); if (p.kind === 'value' && p.value > 0) fn(p.value); };

  return (
    <Screen>
      <Card>
        <H size={17}>外觀</H>
        <Chips options={[{ value: 'dark' as const, label: 'Dark（預設）' }, { value: 'light' as const, label: 'Light' }]} value={s.theme} onChange={v => updateSettings({ theme: v })} />
        <M>小數點位數</M>
        <Chips options={[1, 2, 3].map(n => ({ value: n, label: String(n) }))} value={s.decimals} onChange={v => updateSettings({ decimals: v })} />
        <M>App 語言：繁體中文（保留英文醫學術語）。其他語言尚未提供。</M>
      </Card>
      <Card>
        <H size={17}>IVG／GM／GE 名稱與描述</H>
        {(['IVG', 'GM', 'GE'] as ModeKey[]).map(k => (
          <View key={k} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Field label={`${k} 名稱`} keyboard="default" value={s.modes[k].name} onChangeText={v => updateSettings({ modes: { ...s.modes, [k]: { ...s.modes[k], name: v } } })} />
            <Field label={`${k} 描述`} keyboard="default" value={s.modes[k].desc} onChangeText={v => updateSettings({ modes: { ...s.modes, [k]: { ...s.modes[k], desc: v } } })} />
          </View>
        ))}
      </Card>
      <Card>
        <H size={17}>預設濃度</H>
        {DRUG_ORDER.map(d => (
          <View key={d} style={{ gap: 4 }}>
            <T>{CALC_DRUGS[d].name}（{CALC_DRUGS[d].concUnit}）</T>
            <Chips options={CALC_DRUGS[d].concOptions.map(v => ({ value: v, label: String(v) }))} value={s.defaultConc[d]} onChange={v => updateSettings({ defaultConc: { ...s.defaultConc, [d]: v } })} />
          </View>
        ))}
        <M>Remifentanil 10 μg/mL 是個人配製習慣，不是所有情境的建議濃度。</M>
      </Card>
      <Card>
        <H size={17}>常用數值</H>
        <Field label="快速體重按鈕（逗號分隔）" unit="kg" keyboard="default" value={txt.weights}
          onChangeText={v => { setTxt(t => ({ ...t, weights: v })); const l = list(v); if (l.length) updateSettings({ quickWeights: l }); }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Field label="Byfavo vial 規格" unit="mg" value={String(s.vialMg)} onChangeText={v => pos(v, n => updateSettings({ vialMg: n }))} />
          <Field label="預設 syringe 容量" unit="mL" value={String(s.syringeMl)} onChangeText={v => pos(v, n => updateSettings({ syringeMl: n }))} />
        </View>
        <Field label="剩餘藥液提醒（mL）" keyboard="default" value={txt.ml} onChangeText={v => { setTxt(t => ({ ...t, ml: v })); updateSettings({ remindMl: list(v) }); }} />
        <Field label="剩餘時間提醒（min）" keyboard="default" value={txt.min} onChangeText={v => { setTxt(t => ({ ...t, min: v })); updateSettings({ remindMin: list(v) }); }} />
      </Card>
      <Card>
        <H size={17}>資料與通知</H>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T>結束案件時預設建議保存</T>
          <Switch value={s.keepHistory} onValueChange={v => updateSettings({ keepHistory: v })} />
        </View>
        <M>案件只存在本機，不需帳號，不做雲端同步。</M>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T>術末提醒／Apple Watch 通知</T>
          <Switch value={false} disabled />
        </View>
        <Notice tone="warn">背景本機通知與 Apple Watch 尚未開發。</Notice>
      </Card>
      <Btn kind="ghost" label="恢復預設設定" onPress={() => { updateSettings(DEFAULT_SETTINGS); setTxt({ weights: DEFAULT_SETTINGS.quickWeights.join(', '), ml: DEFAULT_SETTINGS.remindMl.join(', '), min: DEFAULT_SETTINGS.remindMin.join(', ') }); }} />
    </Screen>
  );
}
