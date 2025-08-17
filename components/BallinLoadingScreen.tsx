import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Zap } from 'lucide-react-native';

interface BallinLoadingScreenProps {
  message?: string;
}

export default function BallinLoadingScreen({ message = 'Loading...' }: BallinLoadingScreenProps) {
  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <View style={styles.logoTextContainer}>
          <Text style={styles.logoText}>Ball</Text>
          <Zap size={48} color="#00BFFF" fill="#00BFFF" />
          <Text style={styles.logoText}>n</Text>
        </View>
        <Text style={styles.tagline}>The Professional Network for Sports</Text>
      </View>
      
      <View style={styles.loadingIndicator}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 60,
  },
  logoTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  logoText: {
    fontSize: 48,
    fontFamily: 'Inter-Bold',
    color: '#FFFFFF',
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#E0E7FF',
    textAlign: 'center',
  },
  loadingIndicator: {
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#FFFFFF',
    textAlign: 'center',
  },
});