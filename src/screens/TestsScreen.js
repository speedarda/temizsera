import React, { useMemo } from 'react';
import { View } from 'react-native';
import * as api from '../api';
import useAsync from '../useAsync';
import { C, T } from '../theme';
import { Screen, Header, AssistantButton, Txt, Loading, ErrorBox, Empty, Card, SectionTitle } from '../components/ui';
import TestRow from '../components/TestRow';

export default function TestsScreen({ nav }) {
  const tests = useAsync(() => Promise.all([api.getTests(), api.getFarmers()]), [nav.refreshKey]);

  const { pending, decided, names } = useMemo(() => {
    const [list = [], farmers = []] = tests.data || [];
    const names = Object.fromEntries(farmers.map((f) => [f.id, f.name]));
    return {
      names,
      pending: list.filter((t) => !t.decision),
      decided: list
        .filter((t) => t.decision)
        .sort((a, b) => b.decision.decided_at.localeCompare(a.decision.decided_at)),
    };
  }, [tests.data]);

  return (
    <Screen>
      <Header title="Testler" subtitle="Kalıntı analizi ve karar" right={<AssistantButton onPress={() => nav.push('assistant', { context: { screen: 'Testler' } })} />} />

      {tests.error ? (
        <ErrorBox error={tests.error} onRetry={tests.reload} />
      ) : !tests.data ? (
        <Loading />
      ) : (
        <>
          <SectionTitle
            right={<Txt style={[T.label, { color: C.muted }]}>{pending.length} test</Txt>}
          >
            Karar bekleyen
          </SectionTitle>
          {pending.length === 0 ? (
            <Card>
              <Empty title="Karar bekleyen test yok" text="Yeni laboratuvar sonucu gelince burada görünür." />
            </Card>
          ) : (
            <View style={{ gap: 10 }}>
              {pending.map((t) => (
                <TestRow key={t.id} test={t} farmerName={names[t.farmer_id]} onPress={() => nav.push('test', { id: t.id })} />
              ))}
            </View>
          )}

          <SectionTitle right={<Txt style={[T.label, { color: C.muted }]}>{decided.length} test</Txt>}>
            Karar verilen
          </SectionTitle>
          <View style={{ gap: 10 }}>
            {decided.map((t) => (
              <TestRow key={t.id} test={t} farmerName={names[t.farmer_id]} onPress={() => nav.push('test', { id: t.id })} />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
