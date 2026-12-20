import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Platform, BackHandler, useWindowDimensions, StyleSheet, KeyboardAvoidingView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';

import * as api from './src/api';
import { C } from './src/theme';
import TabBar from './src/components/TabBar';
import FarmersScreen from './src/screens/FarmersScreen';
import FarmerDetailScreen from './src/screens/FarmerDetailScreen';
import NewFarmerScreen from './src/screens/NewFarmerScreen';
import PesticidesScreen from './src/screens/PesticidesScreen';
import TestsScreen from './src/screens/TestsScreen';
import TestDetailScreen from './src/screens/TestDetailScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import AssistantScreen from './src/screens/AssistantScreen';

const TAB_ROOTS = {
  farmers: FarmersScreen,
  pesticides: PesticidesScreen,
  new: NewFarmerScreen,
  tests: TestsScreen,
  reports: ReportsScreen,
};
const ROUTES = { farmer: FarmerDetailScreen, test: TestDetailScreen, assistant: AssistantScreen };

function Shell() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('farmers');
  const [stack, setStack] = useState([]); // sekme kökünün üstüne itilen ekranlar
  const [selectedFarmerId, setSelectedFarmerId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [newKey, setNewKey] = useState(0);

  useEffect(() => {
    api.getTests({ status: 'pending' }).then((l) => setPendingCount(l.length), () => {});
  }, [refreshKey]);

  const goTab = useCallback((key, opts = {}) => {
    if (opts.farmerId) setSelectedFarmerId(opts.farmerId);
    if (key === 'new') setNewKey((k) => k + 1); // her açılışta boş form
    setTab(key);
    setStack([]);
  }, []);

  const back = useCallback(() => {
    let handled = false;
    setStack((s) => {
      if (s.length) {
        handled = true;
        return s.slice(0, -1);
      }
      return s;
    });
    return handled;
  }, []);

  const nav = useMemo(
    () => ({
      push: (name, params) => setStack((s) => [...s, { name, params }]),
      back: () => setStack((s) => s.slice(0, -1)),
      tab: goTab,
      bump: () => setRefreshKey((k) => k + 1),
      replaceWithFarmer: (id) => {
        setTab('farmers');
        setStack([{ name: 'farmer', params: { id } }]);
      },
      refreshKey,
      selectedFarmerId,
      setSelectedFarmerId,
    }),
    [goTab, refreshKey, selectedFarmerId]
  );

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length) {
        back();
        return true;
      }
      if (tab !== 'farmers') {
        goTab('farmers');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, back, goTab]);

  const top = stack[stack.length - 1];
  const Comp = top ? ROUTES[top.name] : TAB_ROOTS[tab];
  const key = top ? `${top.name}-${top.params?.id}-${stack.length}` : tab === 'new' ? `new-${newKey}` : tab;

  return (
    <View style={[styles.fill, { paddingTop: insets.top + 8 }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Comp key={key} nav={nav} params={top?.params} />
      </KeyboardAvoidingView>
      <TabBar active={tab} onChange={goTab} bottomInset={insets.bottom} pendingCount={pendingCount} />
    </View>
  );
}

export default function App() {
  const [loaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  const { width, height } = useWindowDimensions();
  const framed = Platform.OS === 'web' && width >= 600;

  if (!loaded) return <View style={[styles.fill, { backgroundColor: C.bg }]} />;

  const app = (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={[styles.fill, { backgroundColor: C.bg }]}>
        <Shell />
      </View>
    </SafeAreaProvider>
  );

  if (!framed) return app;

  // Web'de geniş ekranda 390×844 telefon çerçevesi (jüri demosu için)
  return (
    <View style={styles.webBg}>
      <View style={[styles.phone, { height: Math.min(844, height - 32) }]}>{app}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  webBg: { flex: 1, backgroundColor: '#070806', alignItems: 'center', justifyContent: 'center' },
  phone: {
    width: 390,
    borderRadius: 44,
    overflow: 'hidden',
    borderWidth: 8,
    borderColor: '#1E211D',
    backgroundColor: C.bg,
  },
});
