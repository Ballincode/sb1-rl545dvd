import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Heart, MessageCircle, UserPlus, Bell } from 'lucide-react-native';
import { Notification, formatNotificationTime } from '@/lib/notifications';

interface NotificationItemProps {
  notification: Notification;
  onPress: () => void;
  onMarkAsRead?: () => void;
}

export default function NotificationItem({ notification, onPress, onMarkAsRead }: NotificationItemProps) {
  const getNotificationIcon = () => {
    switch (notification.type) {
      case 'like':
        return <Heart size={20} color="#EF4444" fill="#EF4444" />;
      case 'comment':
        return <MessageCircle size={20} color="#3B82F6" />;
      case 'follow':
        return <UserPlus size={20} color="#10B981" />;
      default:
        return <Bell size={20} color="#6B7280" />;
    }
  };

  const getNotificationBackground = () => {
    if (!notification.read) {
      switch (notification.type) {
        case 'like':
          return '#FEF2F2';
        case 'comment':
          return '#EFF6FF';
        case 'follow':
          return '#F0FDF4';
        default:
          return '#F8FAFC';
      }
    }
    return '#FFFFFF';
  };

  const getBorderColor = () => {
    if (!notification.read) {
      switch (notification.type) {
        case 'like':
          return '#FECACA';
        case 'comment':
          return '#BFDBFE';
        case 'follow':
          return '#BBF7D0';
        default:
          return '#E2E8F0';
      }
    }
    return 'transparent';
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        { 
          backgroundColor: getNotificationBackground(),
          borderLeftColor: getBorderColor(),
          borderLeftWidth: notification.read ? 0 : 4,
        }
      ]}
      onPress={() => {
        if (!notification.read && onMarkAsRead) {
          onMarkAsRead();
        }
        onPress();
      }}
      activeOpacity={0.7}
    >
      <View style={styles.content}>
        <View style={styles.leftSection}>
          {notification.actor_avatar_url ? (
            <View style={styles.avatarContainer}>
              <Image source={{ uri: notification.actor_avatar_url }} style={styles.avatar} />
              <View style={styles.iconBadge}>
                {getNotificationIcon()}
              </View>
            </View>
          ) : (
            <View style={styles.iconContainer}>
              {getNotificationIcon()}
            </View>
          )}
        </View>
        
        <View style={styles.textSection}>
          <Text style={[
            styles.message,
            !notification.read && styles.unreadMessage
          ]}>
            {notification.message}
          </Text>
          
          <View style={styles.metaInfo}>
            <Text style={styles.time}>
              {formatNotificationTime(notification.created_at)}
            </Text>
            {notification.actor_position && (
              <>
                <Text style={styles.separator}>•</Text>
                <Text style={styles.sport}>{notification.actor_position}</Text>
              </>
            )}
          </View>
        </View>
        
        {!notification.read && (
          <View style={styles.unreadIndicator} />
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    marginBottom: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  leftSection: {
    marginRight: 12,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  iconBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textSection: {
    flex: 1,
  },
  message: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    lineHeight: 22,
    marginBottom: 6,
  },
  unreadMessage: {
    fontFamily: 'Inter-Medium',
    color: '#111827',
  },
  metaInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  time: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
  },
  separator: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#D1D5DB',
    marginHorizontal: 6,
  },
  sport: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  unreadIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
    marginLeft: 8,
    marginTop: 8,
  },
});