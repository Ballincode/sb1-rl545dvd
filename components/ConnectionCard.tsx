import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { UserPlus, MessageCircle, MapPin, Users, Award, Building } from 'lucide-react-native';
import * as Notifications from '@/lib/notifications';
import { router } from 'expo-router';
import { getConversationBetweenUsers, createConversation, checkConversationUnread } from '@/lib/messaging';

interface ConnectionCardProps {
  user: {
    id: string;
    name: string;
    sport: string;
    position: string;
    avatar: string;
    mutualConnections: number;
    location: string;
    verified?: boolean;
  };
  onPress?: () => void;
}

export default function ConnectionCard({ user, onPress }: ConnectionCardProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [isRequested, setIsRequested] = useState(false);
  const [isRequester, setIsRequester] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);

  // Check if there's already a connection request
  React.useEffect(() => {
    const checkConnectionStatus = async () => {
      try {
        const status = await Notifications.getConnectionRequestStatus(user.id);
        console.log('Connection status:', status);
        
        if (status.request_status === 'connected') {
          setIsConnected(true);
          setIsRequested(false);
        } else if (status.request_exists && status.request_status === 'pending') {
          setIsRequested(true);
          setIsRequester(status.is_requester);
        } else {
          setIsRequested(false);
          setIsConnected(false);
        }
      } catch (error) {
        console.error('Error checking connection status:', error);
      }
    };
    
    checkConnectionStatus();
    
    // Subscribe to connection request updates
    const subscription = Notifications.subscribeToConnectionRequests((updatedRequest) => {
      console.log('Connection request updated:', updatedRequest);
      
      // Check if this update is relevant to this user
      if (updatedRequest.requester_id === user.id || updatedRequest.recipient_id === user.id) {
        checkConnectionStatus();
      }
    });
    
    return () => {
      subscription.unsubscribe();
    };
  }, [user.id]);
  
  // Check for unread messages when connected
  React.useEffect(() => {
    if (isConnected) {
      const checkUnread = async () => {
        try {
          const conversationId = await getConversationBetweenUsers(user.id);
          if (conversationId) {
            const hasUnread = await checkConversationUnread(conversationId);
            setHasUnreadMessages(hasUnread);
          }
        } catch (error) {
          console.error('Error checking unread messages:', error);
        }
      };
      
      checkUnread();
    }
  }, [isConnected, user.id]);

  const handleCardPress = () => {
    // Navigate to user's profile
    router.push(`/profile/${user.id}`);
  };
  const handleConnect = (e: any) => {
    e.stopPropagation(); // Prevent triggering onPress
    if (isRequested && isRequester) {
      // If user has sent a request, allow them to cancel it
      cancelRequest();
    } else {
      // Otherwise, send a new request
      sendRequest();
    }
  };
  
  const handleMessage = async (e: any) => {
    e.stopPropagation(); // Prevent triggering onPress
    
    try {
      // First check if a conversation already exists
      const conversationId = await getConversationBetweenUsers(user.id);
      
      if (conversationId) {
        // Navigate to existing conversation
        router.push(`/messages/${conversationId}`);
      } else {
        // Create a new conversation
        const newConversationId = await createConversation(user.id);
        router.push(`/messages/${newConversationId}`);
      }
    } catch (error) {
      console.error('Error navigating to message:', error);
      Alert.alert('Error', 'Could not open conversation. Please try again.');
    }
  };

  const sendRequest = async () => {
    try {
      setIsLoading(true);
      console.log('Sending connection request to:', user.id);
      const result = await Notifications.sendConnectionRequest(user.id);
      console.log('Connection request result:', result);
      
      if (result.success || result.isDuplicate) {
        setIsRequested(true);
        setIsRequester(true);
        
        if (result.isDuplicate) {
          console.log('Connection request already exists');
        } else {
          console.log('Connection request sent successfully');
        }
      } else if (result.isDuplicate) {
        // If it's a duplicate, update the UI to reflect that a request already exists
        setIsRequested(true);
        console.log('Connection request already exists for user:', user.id);
      } else {
        console.error('Failed to send connection request:', result.error);
      }
    } catch (error) {
      console.error('Error sending connection request:', error);
      // Still set as requested if the error indicates a duplicate
      if (error instanceof Error && 
          error.message && 
          (error.message.includes('Connection request already exists') || 
           error.message.includes('duplicate key value'))) {
        setIsRequested(true);
        console.log('Setting requested state due to duplicate error');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const cancelRequest = async () => {
    try {
      setIsLoading(true);
      console.log('Canceling connection request to:', user.id);
      const result = await Notifications.cancelConnectionRequest(user.id);
      
      if (result.success) {
        setIsRequested(false);
        setIsRequester(false);
        console.log('Connection request canceled successfully');
      } else {
        console.error('Failed to cancel connection request:', result.error);
      }
    } catch (error) {
      console.error('Error canceling connection request:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <TouchableOpacity style={styles.container} onPress={handleCardPress} activeOpacity={0.7}>
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <Image source={{ uri: user.avatar }} style={styles.avatar} />
          {user.verified && (
            <View style={styles.verifiedBadge}>
              <Award size={12} color="#FFFFFF" />
            </View>
          )}
        </View>
        
        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{user.name}</Text>
            {user.verified && (
              <View style={styles.verifiedIndicator}>
                <Text style={styles.verifiedText}>✓</Text>
              </View>
            )}
          </View>
          <Text style={styles.sport}>{user.sport}</Text>
          <View style={styles.positionContainer}>
            <Building size={14} color="#6B7280" style={{marginRight: 4}} />
            <Text style={styles.position}>{user.position}</Text>
          </View>
        </View>
      </View>

      <View style={styles.details}>
        <View style={styles.detailItem}>
          <MapPin size={14} color="#6B7280" />
          <Text style={styles.detailText}>{user.location}</Text>
        </View>
        
        <View style={styles.detailItem}>
          <Users size={14} color="#6B7280" />
          <Text style={styles.detailText}>{user.mutualConnections} mutual connections</Text>
        </View>
      </View>
      
      <View style={styles.actions}>
        {isConnected ? (
          <TouchableOpacity style={styles.messageButton} onPress={handleMessage}>
            <MessageCircle size={16} color="#3B82F6" />
            {hasUnreadMessages && <View style={styles.unreadDot} />}
            <Text style={styles.messageButtonText}>Message</Text>
          </TouchableOpacity>
        ) : isRequested ? (
          <TouchableOpacity 
            style={[
              styles.requestedButton,
              isRequester && styles.requestedButtonClickable
            ]}
            disabled={isLoading || !isRequester}
            onPress={handleConnect}
          >
            <Text style={styles.requestedButtonText}>
              {isLoading ? 'Canceling...' : isRequester ? 'Requested' : 'Respond'}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity 
            style={[styles.connectButton, isLoading && styles.connectButtonDisabled]} 
            onPress={handleConnect}
            disabled={isLoading}
          >
            <UserPlus size={16} color="#FFFFFF" />
            <Text style={styles.connectButtonText}>
              {isLoading ? 'Sending...' : 'Connect'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  verifiedIndicator: {
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: 'Inter-Bold',
  },
  sport: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
    marginBottom: 2,
  },
  positionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  position: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  details: {
    marginBottom: 20,
    gap: 8,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  unreadDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1E40AF',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius:  12,
    gap: 8,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  connectButtonDisabled: {
    opacity: 0.7,
    backgroundColor: '#93C5FD',
  },
  connectButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  messageButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  requestedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  requestedButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  requestedButtonClickable: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
});