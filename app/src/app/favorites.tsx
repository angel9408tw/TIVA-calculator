import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { CALC_DRUGS, COMBOS, CalcDrugId, comboById } from '../data/drugs';
import { parseNumber } from '../engine/units';
import { beginNewCase } from '../state/actions';
import { deleteFavorite, duplicateFavorite, moveFavorite, saveFavorite, uid, useStore } from '../state/store';
import { DEPTH_LABEL, Depth, Favorite, ModeKey } from '../state/types';
import { Btn, Card, Chips, Field, H, M, Notice, Screen, T } from '../ui/kit';

function Editor({ fav, onDone }: { fav: Favorite; onDone: () => void }) {
  const [f, setF] = useState<Favorite>(fav);
  const combo = comboById(f.comboId);
  const [doses, setDoses] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(f.drugs).map(([k, v]) => [k, v?.dose != null ? String(v.dose) : ''])));
  return (
    <Card>
      <Field label="方案名稱" keyboard="default" value={f.name} onChangeText={s => setF({ ...f, name: s })} />
      <M>麻醉方式</M>
      <Chips options={(['IVG', 'GM', 'GE'] as ModeKey[]).map(v => ({ value: v, label: v }))} value={f.mode} onChange={v => setF({ ...f, mode: v })} />
      <M>麻醉深度</M>
      <Chips options={(Object.keys(DEPTH_LABEL) as Depth[]).map(v => ({ value: v, label: DEPTH_LABEL[v] }))} value={f.depth} onChange={v => setF({ ...f, depth: v })} />
      <M>藥物組合</M>
      <Chips options={COMBOS.map(c => ({ value: c.id, label: c.drugs.map(d => CALC_DRUGS[d].name).join('+') }))} value={f.comboId}
        onChange={v => setF({ ...f, comboId: v, drugs: Object.fromEntries(comboById(v)!.drugs.map(d => [d, f.drugs[d] ?? { conc: CALC_DRUGS[d].defaultConc, unit: CALC_DRUGS[d].rateUnits[0], dose: null }])) })} />
      {combo?.drugs.map((d: CalcDrugId) => {
        const v = f.drugs[d] ?? { conc: CALC_DRUGS[d].defaultConc, unit: CALC_DRUGS[d].rateUnits[0], dose: null };
        return (
          <View key={d} style={{ gap: 6 }}>
            <T style={{ fontWeight: '800' }}>{CALC_DRUGS[d].name}</T>
            <Chips options={CALC_DRUGS[d].concOptions.map(x => ({ value: x, label: `${x} ${CALC_DRUGS[d].concUnit}` }))} value={v.conc} onChange={x => setF({ ...f, drugs: { ...f.drugs, [d]: { ...v, conc: x } } })} />
            <Chips options={CALC_DRUGS[d].rateUnits.map(u => ({ value: u, label: u }))} value={v.unit} onChange={u => setF({ ...f, drugs: { ...f.drugs, [d]: { ...v, unit: u, dose: null } } })} />
            <Field label="醫師自訂劑量（每公斤或固定劑量，不存 mL/hr）" unit={v.unit} value={doses[d] ?? ''} onChangeText={s => {
              setDoses(x => ({ ...x, [d]: s }));
              const p = parseNumber(s);
              setF(ff => ({ ...ff, drugs: { ...ff.drugs, [d]: { ...v, dose: p.kind === 'value' && p.value >= 0 ? p.value : null } } }));
            }} />
          </View>
        );
      })}
      <Field label="藥液配製方式" keyboard="default" multiline value={f.dilution} onChangeText={s => setF({ ...f, dilution: s })} />
      <Field label="停藥規劃" keyboard="default" multiline value={f.stopPlan} onChangeText={s => setF({ ...f, stopPlan: s })} />
      <Field label="適用手術情境" keyboard="default" multiline value={f.scenario} onChangeText={s => setF({ ...f, scenario: s })} />
      <Field label="備註" keyboard="default" multiline value={f.notes} onChangeText={s => setF({ ...f, notes: s })} />
      <Btn kind="primary" label="儲存" onPress={() => { saveFavorite(f); onDone(); }} />
      <Btn kind="ghost" label="取消" onPress={onDone} />
    </Card>
  );
}

export default function Favorites() {
  const favs = useStore(s => s.favorites);
  const [editing, setEditing] = useState<Favorite | null>(null);
  if (editing) return <Screen><Editor fav={editing} onDone={() => setEditing(null)} /></Screen>;
  return (
    <Screen>
      <Notice>收藏方案只保存濃度與醫師自訂的每公斤（或固定）劑量，不保存前一位病人的 mL/hr。載入新案件後依新體重重新計算，並需逐一確認。App 不預設任何未經審核的固定處方。</Notice>
      <Btn kind="primary" label="新增方案" onPress={() => setEditing({ id: uid(), name: '新方案', sort: favs.length, mode: null, depth: null, comboId: 'PA', drugs: {}, dilution: '', stopPlan: '', scenario: '', notes: '' })} />
      {favs.length === 0 ? <M>尚無收藏方案。例如：短時間 IVG、Propofol + Remifentanil、Byfavo-based TIVA。</M> : null}
      {favs.map((f, i) => (
        <Card key={f.id}>
          <H size={17}>{f.name}</H>
          <M>{f.mode ?? '—'}｜{comboById(f.comboId)?.drugs.map(d => `${CALC_DRUGS[d].name} ${f.drugs[d]?.conc ?? ''}${CALC_DRUGS[d].concUnit}${f.drugs[d]?.dose != null ? ` ${f.drugs[d]!.dose} ${f.drugs[d]!.unit}` : ''}`).join('，')}</M>
          {f.scenario ? <M>情境：{f.scenario}</M> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Btn kind="primary" label="用此方案建立案件" style={{ flexBasis: '100%' }} onPress={() => beginNewCase(c => ({
              ...c, mode: f.mode, depth: f.depth, comboId: f.comboId, fromFavorite: f.id,
              drugs: Object.fromEntries(Object.entries(f.drugs).map(([k, v]) => [k, { conc: v!.conc, unit: v!.unit, dose: v!.dose, confirmed: false }])),
            }))} />
            <Btn label="修改" onPress={() => setEditing(f)} style={{ flexGrow: 1 }} />
            <Btn label="複製" onPress={() => duplicateFavorite(f.id)} style={{ flexGrow: 1 }} />
            <Btn label="↑" disabled={i === 0} onPress={() => moveFavorite(f.id, -1)} />
            <Btn label="↓" disabled={i === favs.length - 1} onPress={() => moveFavorite(f.id, 1)} />
            <Btn kind="danger" label="刪除" onPress={() => Alert.alert('刪除方案？', f.name, [{ text: '取消', style: 'cancel' }, { text: '刪除', style: 'destructive', onPress: () => deleteFavorite(f.id) }])} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}
