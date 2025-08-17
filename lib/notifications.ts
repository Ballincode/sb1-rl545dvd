import { supabase } from './supabase';
import { getCurrentUser } from './supabase';
import { isSupabaseConfigured } from './supabase';
import { RealtimeChannel } from '@supabase/supabase-js';
import { Alert } from 'react-native';

export interface Notification {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'mention';
  entity_type: 'post' | 'comment' | 'profile';
  entity_id: string;
  message: string;
  read: boolean;
  created_at: string;
  actor_id: string;
  actor_name: string;
  actor_avatar_url: string;
  actor_sports: string[];
  actor_position: string;
  actor_verified: boolean;
}

export interface NotificationSummary {
  total: number;
  unread: number;
  types: {
    likes: number;
    comments: number;
    follows: number;
    mentions: number;
  };
}

// Subscribe to connection request updates
export const subscribeToConnectionRequests = (
  onRequestUpdate: (request: any) => void
): RealtimeChannel => {
  const subscription = supabase
    .channel('connection_requests_channel')
    .on(
      'postgres_changes',
      {
        event: '*', // Listen for all events (INSERT, UPDATE, DELETE)
        schema: 'public',
        table: 'connection_requests',
      },
      async (payload) => {
        console.log('Connection request change detected:', payload);
        
        // Get the current user to check if this update is relevant
        const currentUser = await getCurrentUser();
        if (!currentUser) return;
        
        // Check if this update involves the current user
        const isRelevant = 
          (payload.new?.requester_id === currentUser.id || payload.new?.recipient_id === currentUser.id) ||
          (payload.old?.requester_id === currentUser.id || payload.old?.recipient_id === currentUser.id);
        
        if (isRelevant) {
          // For INSERT or UPDATE events
          if (payload.new) {
            onRequestUpdate(payload.new);
          }
          // For DELETE events
          else if (payload.old) {
            onRequestUpdate(payload.old);
          }
        }
      }
    )
    .subscribe();

  return subscription;
};

// Get user notifications with pagination
export const getUserNotifications = async (
  limit = 50,
  offset = 0
): Promise<Notification[]> => {
  try {
    // Check if Supabase is configured
    if (!isSupabaseConfigured()) {
      console.warn('Supabase not configured - returning empty notifications');
      return [];
    }

    const user = await getCurrentUser();
    if (!user) {
      return [];
    }
    
    console.log('getUserNotifications: Fetching notifications for user:', user.id);
    
    // Query notifications with actor profile information
    const { data, error } = await supabase
      .from('notifications')
      .select(`
        *,
        actor:actor_id (
          id,
          name,
          avatar_url,
          sports,
          verified,
          position
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching notifications:', error);
      // Check if it's a network/connection error
      if (error.message?.includes('Failed to fetch') || 
          error.message?.includes('Network request failed') ||
          error.code === 'PGRST301' || 
          error.code === 'PGRST116') {
        console.warn('Database connection failed for notifications, returning empty array');
        return [];
      }
      console.warn('Database error fetching notifications, returning empty array:', error.message);
      return [];
    }

    console.log('getUserNotifications: Raw notifications from database:', data?.length || 0);
    if (data && data.length > 0) {
      console.log('getUserNotifications: First notification:', data[0]);
    }

    // Transform the data to match the Notification interface
    const transformedNotifications = (data || []).map(notification => ({
      id: notification.id,
      type: notification.type,
      entity_type: notification.entity_type,
      entity_id: notification.entity_id,
      message: notification.message,
      read: notification.read,
      created_at: notification.created_at,
      actor_id: notification.actor_id,
      actor_name: notification.actor?.name || 'Unknown User',
      actor_avatar_url: notification.actor?.avatar_url || 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
      actor_sports: notification.actor?.sports || [],
      actor_position: notification.actor?.position || '',
      actor_verified: notification.actor?.verified || false,
    }));

    console.log('getUserNotifications: Transformed notifications:', transformedNotifications.length);
    return transformedNotifications;
  } catch (error) {
    console.error('Error in getUserNotifications:', error);
    // Return empty array instead of throwing to prevent app crashes
    return [];
  }
};

// Get unread notification count
export const getUnreadNotificationCount = async (): Promise<number> => {
  try {
    // Check if Supabase is configured
    if (!isSupabaseConfigured()) {
      return 0;
    }

    const user = await getCurrentUser();
    if (!user) {
      return 0;
    }
    
    // Direct query to count unread notifications
    const { count, error } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('read', false);

    if (error) {
      console.error('Error fetching unread count:', error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('Error in getUnreadNotificationCount:', error);
    return 0;
  }
};

// Mark a specific notification as read
export const markNotificationAsRead = async (notificationId: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', notificationId);

    if (error) {
      console.error('Error marking notification as read:', error);
      throw new Error('Failed to mark notification as read');
    }

    return true;
  } catch (error) {
    console.error('Error in markNotificationAsRead:', error);
    throw error;
  }
};

// Mark all notifications as read
export const markAllNotificationsAsRead = async (): Promise<number> => {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return 0;
    }

    const { count, error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', user.id)
      .eq('read', false)
      .select('id', { count: 'exact', head: true });

    if (error) {
      console.error('Error marking all notifications as read:', error);
      throw new Error('Failed to mark all notifications as read');
    }

    return count || 0;
  } catch (error) {
    console.error('Error in markAllNotificationsAsRead:', error);
    throw error;
  }
};

// Get notification summary
export const getNotificationSummary = async (): Promise<NotificationSummary> => {
  try {
    const notifications = await getUserNotifications(100, 0); // Get recent notifications for summary
    
    const summary: NotificationSummary = {
      total: notifications.length,
      unread: notifications.filter(n => !n.read).length,
      types: {
        likes: notifications.filter(n => n.type === 'like').length,
        comments: notifications.filter(n => n.type === 'comment').length,
        follows: notifications.filter(n => n.type === 'follow').length,
        mentions: notifications.filter(n => n.type === 'mention').length,
      },
    };

    return summary;
  } catch (error) {
    console.error('Error in getNotificationSummary:', error);
    return {
      total: 0,
      unread: 0,
      types: { likes: 0, comments: 0, follows: 0, mentions: 0 },
    };
  }
};

// Get pending connection requests
export const getPendingConnectionRequests = async (): Promise<any[]> => {
  try {
    // Check if Supabase is configured
    if (!isSupabaseConfigured()) {
      return [];
    }

    const user = await getCurrentUser();
    if (!user) return [];
    
    const { data, error } = await supabase
      .from('connection_requests')
      .select(`
        id,
        requester_id,
        recipient_id,
        status,
        created_at,
        updated_at,
        requester:requester_id (
          id,
          name,
          avatar_url,
          sports,
          verified,
          position
        )
      `)
      .eq('recipient_id', user.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching connection requests:', error);
      // Return empty array instead of throwing to prevent app crashes
      return [];
    }

    // Transform the data to match the expected format
    const transformedData = (data || []).map(request => ({
      request_id: request.id,
      requester_id: request.requester_id,
      recipient_id: request.recipient_id,
      status: request.status,
      created_at: request.created_at,
      updated_at: request.updated_at,
      requester_name: request.requester?.name || 'Unknown User',
      requester_avatar_url: request.requester?.avatar_url || 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
      requester_sports: request.requester?.sports || [],
      requester_verified: request.requester?.verified || false,
      requester_sport: request.requester?.position || 'N/A'
    }));

    return transformedData;
  } catch (error) {
    console.error('Error in getPendingConnectionRequests:', error);
    return [];
  }
};

// Send a connection request
export const sendConnectionRequest = async (recipientId: string): Promise<{
  success: boolean,
  isDuplicate: boolean,
  requestId?: string | null,
  error?: string,
  message?: string
}> => {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return {
        success: false,
        isDuplicate: false,
        error: 'User not authenticated'
      };
    }
    
    console.log('Sending connection request to:', recipientId);
    
    // First check if a connection request already exists
    const status = await getConnectionRequestStatus(recipientId);
    console.log('Current connection status:', status);
    
    if (status.request_exists && status.request_status === 'pending') {
      console.log('Connection request already exists');
      return {
        success: true,
        isDuplicate: true,
        requestId: status.request_id,
        message: 'Connection request already exists'
      };
    }
    
    // If no existing request, send a new one
    const { data, error } = await supabase
      .rpc('send_connection_request', {
        recipient_user_id: recipientId,
      });

    if (error) {
      // Check if this is a duplicate key error (connection request already exists)
      if (error.code === '23505' && error.message.includes('notifications_user_id_actor_id_type_entity_type_entity_id_key')) {
        console.log('Duplicate notification for connection request to user:', recipientId);
        return {
          success: true, // Mark as success so UI shows "Requested"
          isDuplicate: true,
          error: 'Connection request already sent',
          message: 'Connection request already exists'
        };
      }
      
      // Check if the error message indicates a connection request already exists
      if (error.message && error.message.includes('Connection request already exists')) {
        console.log('Connection request already exists for user:', recipientId);
        return {
          success: true, // Mark as success so UI shows "Requested"
          isDuplicate: true,
          error: 'Connection request already sent',
          message: 'Connection request already exists'
        };
      }
      
      console.error('Error sending connection request:', error);
      return {
        success: false,
        isDuplicate: false,
        error: 'Failed to send connection request'
      };
    }

    return {
      success: true,
      isDuplicate: false,
      requestId: data,
      message: 'Connection request sent successfully'
    };
  } catch (error) {
    console.error('Error in sendConnectionRequest:', error);
    return {
      success: false,
      isDuplicate: false,
      error: error instanceof Error ? error.message : 'Failed to send connection request'
    };
  }
};

// Cancel/unsend a connection request
export const cancelConnectionRequest = async (recipientId: string): Promise<{
  success: boolean,
  error?: string,
  message?: string
}> => {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return {
        success: false,
        error: 'User not authenticated'
      };
    }
    
    console.log('Canceling connection request to:', recipientId);
    
    // Delete the connection request
    const { error } = await supabase
      .from('connection_requests')
      .delete()
      .eq('requester_id', currentUser.id)
      .eq('recipient_id', recipientId)
      .eq('status', 'pending');

    if (error) {
      console.error('Error canceling connection request:', error);
      return {
        success: false,
        error: 'Failed to cancel connection request'
      };
    }

    return {
      success: true,
      message: 'Connection request canceled successfully'
    };
  } catch (error) {
    console.error('Error in cancelConnectionRequest:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to cancel connection request'
    };
  }
};

// Respond to a connection request
export const respondToConnectionRequest = async (
  requestId: string, 
  response: 'accepted' | 'declined'
): Promise<{ success: boolean; error?: string }> => {
  try {
    const { data, error } = await supabase.rpc('respond_to_connection_request', {
      request_id: requestId,
      response: response,
    });

    if (error) {
      console.error('Error responding to connection request:', error);
      return {
        success: false,
        error: 'Failed to respond to connection request'
      };
    }

    return {
      success: data || false
    };
  } catch (error) {
    console.error('Error in respondToConnectionRequest:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to respond to connection request'
    };
  }
};

// Get connection request status between users
export const getConnectionRequestStatus = async (otherUserId: string): Promise<{
  request_exists: boolean,
  request_status: string,
  is_requester: boolean,
  request_id: string | null
}> => {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return { request_exists: false, request_status: 'none', is_requester: false, request_id: null };
    }
    
    console.log('Checking connection status with user:', otherUserId);
    
    const { data, error } = await supabase
      .rpc('get_connection_request_status', {
        other_user_id: otherUserId,
      });

    if (error) {
      console.error('Error getting connection request status:', error);
      throw new Error('Failed to get connection request status');
    }

    return data || { request_exists: false, request_status: 'none', is_requester: false, request_id: null };
    
  } catch (error) {
    console.error('Error in getConnectionRequestStatus:', error);
    throw error;
  }
};

// Real-time subscription for notifications
export const subscribeToNotifications = (
  userId: string,
  onNotificationReceived: (notification: Notification) => void,
  onNotificationUpdated: (notification: Notification) => void
) => {
  const subscription = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      async (payload) => {
        // Fetch the complete notification with actor data
        const { data } = await supabase.rpc('get_user_notifications', {
          limit_count: 1,
          offset_count: 0,
        });

        if (data && data.length > 0) {
          const latestNotification = data.find((n: any) => n.id === payload.new.id);
          if (latestNotification) {
            onNotificationReceived(latestNotification);
          }
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      async (payload) => {
        // Fetch the updated notification with actor data
        const { data } = await supabase.rpc('get_user_notifications', {
          limit_count: 1,
          offset_count: 0,
        });

        if (data && data.length > 0) {
          const updatedNotification = data.find((n: any) => n.id === payload.new.id);
          if (updatedNotification) {
            onNotificationUpdated(updatedNotification);
          }
        }
      }
    )
    .subscribe();

  return subscription;
};

// Create a manual notification (for testing or special cases)
export const createNotification = async (
  recipientId: string,
  actorId: string,
  type: 'like' | 'comment' | 'follow' | 'mention',
  entityType: 'post' | 'comment' | 'profile',
  entityId: string,
  message: string
): Promise<string | null> => {
  try {
    const { data, error } = await supabase.rpc('create_notification', {
      recipient_id: recipientId,
      actor_id: actorId,
      notification_type: type,
      entity_type: entityType,
      entity_id: entityId,
      message: message,
    });

    if (error) {
      console.error('Error creating notification:', error);
      throw new Error('Failed to create notification');
    }

    return data;
  } catch (error) {
    console.error('Error in createNotification:', error);
    throw error;
  }
};

// Helper function to format notification time
export const formatNotificationTime = (dateString: string): string => {
  const now = new Date();
  const notificationDate = new Date(dateString);
  const diffInSeconds = Math.floor((now.getTime() - notificationDate.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return 'now';
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes}m ago`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours}h ago`;
  } else if (diffInSeconds < 604800) {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days}d ago`;
  } else {
    return notificationDate.toLocaleDateString();
  }
};

// Helper function to get notification icon based on type
export const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'like':
      return 'Heart';
    case 'comment':
      return 'MessageCircle';
    case 'follow':
      return 'UserPlus';
    case 'mention':
      return 'AtSign';
    default:
      return 'Bell';
  }
};

// Helper function to get notification color based on type
export const getNotificationColor = (type: string) => {
  switch (type) {
    case 'like':
      return '#EF4444'; // Red
    case 'comment':
      return '#3B82F6'; // Blue
    case 'follow':
      return '#10B981'; // Green
    case 'mention':
      return '#8B5CF6'; // Purple
    default:
      return '#6B7280'; // Gray
  }
};