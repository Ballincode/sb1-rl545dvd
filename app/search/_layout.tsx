import { Stack } from 'expo-router';

export default function SearchLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="network" />
      <Stack.Screen name="jobs" />
      <Stack.Screen name="messages" />
    </Stack>
  );
}