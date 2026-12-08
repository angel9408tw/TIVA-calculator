import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextStyle, View, ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CALC_DRUGS, CalcDrugId } from '../data/drugs';
import { EVIDENCE_LABEL, Evidence } from '../data/library';
import { useStore } from '../state/store';

const DARK = { bg: '#0b0f12', card: '#151b20', card2: '#1c242b', ink: '#eef2f4', mute: '#97a3ad', line: '#2a343c', accent: '#4ea1ff', warn: '#f5b041', danger: '#ff6b6b', ok: '#3ecf8e', onAccent: '#06121f' };
const LIGHT = { bg: '#f3f5f7', card: '#ffffff', card2: '#eef1f4', ink: '#10161b', mute: '#5b6670', line: '#d9dee3', accent: '#1f6fd1', warn: '#a35d00', danger: '#c62828', ok: '#1b7f4b', onAccent: '#ffffff' };
export type Palette = typeof DARK;

export function useTheme(): Palette {
  return useStore(s => (s.settings.theme === 'light' ? LIGHT : DARK));
}

export const num: TextStyle = { fontVariant: ['tabular-nums'] };

export function fmt(x: number | null | undefined, digits = 2): string {
  if (x == null || !Number.isFinite(x)) return '—';
  const f = 10 ** digits;
  return (Math.round((x + Number.EPSILON) * f) / f).toLocaleString('en-US', { maximumFractionDigits: digits });
}
export const hhmm = (t: number | null | undefined) => {
  if (t == null || !Number.isFinite(t)) return '—';
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const dur = (ms: number) => {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const m = Math.floor(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};

export function Screen({ children, scroll = true }: { children: React.ReactNode; scroll?: boolean }) {
  const c = useTheme();
  const body = scroll ? (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 14 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {children}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, padding: 16, gap: 14 }}>{children}</View>
  );
  return (
    <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        {body}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, style, accent }: { children: React.ReactNode; style?: ViewStyle; accent?: string }) {
  const c = useTheme();
  return (
    <View style={[{ backgroundColor: c.card, borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: c.line }, accent ? { borderLeftWidth: 6, borderLeftColor: accent } : null, style]}>
      {children}
    </View>
  );
}

export function H({ children, size = 20 }: { children: React.ReactNode; size?: number }) {
  const c = useTheme();
  return <Text style={{ color: c.ink, fontSize: size, fontWeight: '700' }} maxFontSizeMultiplier={1.6}>{children}</Text>;
}
export function T({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  const c = useTheme();
  return <Text style={[{ color: c.ink, fontSize: 16, lineHeight: 23 }, style]}>{children}</Text>;
}
export function M({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  const c = useTheme();
  return <Text style={[{ color: c.mute, fontSize: 14, lineHeight: 20 }, style]}>{children}</Text>;
}

type BtnKind = 'primary' | 'secondary' | 'danger' | 'ghost';
export function Btn({ label, onPress, kind = 'secondary', disabled, big, sub, style }: { label: string; onPress: () => void; kind?: BtnKind; disabled?: boolean; big?: boolean; sub?: string; style?: ViewStyle }) {
  const c = useTheme();
  const bg = kind === 'primary' ? c.accent : kind === 'danger' ? c.danger : kind === 'ghost' ? 'transparent' : c.card2;
  const fg = kind === 'primary' || kind === 'danger' ? c.onAccent : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
      style={({ pressed }) => [{
        minHeight: big ? 64 : 48, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: bg, justifyContent: 'center', alignItems: 'center',
        borderWidth: kind === 'ghost' || kind === 'secondary' ? 1 : 0, borderColor: c.line, opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
      }, style]}>
      <Text style={{ color: fg, fontSize: big ? 18 : 16, fontWeight: '700', textAlign: 'center' }}>{label}</Text>
      {sub ? <Text style={{ color: fg, opacity: 0.8, fontSize: 13, textAlign: 'center', marginTop: 2 }}>{sub}</Text> : null}
    </Pressable>
  );
}

export function Chips<V extends string | number>({ options, value, onChange, multi }: { options: { value: V; label: string }[]; value: V | V[] | null; onChange: (v: V) => void; multi?: boolean }) {
  const c = useTheme();
  const on = (v: V) => (multi ? Array.isArray(value) && value.includes(v) : value === v);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(o => (
        <Pressable
          key={String(o.value)}
          accessibilityRole={multi ? 'checkbox' : 'radio'}
          accessibilityState={{ checked: on(o.value) }}
          onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(o.value); }}
          style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: on(o.value) ? c.accent : c.line, backgroundColor: on(o.value) ? c.accent : c.card2 }}>
          <Text style={[{ color: on(o.value) ? c.onAccent : c.ink, fontSize: 15, fontWeight: '600' }, num]}>{multi && on(o.value) ? '✓ ' : ''}{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Field({ label, value, onChangeText, unit, placeholder, keyboard = 'decimal-pad', error, multiline }: {
  label: string; value: string; onChangeText: (s: string) => void; unit?: string; placeholder?: string; keyboard?: 'decimal-pad' | 'number-pad' | 'default'; error?: string | null; multiline?: boolean;
}) {
  const c = useTheme();
  return (
    <View style={{ gap: 4, flexGrow: 1, flexShrink: 1, minWidth: 140 }}>
      <Text style={{ color: c.mute, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: error ? c.danger : c.line, borderRadius: 12, backgroundColor: c.card2, paddingHorizontal: 12 }}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.mute}
          keyboardType={keyboard}
          multiline={multiline}
          style={[{ flex: 1, color: c.ink, fontSize: multiline ? 16 : 22, fontWeight: '700', paddingVertical: 10, minHeight: 48 }, num]}
        />
        {unit ? <Text style={{ color: c.mute, fontSize: 14, marginLeft: 6 }}>{unit}</Text> : null}
      </View>
      {error ? <Text style={{ color: c.danger, fontSize: 13 }}>{error}</Text> : null}
    </View>
  );
}

export function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}>
      <Text style={{ color: c.mute, fontSize: 15, flexShrink: 1 }}>{label}</Text>
      <Text style={[{ color: c.ink, fontSize: strong ? 18 : 16, fontWeight: strong ? '800' : '600', textAlign: 'right' }, num]}>{value}</Text>
    </View>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'danger'; children: React.ReactNode }) {
  const c = useTheme();
  const col = tone === 'danger' ? c.danger : tone === 'warn' ? c.warn : c.accent;
  return (
    <View style={{ borderWidth: 1, borderColor: col, borderRadius: 12, padding: 12, backgroundColor: c.card }}>
      <Text style={{ color: c.ink, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

export function DrugTag({ id, size = 'md' }: { id: CalcDrugId; size?: 'md' | 'lg' }) {
  const d = CALC_DRUGS[id];
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 10, height: size === 'lg' ? 26 : 18, borderRadius: 3, backgroundColor: d.color }} />
      <Text style={{ color: c.ink, fontSize: size === 'lg' ? 20 : 16, fontWeight: '800' }}>{d.name}</Text>
      <Text style={{ color: c.mute, fontSize: 13 }}>{d.brand}</Text>
    </View>
  );
}

export function EvidenceTag({ evidence, status }: { evidence: Evidence; status: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      <Text style={{ color: c.ink, fontSize: 12, fontWeight: '700', borderWidth: 1, borderColor: c.line, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>{EVIDENCE_LABEL[evidence]}</Text>
      {status !== 'reviewed' ? <Text style={{ color: c.warn, fontSize: 12, fontWeight: '700', borderWidth: 1, borderColor: c.warn, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>Pending Clinical Review</Text> : null}
    </View>
  );
}

export function BigNumber({ value, unit, color }: { value: string; unit: string; color?: string }) {
  const c = useTheme();
  return (
    <Text style={[{ color: color ?? c.ink, fontSize: 52, fontWeight: '800', letterSpacing: -1 }, num]} maxFontSizeMultiplier={1.3}>
      {value}<Text style={{ fontSize: 18, fontWeight: '600', color: c.mute }}> {unit}</Text>
    </Text>
  );
}

export function Steps({ step, total, label }: { step: number; total: number; label: string }) {
  const c = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: total }, (_, i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? c.accent : c.line }} />)}
      </View>
      <Text style={{ color: c.mute, fontSize: 13 }}>步驟 {step}／{total}：{label}</Text>
    </View>
  );
}
