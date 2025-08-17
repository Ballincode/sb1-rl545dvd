import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, Bell, X, MessageCircle, UserPlus, Trophy, Calendar, Heart, Check, Bone as XIcon, Zap } from 'lucide-react-native';
import { router, usePathname } from 'expo-router';
import { useNotifications } from '@/hooks/useNotifications';
import { formatNotificationTime, getNotificationColor } from '@/lib/notifications';

interface HeaderProps {
  title: string;
  showSearch?: boolean;
  showNotifications?: boolean;
}


export default function Header({ title, showSearch = false, showNotifications = false }: HeaderProps) {
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'requests'>(
    // Default to requests tab if there are pending requests
    'general'
  );
  const pathname = usePathname();
  const { 
    notifications, 
    connectionRequests,
    unreadCount, 
    loading, 
    markAsRead, 
    markAllAsRead,
    respondToRequest,
    refresh 
  } = useNotifications();

  // Set active tab based on connection requests
  useEffect(() => {
    if (connectionRequests.length > 0 && !pathname.includes('/messages/')) {
      setActiveTab('requests');
    }
  }, [connectionRequests.length, pathname]);

  const renderLogo = (title: string) => {
    if (title === "Ball⚡n") {
      return (
        <View style={styles.logoContainer}>
          <Text style={styles.logoText}>Ball</Text>
          <Zap size={24} color="#00BFFF" fill="#00BFFF" />
          <Text style={styles.logoText}>n</Text>
        </View>
      );
    }
    return <Text style={styles.title}>{title}</Text>;
  };

  const handleSearchPress = () => {
    const searchRoutes: { [key: string]: string } = {
      'Ball⚡n': '/search',
      'My Network': '/search/network',
      'Create Post': '/search',
      'Messages': '/search/messages',
    };
    
    const route = searchRoutes[title] || '/search';
    router.push(route);
  };

  const handleNotificationPress = () => {
    setShowNotificationModal(true);
    // Refresh notifications when opening the modal
    refresh();
  };

  const handleCloseNotifications = () => {
    setShowNotificationModal(false);
    setActiveTab('general'); // Reset to general tab when closing
  };

  const handleMarkAsRead = async (notificationId: string) => {
    await markAsRead(notificationId);
  };

  const handleMarkAllAsRead = async () => {
    await markAllAsRead();
  };

  const handleRespondToRequest = async (requestId: string, response: 'accepted' | 'declined') => {
    try {
      const result = await respondToRequest(requestId, response);
      
      if (result && result.success) {
        // If accepted, refresh to show updated connections
        refresh();
        
        // Show a confirmation message
        Alert.alert(
          response === 'accepted' ? 'Connection Accepted' : 'Connection Declined',
          response === 'accepted' 
            ? 'You are now connected with this user.' 
            : 'You have declined this connection request.',
          [{ text: 'OK' }]
        );
      } else {
        console.error('Failed to respond to request:', result?.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Error responding to request:', error);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'like':
        return <Heart size={20} color="#EF4444" />;
      case 'comment':
        return <MessageCircle size={20} color="#3B82F6" />;
      case 'follow':
        return <UserPlus size={20} color="#10B981" />;
      default:
        return <Bell size={20} color="#6B7280" />;
    }
  };

  const renderNotification = (notification: any) => (
    <TouchableOpacity
      key={notification.id}
      style={[
        styles.notificationItem,
        !notification.read && styles.unreadNotification
      ]}
      onPress={() => {
        handleMarkAsRead(notification.id);
        // Navigate to the actor's profile
        if (notification.actor_id) {
          setShowNotificationModal(false);
          router.push(`/profile/${notification.actor_id}`);
        }
      }}
    >
      <View style={styles.notificationContent}>
        <View style={styles.notificationLeft}>
          <TouchableOpacity
            onPress={() => {
              if (notification.actor_id) {
                setShowNotificationModal(false);
                router.push(`/profile/${notification.actor_id}`);
              }
            }}
            activeOpacity={0.7}
          >
            {notification.actor_avatar_url ? (
              <Image source={{ uri: notification.actor_avatar_url }} style={styles.notificationAvatar} />
            ) : (
              <View style={styles.notificationIconContainer}>
                {getNotificationIcon(notification.type)}
              </View>
            )}
          </TouchableOpacity>
        </View>
        <View style={styles.notificationText}>
          <Text style={[
            styles.notificationMessage,
            !notification.read && styles.unreadMessage
          ]}>
            {notification.message}
          </Text>
          <Text style={styles.notificationTime}>
            {formatNotificationTime(notification.created_at)}
          </Text>
        </View>
        
        {!notification.read && <View style={styles.unreadDot} />}
      </View>
    </TouchableOpacity>
  );

  const renderConnectionRequest = (request: any) => (
    <View key={request.request_id} style={styles.requestItem}>
      <View style={styles.requestContent}>
        <View style={styles.requestLeft}>
          <TouchableOpacity
            onPress={() => {
              if (request.requester_id) {
                setShowNotificationModal(false);
                router.push(`/profile/${request.requester_id}`);
              }
            }}
            activeOpacity={0.7}
          >
            <Image source={{ uri: request.requester_avatar_url }} style={styles.requestAvatar} />
          </TouchableOpacity>
        </View>
        
        <View style={styles.requestInfo}>
          <View style={styles.requestHeader}>
            <Text style={styles.requestName}>{request.requester_name}</Text>
            {request.requester_verified && (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedText}>✓</Text>
              </View>
            )}
          </View>
          <Text style={styles.requestSport}>
            {request.requester_sports && request.requester_sports.length > 0 
              ? request.requester_sports[0] 
              : request.requester_sport || 'N/A'}
          </Text>
          <Text style={styles.requestTime}>
            {formatNotificationTime(request.created_at)}
          </Text>
        </View>
      </View>
      
      <View style={styles.requestActions}>
        <TouchableOpacity 
          style={styles.acceptButton}
          onPress={() => handleRespondToRequest(request.request_id, 'accepted')}
        >
          <Check size={16} color="#FFFFFF" />
          <Text style={styles.acceptButtonText}>Accept</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.declineButton}
          onPress={() => handleRespondToRequest(request.request_id, 'declined')}
        >
          <X size={16} color="#6B7280" />
          <Text style={styles.declineButtonText}>Decline</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          {renderLogo(title)}
          <View style={styles.actions}>
            {showSearch && (
              <TouchableOpacity style={styles.actionButton} onPress={handleSearchPress}>
                <Search size={24} color="#374151" />
              </TouchableOpacity>
            )}
            {showNotifications && (
              <TouchableOpacity style={styles.notificationButton} onPress={handleNotificationPress}>
                <Bell size={24} color="#374151" />
                {unreadCount > 0 && (
                  <View style={styles.notificationBadge}>
                    <Text style={styles.notificationBadgeText}>
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </SafeAreaView>

      <Modal
        visible={showNotificationModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCloseNotifications}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderContent}>
              <Text style={styles.modalTitle}>
                {activeTab === 'general' ? 'Notifications' : 'Connection Requests'}
              </Text>
              {activeTab === 'general' && unreadCount > 0 && (
                <TouchableOpacity 
                  onPress={handleMarkAllAsRead}
                >
                  <Text style={styles.markAllButtonText}>Mark all as read</Text>
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={handleCloseNotifications}>
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          {/* Tab Navigation */}
          <View style={styles.tabNavigation}>
            <TouchableOpacity
              style={[
                styles.tabButton,
                activeTab === 'general' && styles.activeTabButton
              ]}
              onPress={() => setActiveTab('general')}
            >
              <Text style={[
                styles.tabButtonText,
                activeTab === 'general' && styles.activeTabButtonText
              ]}>
                General
              </Text>
              {unreadCount > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>
                    {unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.tabButton,
                activeTab === 'requests' && styles.activeTabButton
              ]}
              onPress={() => setActiveTab('requests')}
            >
              <Text style={[
                styles.tabButtonText,
                activeTab === 'requests' && styles.activeTabButtonText
              ]}>
                Requests
              </Text>
              {connectionRequests.length > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>
                    {connectionRequests.length > 9 ? '9+' : connectionRequests.length}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Tab Content */}
          <ScrollView style={styles.notificationsList} showsVerticalScrollIndicator={false}>
            {activeTab === 'general' ? (
              notifications.length > 0 ? (
                notifications.map(renderNotification)
              ) : (
                <View style={styles.emptyState}>
                  <Bell size={48} color="#D1D5DB" />
                  <Text style={styles.emptyStateTitle}>No notifications</Text>
                  <Text style={styles.emptyStateDescription}>
                    You're all caught up! Check back later for updates.
                  </Text>
                </View>
              )
            ) : (
              connectionRequests.length > 0 ? (
                connectionRequests.map(renderConnectionRequest)
              ) : (
                <View style={styles.emptyState}>
                  <UserPlus size={48} color="#D1D5DB" />
                  <Text style={styles.emptyStateTitle}>No connection requests</Text>
                  <Text style={styles.emptyStateDescription}>
                    When people want to connect with you, their requests will appear here.
                  </Text>
                </View>
              )
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#3B82F6',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#3B82F6',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    padding: 8,
    marginLeft: 8,
  },
  notificationButton: {
    padding: 8,
    marginLeft: 8,
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  notificationBadgeText: {
    fontSize: 11,
    fontFamily: 'Inter-Bold',
    color: '#FFFFFF',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalHeaderContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: '#111827',
  },
  markAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
  },
  markAllButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  closeButton: {
    padding: 8,
    marginLeft: 16,
  },
  tabNavigation: {
    flexDirection: 'row',
    backgroundColor: '#F9FAFB',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    gap: 8,
  },
  activeTabButton: {
    borderBottomColor: '#3B82F6',
    backgroundColor: '#FFFFFF',
  },
  tabButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  activeTabButtonText: {
    color: '#3B82F6',
    fontFamily: 'Inter-SemiBold',
  },
  tabBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  tabBadgeText: {
    fontSize: 11,
    fontFamily: 'Inter-Bold',
    color: '#FFFFFF',
  },
  notificationsList: {
    flex: 1,
  },
  notificationItem: {
    backgroundColor: '#FFFFFF',
    marginBottom: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  unreadNotification: {
    backgroundColor: '#F8FAFC',
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  notificationLeft: {
    marginRight: 12,
  },
  notificationAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  notificationIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationText: {
    flex: 1,
  },
  notificationMessage: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#374151',
    marginBottom: 4,
  },
  unreadMessage: {
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  notificationTime: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
    marginLeft: 8,
    marginTop: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
    paddingHorizontal: 40,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  // Connection Request Styles
  requestItem: {
    backgroundColor: '#FFFFFF',
    marginBottom: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  requestContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  requestLeft: {
    marginRight: 12,
  },
  requestAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  requestInfo: {
    flex: 1,
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  requestName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  requestSport: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 4,
  },
  requestTime: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
  },
  verifiedBadge: {
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 12,
  },
  acceptButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  acceptButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  declineButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  declineButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#6B7280',
  },
});