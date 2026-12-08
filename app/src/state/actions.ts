import { router } from 'expo-router';
import { Alert } from 'react-native';
import type { CaseData } from './types';
import { discardCurrent, getState, startNewCase } from './store';

/** New case, asking before an unfinished case is discarded. */
export function beginNewCase(seed?: (c: CaseData) => CaseData) {
  const cur = getState().current;
  const go = () => { startNewCase(seed); router.push('/case/mode'); };
  if (!cur) return go();
  Alert.alert('已有未結束的案件', cur.status === 'active' ? '目前有進行中的 Active Case。要放棄它並建立新案件嗎？此動作無法復原。' : '要放棄目前的草稿並建立新案件嗎？', [
    { text: '取消', style: 'cancel' },
    { text: '放棄並建立新案件', style: 'destructive', onPress: async () => { await discardCurrent(); go(); } },
  ]);
}
