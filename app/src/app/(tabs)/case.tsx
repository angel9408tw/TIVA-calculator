import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { comboById } from '../../data/drugs';
import { clockWarnings, summarizeDrug } from '../../engine/infusion';
import { dismissRecoveryPrompt, touchCase, useStore } from '../../state/store';
import { ActiveDrugCard } from '../../ui/ActiveDrugCard';
import { NoCase } from '../../ui/NoCase';
import { Btn, Card, H, M, Notice, Row, Screen, dur, fmt, hhmm, num, useTheme } from '../../ui/kit';
import { useNow } from '../../ui/useNow';

export default function ActiveCase() {
  const c = useTheme();
  const cur = useStore(s => s.current);
  const events = useStore(s => s.events);
  const modes = useStore(s => s.settings.modes);
  const recovered = useStore(s => s.recoveredOnLaunch);
  const prevSeen = useStore(s => s.previousSeenAt);
  const now = useNow(1000);
  useEffect(() => { const id = setInterval(() => touchCase(Date.now()), 30_000); touchCase(Date.now()); return () => clearInterval(id); }, []);

  if (!cur) return <NoCase />;
  if (cur.status !== 'active') {
    return (
      <Screen>
        <Card><H>案件尚未開始</H><M>完成設定並確認藥物後，才會進入 Active Case。</M>
          <Btn kind="primary" label="繼續設定" onPress={() => router.push('/case/mode')} /></Card>
      </Screen>
    );
  }
  const combo = comboById(cur.comboId ?? '');
  const p = cur.profile;
  const warnings = clockWarnings(events, now, prevSeen);
  const end = p.expectedEndAt;

  return (
    <Screen>
      {recovered ? (
        <Notice tone="warn">已恢復進行中的案件。請確認下列紀錄與實際輸注狀況一致；如有遺漏，請用各藥物的「時間」欄位補登。{'\n'}
          <Text style={{ fontWeight: '800', color: c.accent }} onPress={dismissRecoveryPrompt}>我已核對 ✓</Text>
        </Notice>
      ) : null}
      {warnings.map(w => <Notice key={w} tone="danger">{w}</Notice>)}
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <H size={24}>{cur.mode ? modes[cur.mode].name : '—'}</H>
          <Text style={[{ color: c.ink, fontSize: 26, fontWeight: '800' }, num]}>{dur(now - (cur.anesthesiaStartAt ?? now))}</Text>
        </View>
        <M>{p.age ?? '—'} 歲 · 給藥體重 {fmt(cur.dosingWeight.kg, 1)} kg（{cur.dosingWeight.kind}）</M>
        <Row label="麻醉開始" value={hhmm(cur.anesthesiaStartAt)} />
        <Row label="預計術畢" value={hhmm(end)} />
        <Row label="預計剩餘時間" value={end ? (end > now ? dur(end - now) : `已超過 ${dur(now - end)}`) : '—'} />
      </Card>
      <M>所有累積量依手動紀錄估計，不與實體 pump 同步，也不控制任何設備。</M>
      {combo?.drugs.map(d => <ActiveDrugCard key={d} drug={d} cur={cur} s={summarizeDrug(events, d, now)} events={events} now={now} />)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Btn label="Emergence Plan" onPress={() => router.push('/case/emergence')} style={{ flexGrow: 1 }} />
        <Btn label="Recovery" onPress={() => router.push('/case/recovery')} style={{ flexGrow: 1 }} />
        <Btn label="Bolus 計算" onPress={() => router.push('/bolus')} style={{ flexGrow: 1 }} />
        <Btn label="修改設定" onPress={() => router.push('/case/profile')} style={{ flexGrow: 1 }} />
        <Btn kind="primary" label="Case Summary／結束案件" onPress={() => router.push('/case/summary')} style={{ flexBasis: '100%' }} />
      </View>
    </Screen>
  );
}
