import React, { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { CALC_DRUGS, CalcDrugId } from '../data/drugs';
import { bolusFromAmount, bolusFromPerKg, bolusFromVolume, doseFromRate, rateFromDose } from '../engine/calc';
import { DrugSummary, EventType, InfusionEvent } from '../engine/infusion';
import { Conc, parseNumber } from '../engine/units';
import { addEvent, editCaseEvent, getState, voidCaseEvent } from '../state/store';
import type { CaseData } from '../state/types';
import { BigNumber, Btn, Card, Chips, DrugTag, Field, M, Notice, Row, dur, fmt, hhmm, num, useTheme } from './kit';
import { clockText, parseClock } from './time';

type Panel = null | 'start' | 'rate' | 'bolus' | 'pause' | 'resume' | 'stop' | 'syringe' | 'history';
const TYPE_LABEL: Record<EventType, string> = { start: 'Start', rate: 'Change rate', pause: 'Pause', resume: 'Resume', stop: 'Stop', syringe: 'Replace syringe', bolus: 'Bolus' };

const val = (s: string) => { const p = parseNumber(s); return p.kind === 'value' ? p.value : null; };

export function ActiveDrugCard({ drug, cur, s, events, now }: { drug: CalcDrugId; cur: CaseData; s: DrugSummary; events: InfusionEvent[]; now: number }) {
  const c = useTheme();
  const settings = getState().settings;
  const d = CALC_DRUGS[drug];
  const plan = cur.drugs[drug]!;
  const w = cur.dosingWeight.kg;
  const [panel, setPanel] = useState<Panel>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [fromSyringe, setFromSyringe] = useState(false);
  const [bolusMode, setBolusMode] = useState<'perKg' | 'amount' | 'mL'>('amount');
  const set = (k: string) => (v: string) => setF(x => ({ ...x, [k]: v }));

  const conc: Conc = s.conc ?? { value: plan.conc, unit: d.concUnit };
  const plannedRate = (() => { if (plan.dose == null) return null; const r = rateFromDose({ dose: plan.dose, unit: plan.unit, weightKg: w, conc: { value: plan.conc, unit: d.concUnit } }); return r.ok ? r.value : null; })();

  const open = (p: Panel) => {
    const t = clockText(Date.now());
    const base: Record<string, string> = { time: t };
    if (p === 'start') Object.assign(base, { rate: plannedRate != null ? String(+plannedRate.toFixed(2)) : '', fill: String(settings.syringeMl), cap: String(settings.syringeMl), prime: '0', conc: String(plan.conc) });
    if (p === 'rate' || p === 'resume') base.rate = String(s.rateMlHr);
    if (p === 'syringe') Object.assign(base, { fill: String(settings.syringeMl), cap: String(settings.syringeMl), prime: '0', conc: String(conc.value) });
    setF(base); setFromSyringe(false); setPanel(panel === p ? null : p);
  };

  const timeOf = () => {
    const t = parseClock(f.time ?? '');
    if (t == null) { Alert.alert('時間格式錯誤', '請輸入 HH:MM'); return null; }
    if (t > Date.now() + 120_000) { Alert.alert('時間晚於現在', '不能記錄未來時間的用藥。'); return null; }
    return t;
  };

  const commit = (e: Omit<InfusionEvent, 'id' | 'caseId' | 'recordedAt'>) => {
    const r = addEvent(e);
    if (r.ok) { setPanel(null); return; }
    if (r.reason === 'duplicate') {
      Alert.alert('可能重複記錄', '剛剛已記錄相同的操作。確定要再記錄一次嗎？', [
        { text: '不要記錄', style: 'cancel' },
        { text: '確定再記錄一次', style: 'destructive', onPress: () => { addEvent(e, { allowDuplicate: true }); setPanel(null); } },
      ]);
    }
  };

  /* ---------- previews ---------- */
  const rateInput = val(f.rate ?? '');
  const ratePreview = rateInput != null && rateInput >= 0 ? doseFromRate({ rateMlHr: rateInput, unit: plan.unit, weightKg: w, conc }) : null;

  const bolus = (() => {
    const x = val(f.bolus ?? '');
    if (x == null || x <= 0) return null;
    const r = bolusMode === 'perKg' ? (w ? bolusFromPerKg({ dose: x, unit: d.bolusUnit, weightKg: w, conc }) : null)
      : bolusMode === 'amount' ? bolusFromAmount({ amount: x, unit: d.mass, conc, weightKg: w }) : bolusFromVolume({ volumeMl: x, conc, weightKg: w });
    return r && r.ok ? r.value : null;
  })();
  const m = (ug: number) => (d.mass === 'mg' ? `${fmt(ug / 1000, 2)} mg` : `${fmt(ug, 1)} μg`);

  const statusText = { idle: '尚未開始', running: '輸注中', paused: '暫停', stopped: '已停止' }[s.status];
  const perKgMin = s.concUgMl != null && w ? (s.rateMlHr * s.concUgMl) / 60 / w : null;
  const sy = s.syringe;
  const lowVol = sy && settings.remindMl.some(x => sy.remainingMl <= x);
  const lowTime = sy && sy.minutesToEmpty != null && settings.remindMin.some(x => sy.minutesToEmpty! <= x);
  const drugEvents = events.filter(e => e.drugId === drug).sort((a, b) => b.t - a.t);

  return (
    <Card accent={d.color}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <DrugTag id={drug} size="lg" />
        <Text style={{ color: s.status === 'running' ? c.ok : s.status === 'paused' ? c.warn : c.mute, fontWeight: '800' }}>{statusText}</Text>
      </View>
      <M>{conc.value} {d.concUnit}{sy ? `　第 ${sy.count} 支注射器` : ''}</M>
      <BigNumber value={s.status === 'running' ? fmt(s.rateMlHr, 2) : s.status === 'paused' ? '0' : '—'} unit="mL/hr" color={d.color} />
      {s.status === 'running' ? <Text style={[{ color: c.ink, fontSize: 16, fontWeight: '700' }, num]}>{d.mass === 'mg' ? `${fmt(perKgMin, 1)} μg/kg/min（${fmt(perKgMin != null ? (perKgMin * 60) / 1000 : null, 2)} mg/kg/hr）` : `${fmt(perKgMin, 3)} μg/kg/min`}</Text> : null}
      <View>
        <Row label="Infusion start" value={hhmm(s.startedAt)} />
        <Row label="已輸注時間" value={dur(s.runningMinutes * 60000)} />
        {s.stoppedAt ? <Row label="停止時間／停藥後" value={`${hhmm(s.stoppedAt)}／${dur(now - s.stoppedAt)}`} /> : null}
        <Row label="累積輸注體積" value={`${fmt(s.infusedMl, 2)} mL`} />
        <Row label="累積 infusion 劑量" value={m(s.infusionUg)} />
        <Row label={`累積 bolus 劑量（${s.bolusCount} 次）`} value={m(s.bolusUg)} />
        <Row label="累積總劑量" value={`${m(s.totalUg)}${w ? `（${fmt(s.totalUg / w / (d.mass === 'mg' ? 1000 : 1), 2)} ${d.mass}/kg）` : ''}`} strong />
      </View>
      {sy ? (
        <View style={{ gap: 6 }}>
          <View style={{ height: 12, borderRadius: 6, backgroundColor: c.card2, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(0, Math.min(100, (sy.remainingMl / Math.max(sy.capacityMl, 0.001)) * 100))}%`, height: '100%', backgroundColor: lowVol || lowTime ? c.warn : d.color }} />
          </View>
          <Row label="剩餘藥液" value={`${fmt(sy.remainingMl, 1)} mL（${m(sy.remainingUg)}）`} />
          <Row label="預估剩餘使用時間" value={sy.minutesToEmpty != null ? `${fmt(sy.minutesToEmpty, 0)} min（約 ${hhmm(sy.emptyAt)}）` : '暫停或速率為 0，無法預估'} />
          {lowVol || lowTime ? <Notice tone="warn">剩餘藥液偏低，請確認實體注射器並準備更換。</Notice> : null}
        </View>
      ) : null}
      {s.warnings.map(x => <Notice key={x} tone="warn">{x}</Notice>)}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(s.status === 'idle' || s.status === 'stopped') && <Btn big kind="primary" label="Start" onPress={() => open('start')} style={{ flexGrow: 1 }} />}
        {s.status === 'running' && <Btn big kind="primary" label="Change Rate" onPress={() => open('rate')} style={{ flexGrow: 1 }} />}
        {s.status === 'running' && <Btn big label="Pause" onPress={() => open('pause')} style={{ flexGrow: 1 }} />}
        {s.status === 'paused' && <Btn big kind="primary" label="Resume" onPress={() => open('resume')} style={{ flexGrow: 1 }} />}
        <Btn big label="Bolus" onPress={() => open('bolus')} style={{ flexGrow: 1 }} />
        {(s.status === 'running' || s.status === 'paused') && <Btn big label="Replace Syringe" onPress={() => open('syringe')} style={{ flexGrow: 1 }} />}
        {(s.status === 'running' || s.status === 'paused') && <Btn big kind="danger" label="Stop" onPress={() => open('stop')} style={{ flexGrow: 1 }} />}
      </View>

      {panel && panel !== 'history' ? (
        <View style={{ gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: c.accent }}>
          <Text style={{ color: c.ink, fontWeight: '800', fontSize: 17 }}>{TYPE_LABEL[panel as EventType]}</Text>
          <Field label="時間（HH:MM，可補登）" value={f.time ?? ''} onChangeText={set('time')} keyboard="default" />
          {panel === 'start' || panel === 'rate' || panel === 'resume' ? (
            <>
              <Field label="Pump 速率" unit="mL/hr" value={f.rate ?? ''} onChangeText={set('rate')} />
              {ratePreview?.ok ? <M>= {fmt(ratePreview.value, 3)} {plan.unit}</M> : null}
              {panel === 'start' && plannedRate != null ? <M>計畫設定：{plan.dose} {plan.unit} → {fmt(plannedRate, 2)} mL/hr</M> : null}
            </>
          ) : null}
          {panel === 'start' || panel === 'syringe' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Field label="藥液濃度" unit={d.concUnit} value={f.conc ?? ''} onChangeText={set('conc')} />
              <Field label="注射器容量" unit="mL" value={f.cap ?? ''} onChangeText={set('cap')} />
              <Field label="實際裝填體積" unit="mL" value={f.fill ?? ''} onChangeText={set('fill')} />
              <Field label="Priming 使用體積" unit="mL" value={f.prime ?? ''} onChangeText={set('prime')} />
            </View>
          ) : null}
          {panel === 'syringe' && val(f.conc ?? '') !== conc.value ? <Notice tone="warn">濃度改變：之前的劑量紀錄會保留，請重新確認 pump 速率（可在更換後按 Change Rate）。</Notice> : null}
          {panel === 'bolus' ? (
            <>
              <Chips options={[{ value: 'amount' as const, label: d.mass }, { value: 'perKg' as const, label: d.bolusUnit }, { value: 'mL' as const, label: 'mL' }]} value={bolusMode} onChange={setBolusMode} />
              <Field label="Bolus" unit={bolusMode === 'amount' ? d.mass : bolusMode === 'perKg' ? d.bolusUnit : 'mL'} value={f.bolus ?? ''} onChangeText={set('bolus')} />
              {bolus ? <M>{m(bolus.ug)} ＝ {fmt(bolus.volumeMl, 2)} mL{bolus.ugPerKg != null ? `（${fmt(bolus.ugPerKg / (d.mass === 'mg' ? 1000 : 1), 3)} ${d.bolusUnit}）` : ''}，濃度 {conc.value} {d.concUnit}</M> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Switch value={fromSyringe} onValueChange={setFromSyringe} />
                <M>從同一支輸注注射器抽取（扣除剩餘藥液）</M>
              </View>
              <Field label="備註" value={f.note ?? ''} onChangeText={set('note')} keyboard="default" />
              <M>計算結果不代表已給藥；確認實際給藥後再按記錄。</M>
            </>
          ) : null}
          {panel === 'stop' ? <M>停止後仍保留此藥物卡片與累積劑量。</M> : null}
          <Btn kind={panel === 'stop' ? 'danger' : 'primary'} big label="確認記錄" onPress={() => {
            const t = timeOf(); if (t == null) return;
            const rate = val(f.rate ?? '');
            if (panel === 'start' || panel === 'syringe') {
              const cv = val(f.conc ?? ''), cap = val(f.cap ?? ''), fill = val(f.fill ?? ''), prime = val(f.prime ?? '') ?? 0;
              if (cv == null || cv <= 0) return Alert.alert('請輸入有效濃度');
              if (cap == null || cap <= 0 || fill == null || fill <= 0 || fill > cap || prime < 0 || prime > fill) return Alert.alert('注射器資料不合理', '裝填體積須 > 0 且不超過容量；priming 不可超過裝填量。');
              if (panel === 'start' && (rate == null || rate < 0)) return Alert.alert('請輸入有效速率');
              commit({ drugId: drug, type: panel, t, rateMlHr: panel === 'start' ? rate! : undefined, conc: { value: cv, unit: d.concUnit }, syringe: { capacityMl: cap, fillMl: fill, primingMl: prime } });
            } else if (panel === 'rate' || panel === 'resume') {
              if (rate == null || rate < 0) return Alert.alert('請輸入有效速率');
              commit({ drugId: drug, type: panel, t, rateMlHr: rate });
            } else if (panel === 'bolus') {
              if (!bolus) return Alert.alert('請輸入有效的 bolus');
              commit({ drugId: drug, type: 'bolus', t, bolusMl: bolus.volumeMl, conc, bolusFromSyringe: fromSyringe, note: f.note || undefined });
            } else commit({ drugId: drug, type: panel, t });
          }} />
          <Btn kind="ghost" label="取消" onPress={() => setPanel(null)} />
        </View>
      ) : null}

      <Btn kind="ghost" label={panel === 'history' ? '收合紀錄' : `用藥紀錄（${drugEvents.length}）`} onPress={() => setPanel(panel === 'history' ? null : 'history')} />
      {panel === 'history' ? drugEvents.map(e => <EventRow key={e.id} e={e} massUnit={d.mass} />) : null}
    </Card>
  );
}

function EventRow({ e, massUnit }: { e: InfusionEvent; massUnit: 'mg' | 'μg' }) {
  const c = useTheme();
  const [edit, setEdit] = useState(false);
  const [time, setTime] = useState(clockText(e.t));
  const [amount, setAmount] = useState(String(e.type === 'bolus' ? e.bolusMl ?? '' : e.rateMlHr ?? ''));
  const detail = e.type === 'bolus' ? `${fmt(e.bolusMl, 2)} mL${e.bolusFromSyringe ? '（從注射器）' : ''}` : e.rateMlHr != null ? `${fmt(e.rateMlHr, 2)} mL/hr` : e.syringe ? `裝填 ${e.syringe.fillMl} mL` : '';
  const hasAmount = e.type === 'bolus' || e.rateMlHr != null;
  return (
    <View style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line, gap: 6, opacity: e.voided ? 0.45 : 1 }}>
      <Text style={[{ color: c.ink, fontSize: 15, textDecorationLine: e.voided ? 'line-through' : 'none' }, num]}>
        {hhmm(e.t)}　{TYPE_LABEL[e.type]}　{detail}{e.conc ? `　${e.conc.value} ${e.conc.unit}` : ''}{e.note ? `　${e.note}` : ''}
      </Text>
      {e.revisions?.length ? <M>已修改 {e.revisions.length} 次（最後：{hhmm(e.revisions[e.revisions.length - 1].at)} {e.revisions[e.revisions.length - 1].reason ?? ''}）</M> : null}
      {!e.voided && !edit ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label="修改" onPress={() => setEdit(true)} style={{ flex: 1 }} />
          <Btn kind="danger" label="刪除" style={{ flex: 1 }} onPress={() => Alert.alert('刪除此筆紀錄？', '紀錄會標記為刪除並保留修改歷史，累積量將重新計算。', [
            { text: '取消', style: 'cancel' }, { text: '刪除', style: 'destructive', onPress: () => voidCaseEvent(e.id, '使用者刪除') },
          ])} />
        </View>
      ) : null}
      {edit ? (
        <View style={{ gap: 8 }}>
          <Field label="時間（HH:MM）" value={time} onChangeText={setTime} keyboard="default" />
          {hasAmount ? <Field label={e.type === 'bolus' ? 'Bolus 體積' : '速率'} unit={e.type === 'bolus' ? 'mL' : 'mL/hr'} value={amount} onChangeText={setAmount} /> : null}
          <Btn kind="primary" label="儲存修改（保留原紀錄）" onPress={() => {
            const t = parseClock(time); const a = val(amount);
            if (t == null) return Alert.alert('時間格式錯誤');
            if (hasAmount && (a == null || a < 0)) return Alert.alert('數值無效');
            const patch: Partial<InfusionEvent> = { t };
            if (hasAmount) Object.assign(patch, e.type === 'bolus' ? { bolusMl: a! } : { rateMlHr: a! });
            editCaseEvent(e.id, patch, '使用者修正');
            setEdit(false);
          }} />
          <Btn kind="ghost" label="取消" onPress={() => setEdit(false)} />
        </View>
      ) : null}
      {massUnit ? null : null}
    </View>
  );
}
