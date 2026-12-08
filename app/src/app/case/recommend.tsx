import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { CALC_DRUGS, CalcDrugId, TRIPLE_WARNING, comboById } from '../../data/drugs';
import { STOP_TEXT, referenceFor, RefItem } from '../../data/library';
import { bolusFromAmount, bolusFromPerKg, rateFromDose } from '../../engine/calc';
import { updateCase, useStore } from '../../state/store';
import { CaseData, refContext, RiskKey } from '../../state/types';
import { NoCase } from '../../ui/NoCase';
import { Btn, Card, DrugTag, EvidenceTag, H, M, Notice, Screen, Steps, T, fmt, useTheme } from '../../ui/kit';

const KIND: Record<string, string> = { induction: 'Induction', maintenance: 'Maintenance infusion', bolus: 'Additional bolus', note: '注意', tci: 'TCI／Cp 參考' };

/** Risk-factor notes from the source conversation (Pending Clinical Review). */
const RISK_NOTES: Partial<Record<RiskKey, { drugs: CalcDrugId[] | 'all'; text: string }>> = {
  elderly: { drugs: 'all', text: '高齡：降低初始劑量／目標濃度，緩慢滴定。' },
  obesity: { drugs: 'all', text: 'Obesity：避免單純依 TBW 增加劑量；Maitre model 對極端肥胖預測有限。' },
  hepatic: { drugs: ['alfentanil'], text: 'Hepatic impairment：Alfentanil 清除率下降，可能延遲甦醒。' },
  cyp3a4: { drugs: ['alfentanil'], text: 'CYP3A4 inhibitors（如 clarithromycin、azole antifungals）可能延長 Alfentanil 藥效。' },
  osa: { drugs: 'all', text: 'OSA：注意上呼吸道阻塞及術後呼吸抑制。' },
  unstable: { drugs: ['propofol'], text: 'Hemodynamic instability：Propofol 低血壓較常見；來源對話建議可考慮 Byfavo 為主要催眠藥。' },
  otherSedatives: { drugs: 'all', text: '合併其他鎮靜藥物：協同加深鎮靜與呼吸抑制。' },
  opioidTol: { drugs: ['alfentanil', 'remifentanil'], text: 'Opioid tolerance：opioid 需求可能不同，依反應滴定。' },
};

function Converted({ item, drug, cur }: { item: RefItem; drug: CalcDrugId; cur: CaseData }) {
  const w = cur.dosingWeight.kg;
  const setup = cur.drugs[drug];
  const d = CALC_DRUGS[drug];
  if (!setup) return null;
  const conc = { value: setup.conc, unit: d.concUnit };
  const lines: string[] = [];
  if (item.rate) {
    const r = item.rate;
    const a = rateFromDose({ dose: r.lo, unit: r.unit, weightKg: w, conc });
    const b = rateFromDose({ dose: r.hi, unit: r.unit, weightKg: w, conc });
    lines.push(`${r.lo === r.hi ? r.lo : `${r.lo}–${r.hi}`} ${r.unit}${r.start != null ? `（起始 ${r.start}）` : ''} → ${a.ok ? fmt(a.value, 1) : '—'}${r.lo === r.hi ? '' : `–${b.ok ? fmt(b.value, 1) : '—'}`} mL/hr`);
  }
  if (item.perKg && w) {
    const p = item.perKg;
    const a = bolusFromPerKg({ dose: p.lo, unit: p.unit, weightKg: w, conc });
    const b = bolusFromPerKg({ dose: p.hi, unit: p.unit, weightKg: w, conc });
    const m = (x: number) => (d.mass === 'mg' ? `${fmt(x / 1000, 1)} mg` : `${fmt(x, 0)} μg`);
    if (a.ok && b.ok) lines.push(`${p.lo === p.hi ? p.lo : `${p.lo}–${p.hi}`} ${p.unit} → ${m(a.value.ug)}${p.lo === p.hi ? '' : `–${m(b.value.ug)}`}，${fmt(a.value.volumeMl, 2)}${p.lo === p.hi ? '' : `–${fmt(b.value.volumeMl, 2)}`} mL`);
  }
  if (item.amount) {
    const p = item.amount;
    const a = bolusFromAmount({ amount: p.lo, unit: p.unit, conc });
    const b = bolusFromAmount({ amount: p.hi, unit: p.unit, conc });
    if (a.ok && b.ok) lines.push(`${p.lo === p.hi ? p.lo : `${p.lo}–${p.hi}`} ${p.unit} → ${fmt(a.value.volumeMl, 2)}${p.lo === p.hi ? '' : `–${fmt(b.value.volumeMl, 2)}`} mL`);
  }
  if (!lines.length) return null;
  return <T style={{ fontWeight: '700' }}>{lines.join('\n')}<T style={{ fontWeight: '400', fontSize: 13 }}>{`\n以 ${setup.conc} ${d.concUnit}、給藥體重 ${fmt(w, 1)} kg 換算`}</T></T>;
}

export default function RecommendStep() {
  const c = useTheme();
  const cur = useStore(s => s.current);
  if (!cur) return <NoCase />;
  const combo = cur.comboId ? comboById(cur.comboId) : null;
  const ctx = refContext(cur.depth);
  if (!combo || !ctx) return <Screen><Notice tone="warn">請先完成麻醉深度與藥物組合。</Notice></Screen>;

  return (
    <Screen>
      <Steps step={4} total={6} label="Drug Recommendation" />
      <Notice>
        篩選條件：{ctx === 'ga' ? '控制通氣的全身麻醉資料' : '保留自主呼吸的鎮靜資料'}（依 Anesthesia depth：{cur.depth}）。參考值不會自動套用到輸注設定；選擇後仍需在下一步確認。
      </Notice>
      {cur.ventilation === 'spontaneous' && ctx === 'ga' ? <Notice tone="warn">已選 General anesthesia 但通氣為 Spontaneous：全麻參考劑量以控制通氣為前提，請審慎評估。</Notice> : null}
      {combo.triple ? <Notice tone="warn">{TRIPLE_WARNING}</Notice> : null}
      {combo.drugs.map(drug => {
        const items = referenceFor(drug, ctx, combo.id);
        const risks = cur.profile.risks.map(r => RISK_NOTES[r]).filter(n => n && (n.drugs === 'all' || n.drugs.includes(drug)));
        return (
          <Card key={drug} accent={CALC_DRUGS[drug].color}>
            <DrugTag id={drug} size="lg" />
            {items.length === 0 ? <Notice tone="warn">此情境沒有參考資料。</Notice> : null}
            {items.map(it => (
              <View key={it.id} style={{ gap: 6, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line }}>
                <H size={15}>{KIND[it.kind]}</H>
                <T>{it.text}</T>
                <Converted item={it} drug={drug} cur={cur} />
                <EvidenceTag evidence={it.evidence} status={it.status} />
                <M>來源：{it.source}{'\n'}族群：{it.population}　更新：{it.updated}</M>
                {it.kind === 'maintenance' && it.rate ? (
                  <Btn label={`以 ${it.rate.start ?? it.rate.lo} ${it.rate.unit} 作為起始值（下一步確認）`}
                    onPress={() => updateCase(x => ({ ...x, drugs: { ...x.drugs, [drug]: { ...x.drugs[drug]!, unit: it.rate!.unit, dose: it.rate!.start ?? it.rate!.lo, confirmed: false } } }))} />
                ) : null}
              </View>
            ))}
            {risks.length ? <Notice tone="warn">{risks.map(r => r!.text).join('\n')}{'\n'}（Pending Clinical Review）</Notice> : null}
            <M>停藥考量：{STOP_TEXT[drug][ctx === 'ga' ? 'ga' : 'sedation']}</M>
            {cur.drugs[drug]?.dose != null ? <M style={{ color: c.accent }}>已選起始值：{cur.drugs[drug]!.dose} {cur.drugs[drug]!.unit}（尚未確認）</M> : null}
          </Card>
        );
      })}
      <M>Drug Library 有藥理、副作用、交互作用與逆轉藥等完整資料。</M>
      <Btn big kind="primary" label="下一步：Dilution & Calculator" onPress={() => router.push('/case/setup')} />
    </Screen>
  );
}
