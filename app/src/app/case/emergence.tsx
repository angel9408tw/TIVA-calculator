import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { CALC_DRUGS, CalcDrugId, comboById } from '../../data/drugs';
import { STOP_TEXT } from '../../data/library';
import { ALFENTANIL_STOP_TABLE, CSHT_4H, alfentanilStopRow } from '../../engine/emergence';
import { summarizeDrug } from '../../engine/infusion';
import { updateCase, useStore } from '../../state/store';
import { StopPlan, refContext } from '../../state/types';
import { NoCase } from '../../ui/NoCase';
import { Btn, Card, DrugTag, Field, H, M, Notice, Row, Screen, Steps, dur, fmt, hhmm, num, useTheme } from '../../ui/kit';
import { clockText, parseClock } from '../../ui/time';
import { useNow } from '../../ui/useNow';

const EMPTY: StopPlan = { taperAt: null, stopAt: null, confirmedAt: null, ackAt: null, snoozeUntil: null, basedOnEnd: null };

function Timeline({ drugs, now }: { drugs: CalcDrugId[]; now: number }) {
  const c = useTheme();
  const cur = useStore(s => s.current)!;
  const events = useStore(s => s.events);
  const end = cur.profile.expectedEndAt, ext = cur.profile.expectedExtubationAt;
  const pts = [now, end, ext, ...drugs.flatMap(d => [cur.plan[d]?.taperAt, cur.plan[d]?.stopAt, summarizeDrug(events, d, now).stoppedAt])].filter((x): x is number => x != null);
  const t0 = Math.min(...pts) - 10 * 60000, t1 = Math.max(...pts) + 10 * 60000;
  const x = (t: number) => `${((t - t0) / (t1 - t0)) * 100}%` as const;
  const Mark = ({ t, color, h = 22, w = 3 }: { t: number; color: string; h?: number; w?: number }) => <View style={{ position: 'absolute', left: x(t), width: w, height: h, backgroundColor: color, borderRadius: 2 }} />;
  return (
    <Card>
      <H size={17}>Emergence Timeline</H>
      <View style={{ height: 18, position: 'relative' }}>
        <Mark t={now} color={c.ink} h={18} />
        {end ? <Mark t={end} color={c.accent} h={18} w={4} /> : null}
        {ext ? <Mark t={ext} color={c.ok} h={18} w={4} /> : null}
      </View>
      {drugs.map(d => {
        const pl = cur.plan[d];
        const stopped = summarizeDrug(events, d, now).stoppedAt;
        return (
          <View key={d} style={{ gap: 2 }}>
            <Text style={{ color: c.mute, fontSize: 12 }}>{CALC_DRUGS[d].name}</Text>
            <View style={{ height: 22, position: 'relative', backgroundColor: c.card2, borderRadius: 4 }}>
              {pl?.taperAt && pl?.stopAt ? <View style={{ position: 'absolute', left: x(pl.taperAt), width: `${((pl.stopAt - pl.taperAt) / (t1 - t0)) * 100}%`, height: 22, backgroundColor: CALC_DRUGS[d].color, opacity: 0.35 }} /> : null}
              {pl?.taperAt ? <Mark t={pl.taperAt} color={CALC_DRUGS[d].color} /> : null}
              {pl?.stopAt ? <Mark t={pl.stopAt} color={CALC_DRUGS[d].color} w={5} /> : null}
              {stopped ? <Mark t={stopped} color={c.danger} w={5} /> : null}
              <Mark t={now} color={c.ink} />
            </View>
          </View>
        );
      })}
      <M>白線＝現在　藍＝預計術畢　綠＝預計拔管　藥物色＝計畫調降→停藥　紅＝實際停藥{'\n'}{hhmm(t0)} — {hhmm(t1)}</M>
    </Card>
  );
}

export default function Emergence() {
  const c = useTheme();
  const cur = useStore(s => s.current);
  const events = useStore(s => s.events);
  const now = useNow(1000);
  const [txt, setTxt] = useState<Record<string, string>>(() => ({
    end: clockText(cur?.profile.expectedEndAt), ext: clockText(cur?.profile.expectedExtubationAt),
    ...Object.fromEntries(Object.entries(cur?.plan ?? {}).flatMap(([d, p]) => [[`${d}-taper`, clockText(p?.taperAt)], [`${d}-stop`, clockText(p?.stopAt)]])),
  }));
  if (!cur) return <NoCase />;
  const combo = comboById(cur.comboId ?? '');
  const ctx = refContext(cur.depth) ?? 'ga';
  const end = cur.profile.expectedEndAt;
  const risks = cur.profile.risks;
  const setPlan = (d: CalcDrugId, fn: (p: StopPlan) => StopPlan) => updateCase(x => ({ ...x, plan: { ...x.plan, [d]: fn(x.plan[d] ?? EMPTY) } }));

  return (
    <Screen>
      <Steps step={6} total={6} label="Emergence Plan" />
      <Notice>App 不產生個人化停藥預測。下方分為「文獻參考時間」「醫師確認的計畫時間」「實際停藥時間」。只有醫師確認的計畫時間會啟動 App 內提醒；提醒只是輔助，不是唯一的安全監測。</Notice>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Field label="預計術畢（HH:MM）" value={txt.end ?? ''} keyboard="default" onChangeText={s => { setTxt(t => ({ ...t, end: s })); updateCase(x => ({ ...x, profile: { ...x.profile, expectedEndAt: parseClock(s) } })); }} />
          <Field label="預計拔管（HH:MM）" value={txt.ext ?? ''} keyboard="default" onChangeText={s => { setTxt(t => ({ ...t, ext: s })); updateCase(x => ({ ...x, profile: { ...x.profile, expectedExtubationAt: parseClock(s) } })); }} />
        </View>
        <Row label="距離預計術畢" value={end ? (end > now ? dur(end - now) : `已超過 ${dur(now - end)}`) : '—'} />
      </Card>
      {combo ? <Timeline drugs={combo.drugs} now={now} /> : null}
      {combo?.drugs.map(d => {
        const s = summarizeDrug(events, d, now);
        const pl = cur.plan[d] ?? EMPTY;
        const row = d === 'alfentanil' ? alfentanilStopRow(s.runningMinutes) : null;
        const due = pl.confirmedAt && !pl.cancelled && !pl.ackAt && pl.stopAt != null && now >= Math.max(pl.taperAt ?? pl.stopAt, pl.snoozeUntil ?? 0);
        const stale = pl.confirmedAt && pl.basedOnEnd !== end;
        return (
          <Card key={d} accent={CALC_DRUGS[d].color}>
            <DrugTag id={d} size="lg" />
            <Row label="已輸注時間" value={dur(s.runningMinutes * 60000)} />
            <Row label="目前速率" value={s.status === 'running' ? `${fmt(s.rateMlHr, 2)} mL/hr` : s.status} />
            <Row label="累積總劑量" value={CALC_DRUGS[d].mass === 'mg' ? `${fmt(s.totalUg / 1000, 1)} mg` : `${fmt(s.totalUg, 0)} μg`} />
            <M>{STOP_TEXT[d][ctx]}</M>
            {d === 'alfentanil' ? (
              <View style={{ gap: 4 }}>
                <H size={15}>文獻參考時間（依輸注時間）</H>
                {ALFENTANIL_STOP_TABLE.map(r => (
                  <Text key={r.label} style={[{ color: r === row ? c.accent : c.ink, fontWeight: r === row ? '800' : '400', fontSize: 15 }, num]}>
                    {r === row ? '▶ ' : '   '}{r.label}：術畢前 {r.stopBeforeEndMin[0]}–{r.stopBeforeEndMin[1]} min{r === row && end ? `（約 ${hhmm(end - r.stopBeforeEndMin[1] * 60000)}–${hhmm(end - r.stopBeforeEndMin[0] * 60000)}）` : ''}
                  </Text>
                ))}
                {!row && s.runningMinutes >= 180 && s.runningMinutes < 240 ? <Notice tone="warn">輸注 3–4 小時：來源表格沒有這一列，請個別評估。</Notice> : null}
                {risks.some(r => ['elderly', 'hepatic', 'cyp3a4'].includes(r)) ? <Notice tone="warn">高齡、肝功能不全或 CYP3A4 抑制劑：考慮更早調降。</Notice> : null}
                <M>CSHT 不等於甦醒或拔管時間。Pending Clinical Review。</M>
              </View>
            ) : null}
            {d === 'remifentanil' ? <Notice>Remifentanil 作用快速消退：停藥前須銜接術後止痛，並注意 opioid-induced hyperalgesia。</Notice> : null}
            {d === 'remimazolam' ? <Notice>Flumazenil 可逆轉 Byfavo，但有再鎮靜風險，且不會逆轉 Propofol 或 opioid。</Notice> : null}
            {d === 'propofol' ? <Notice>依剩餘手術刺激調降，避免過早停藥造成 awareness。</Notice> : null}

            <H size={15}>醫師計畫時間</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <Field label="計畫調降（HH:MM）" value={txt[`${d}-taper`] ?? ''} keyboard="default" onChangeText={v => setTxt(t => ({ ...t, [`${d}-taper`]: v }))} />
              <Field label="計畫停藥（HH:MM）" value={txt[`${d}-stop`] ?? ''} keyboard="default" onChangeText={v => setTxt(t => ({ ...t, [`${d}-stop`]: v }))} />
            </View>
            <Btn kind="primary" label={pl.confirmedAt ? '重新確認計畫時間' : '確認計畫時間（啟動提醒）'} onPress={() => {
              const ta = txt[`${d}-taper`] ? parseClock(txt[`${d}-taper`]) : null;
              const st = parseClock(txt[`${d}-stop`] ?? '');
              if (st == null) return;
              setPlan(d, () => ({ taperAt: ta, stopAt: st, confirmedAt: Date.now(), ackAt: null, snoozeUntil: null, basedOnEnd: end ?? null }));
            }} />
            {stale ? <Notice tone="warn">預計術畢時間已變更，已確認的計畫未自動調整，請重新確認。</Notice> : null}
            {pl.confirmedAt && !pl.cancelled ? (
              <Row label={pl.ackAt ? '已確認提醒' : '距離計畫時間'} value={pl.ackAt ? hhmm(pl.ackAt) : `${pl.taperAt && pl.taperAt > now ? `調降 ${dur(pl.taperAt - now)}　` : ''}${pl.stopAt && pl.stopAt > now ? `停藥 ${dur(pl.stopAt - now)}` : '已到達'}`} />
            ) : null}
            {due ? (
              <View style={{ gap: 8, padding: 12, borderRadius: 12, borderWidth: 2, borderColor: c.warn }}>
                <Text style={{ color: c.ink, fontSize: 20, fontWeight: '800' }}>請評估是否調降／停藥</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Btn label="Snooze 5 min" onPress={() => setPlan(d, p => ({ ...p, snoozeUntil: Date.now() + 5 * 60000 }))} style={{ flexGrow: 1 }} />
                  <Btn label="Snooze 10 min" onPress={() => setPlan(d, p => ({ ...p, snoozeUntil: Date.now() + 10 * 60000 }))} style={{ flexGrow: 1 }} />
                  <Btn kind="primary" label="Acknowledge" onPress={() => setPlan(d, p => ({ ...p, ackAt: Date.now() }))} style={{ flexGrow: 1 }} />
                  <Btn kind="danger" label="Cancel reminder" onPress={() => setPlan(d, p => ({ ...p, cancelled: true }))} style={{ flexGrow: 1 }} />
                </View>
                <M>Reschedule：修改上方計畫時間後重新確認。</M>
              </View>
            ) : null}
            <Row label="實際停藥時間" value={hhmm(s.stoppedAt)} />
          </Card>
        );
      })}
      <Card>
        <H size={17}>輸注約 4 小時後的 CSHT</H>
        {CSHT_4H.map(r => <Row key={r.drug} label={r.drug} value={`${r.minutes} min`} />)}
        <M>BJA TIVA 指引 Table 4；CSHT 為藥物動力學估計，不等於甦醒或拔管時間。</M>
      </Card>
      <Notice tone="warn">目前提醒只在 App 開啟時顯示；App 在背景時的本機通知與 Apple Watch 提醒尚未完成。</Notice>
    </Screen>
  );
}
