import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Colors } from '../constants/colors';
import { getDatabase } from '../database/database';

export default function RootLayout() {
  useEffect(() => {
    getDatabase().catch((err) => {
      console.error('Napaka pri inicializaciji SQLite baze:', err);
    });
  }, []);

  return (
    <>
      <StatusBar style="light" backgroundColor={Colors.navy} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: Colors.navy },
          headerTintColor: Colors.white,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: Colors.grayLight },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'MoneyTrack' }} />
      </Stack>
    </>
  );
}
