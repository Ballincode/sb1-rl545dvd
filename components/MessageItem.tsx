import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';

interface MessageItemProps {
  conversation: {
    id: string;
    name: string;
    avatar: string;
    lastMessage: string;
    time: string;
    unread: boolean;
    online: boolean;
  };
  onPress: () => void;
}

export default function MessageItem({ conversation, onPress }: MessageItemProps) {
  const handleNamePress = () => {
    if (conversation.other_user_id) {
      router.push(`/profile/${conversation.other_user_id}`);
    }
  };

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <View style={styles.avatarContainer}>
        <Image source={{ uri: conversation.avatar }} style={styles.avatar} />
        {conversation.online && <View style={styles.onlineIndicator} />}
      </View>
      
      <View style={styles.messageInfo}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleNamePress} activeOpacity={0.7}>
            <Text style={[styles.name, conversation.unread && styles.unreadName]}>
              {conversation.name}
            </Text>
          </TouchableOpacity>
          <Text style={styles.time}>{conversation.time}</Text>
        </View>
        
        <Text 
          style={[styles.lastMessage, conversation.unread && styles.unreadMessage]} 
          numberOfLines={2}
        >
          {conversation.lastMessage}
        </Text>
      </View>
      
      {conversation.unread && <View style={styles.unreadDot} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  messageInfo: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#111827',
  },
  unreadName: {
    fontFamily: 'Inter-SemiBold',
  },
  time: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  lastMessage: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    lineHeight: 18,
  },
  unreadMessage: {
    color: '#374151',
    fontFamily: 'Inter-Medium',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1E40AF',
    marginLeft: 8,
  },
});