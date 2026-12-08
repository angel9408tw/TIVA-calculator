import { router } from 'expo-router';
import React, { useRef } from 'react';
import { CALC_DRUGS, comboById } from '../../data/drugs';
import { activateCase, updateCase, useStore } from '../../state/store';
import { DrugCalc, DrugCalcValue } from '../../ui/DrugCalc';
import { NoCase } from '../../ui/NoCase';
import { Btn, M, Notice, Screen, Steps, fmt } from '../../ui/kit';

export default function SetupStep() {
  const cur = useStore(s => s.current);
  const live = useRef<Record<string, DrugCalcValue>>({});
  if (!cur) return <NoCase />;
  const combo = cur.comboId ? comboById(cur.comboId) : null;
  if (!combo) return <Screen><Notice tone="warn">請先選擇藥物組合。</Notice></Screen>;
  const w = cur.dosingWeight.kg;
  const allConfirmed = combo.drugs.every(d => cur.drugs[d]?.confirmed);

  return (
    <Screen>
      <Steps step={5} total={6} label="Dilution & Calculator" />
      <Notice>給藥計算體重：{cur.dosingWeight.kind} {fmt(w, 1)} kg。調整濃度與劑量後按「確認」，才會作為本案件的計畫設定。實際開始輸注在 Active Case 記錄。</Notice>
      <Btn label="需要配製？開啟 Drug Dilution Calculator" onPress={() => router.push('/dilution')} />
      {combo.drugs.map(d => {
        const s = cur.drugs[d]!;
        return (
          <React.Fragment key={`${d}-${s.unit}-${s.conc}`}>
            <DrugCalc drug={d} weightKg={w} initial={{ conc: s.conc, unit: s.unit, dose: s.dose }}
              onChange={v => {
                live.current[d] = v;
                const prev = cur.drugs[d]!;
                if (prev.confirmed && (v.conc !== prev.conc || v.unit !== prev.unit || v.dose !== prev.dose)) {
                  updateCase(x => ({ ...x, drugs: { ...x.drugs, [d]: { ...x.drugs[d]!, confirmed: false } } }));
                }
              }} />
            {s.confirmed ? (
              <Notice>已確認 {CALC_DRUGS[d].name}：{s.conc} {CALC_DRUGS[d].concUnit}，{s.dose ?? '—'} {s.unit}</Notice>
            ) : (
              <Btn kind="primary" label={`確認 ${CALC_DRUGS[d].name} 的濃度與劑量`} onPress={() => {
                const v = live.current[d];
                if (!v || v.conc == null) return;
                updateCase(x => ({ ...x, drugs: { ...x.drugs, [d]: { conc: v.conc!, unit: v.unit, dose: v.dose, confirmed: true } } }));
              }} />
            )}
          </React.Fragment>
        );
      })}
      <M>更改濃度或劑量後須重新確認。</M>
      <Btn big kind="primary" label={cur.status === 'active' ? '回到 Active Case' : '開始 Active Case'} disabled={!allConfirmed}
        onPress={() => { if (cur.status !== 'active') activateCase(); router.dismissAll(); router.navigate('/case'); }} />
    </Screen>
  );
}
