import React from 'react';
import { CSHT_4H } from '../engine/emergence';
import { Card, H, M, Notice, Row, Screen } from '../ui/kit';

const MODELS = [
  ['Propofol', 'Marsh、Schnider、Eleveld', '全麻 Cp 誘導約 3–4 μg/mL，維持約 2–4 μg/mL'],
  ['Alfentanil', 'Maitre', 'Cp 誘導 100–150 ng/mL，維持 50–150 ng/mL'],
  ['Remifentanil', 'Minto、Eleveld', '誘導約 3–5 ng/mL，維持約 2–4 ng/mL'],
  ['Remimazolam', '研究模型（待核對原始文獻）', '尚缺乏通用 TCI 目標'],
];

export default function PkPd() {
  return (
    <Screen>
      <Notice tone="warn">PK/PD Simulator 尚未開發（Phase 3）。在模型參數完成原始文獻核對、數學驗證與外部參考測試之前，不會顯示任何濃度曲線。</Notice>
      <Card>
        <H size={17}>TCI Reference</H>
        {MODELS.map(([d, m, cp]) => <Row key={d} label={`${d}｜${m}`} value={cp} />)}
        <M>Cp／Ce 目標是血漿或效應部位濃度，和藥液配製濃度（mg/mL、μg/mL）是不同的量，不可混用。數值依模型與 Cp／Ce 模式而異。Pending Clinical Review。</M>
      </Card>
      <Card>
        <H size={17}>CSHT（輸注約 4 小時）</H>
        {CSHT_4H.map(r => <Row key={r.drug} label={r.drug} value={`${r.minutes} min`} />)}
        <M>CSHT 與 Ce 都不等於清醒、恢復自主呼吸或拔管時間。</M>
      </Card>
    </Screen>
  );
}
