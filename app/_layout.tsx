import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFrameworkReady } from '@/hooks/useFrameworkReady'; 
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { SplashScreen, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Session } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useFrameworkReady();
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasInitialized, setHasInitialized] = useState(false);
  
  const [fontsLoaded, fontError] = useFonts({
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
  });

  useEffect(() => {
    let subscription: any;
    
    // Get initial session
    const getInitialSession = async () => {
      try {
        // Only run initialization once
        if (!hasInitialized) {
          setHasInitialized(true);
          setSession(null);
          setIsLoading(false);
          return;
        }

        // Check if Supabase is configured
        if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
          console.warn('Supabase not configured - skipping auth');
          setSession(null);
          setIsLoading(false);
          return;
        }

        // Add timeout to prevent hanging
        const sessionPromise = supabase.auth.getSession();
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Session timeout')), 10000)
        );
        
        const { data: { session }, error } = await Promise.race([
          sessionPromise,
          timeoutPromise
        ]) as any;
        
        if (error) {
          if (error.message?.includes('Failed to fetch') || 
              error.message?.includes('Network request failed') ||
              error.message?.includes('Session timeout')) {
            console.warn('Network error getting initial session, continuing without auth:', error.message);
          } else {
            console.warn('Error getting initial session:', error.message);
          }
          setSession(null);
        } else {
          console.log('Initial session:', session ? 'authenticated' : 'not authenticated');
          setSession(session);
        }
      } catch (error) {
        console.warn('Failed to get initial session (possibly offline):', error instanceof Error ? error.message : 'Unknown error');
      } finally {
        setIsLoading(false);
      }
    };

    getInitialSession();

    if (process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
      try {
        const {
          data: { subscription: authSubscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
          console.log('Auth state change:', event, session ? 'authenticated' : 'not authenticated');
          
          setSession(session);

          // Handle sign out - redirect to landing page
          if (event === 'SIGNED_OUT') {
            console.log('User signed out, redirecting to landing page');
            router.replace('/');
          }
          
          // Handle sign in - redirect to main app if not already there
          if (event === 'SIGNED_IN' && session) {
            console.log('User signed in, checking current route');
            router.replace('/(tabs)');
          }
        });
        
        subscription = authSubscription;
      } catch (error) {
        console.warn('Failed to set up auth listener:', error instanceof Error ? error.message : 'Unknown error');
      }
    }

    return () => {
      if (subscription) {
        try {
          console.log('Cleaning up auth subscription');
          subscription.unsubscribe();
        } catch (error) {
          console.warn('Error cleaning up auth subscription:', error);
        }
      }
    };
  }, [hasInitialized]);

  useEffect(() => {
    if ((fontsLoaded || fontError) && !isLoading) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, isLoading]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  if (isLoading) {
    return null;
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="auth/signin" options={{ headerShown: false }} />
        <Stack.Screen name="auth/signup" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}