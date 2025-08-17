import { Tabs } from 'expo-router';
import { Users, Plus, MessageCircle, User } from 'lucide-react-native';
import HomeIconComponent from '@/components/HomeIconComponent';
import { Platform, View } from 'react-native';
import { useState, useEffect } from 'react';
import { getUnreadMessageCount } from '@/lib/messaging';

export default function TabLayout() {
  const [unreadMessages, setUnreadMessages] = useState(0);
  
  // Check for unread messages
  useEffect(() => {
    const checkUnreadMessages = async () => {
      try {
        const count = await getUnreadMessageCount();
        setUnreadMessages(count);
      } catch (error) {
        // Silently handle errors to prevent UI disruption
        console.warn('Error checking unread messages:', error);
        setUnreadMessages(0);
      }
    };
    
    // Check initially
    checkUnreadMessages();
    
    // Set up interval to check periodically
    const interval = setInterval(checkUnreadMessages, 30000); // Check every 30 seconds
    
    return () => clearInterval(interval);
  }, []);
  
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#3B82F6', // Light blue
        tabBarInactiveTintColor: '#6B7280',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E5E7EB',
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
          height: Platform.OS === 'ios' ? 88 : 64,
        },
        tabBarLabelStyle: {
          fontFamily: 'Inter-Medium',
          fontSize: 12,
          marginTop: 4,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: '',
          tabBarIcon: ({ size, color }) => (
            <HomeIconComponent size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="network"
        options={{
          title: '',
          tabBarIcon: ({ size, color }) => (
            <Users size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="posts"
        options={{
          title: '',
          tabBarIcon: ({ size, color }) => (
            <Plus size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: '',
          tabBarIcon: ({ size, color }) => (
            <View style={{ position: 'relative' }}>
              <MessageCircle size={size} color={color} />
              {unreadMessages > 0 && (
                <View style={{
                  position: 'absolute',
                  top: 0,
                  right: -6,
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: '#1E40AF',
                  borderWidth: 1,
                  borderColor: '#FFFFFF',
                }}/>
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: '',
          tabBarIcon: ({ size, color }) => (
            <User size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="messages/[id]"
        options={{
          href: null, // This hides the screen from the tab bar
        }}
      />
    </Tabs>
  );
}