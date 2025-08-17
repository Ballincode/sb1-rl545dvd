import { useState, useEffect, useCallback } from 'react';
import { 
  getUserNotifications, 
  getUnreadNotificationCount, 
  markNotificationAsRead, 
  markAllNotificationsAsRead,
  subscribeToNotifications, 
  subscribeToConnectionRequests,
  Notification,
  getPendingConnectionRequests,
  respondToConnectionRequest
} from '@/lib/notifications';
import { getCurrentUser } from '@/lib/supabase';

export const useNotifications = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [connectionRequests, setConnectionRequests] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load notifications
  const loadNotifications = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      console.log('useNotifications: Loading notifications...');

      const [notificationsData, unreadCountData, requestsData] = await Promise.all([
        getUserNotifications(50, 0),
        getUnreadNotificationCount(),
        getPendingConnectionRequests(),
      ]);

      console.log('useNotifications: Loaded data:', {
        notifications: notificationsData.length,
        unreadCount: unreadCountData,
        requests: requestsData.length
      });

      setNotifications(notificationsData);
      setUnreadCount(unreadCountData);
      setConnectionRequests(requestsData);
    } catch (err) {
      console.error('Error loading notifications:', err);
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Mark notification as read
  const markAsRead = useCallback(async (notificationId: string) => {
    try {
      const success = await markNotificationAsRead(notificationId);
      if (success) {
        setNotifications(prev => 
          prev.map(notification => 
            notification.id === notificationId 
              ? { ...notification, read: true }
              : notification
          )
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
      return success;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      return false;
    }
  }, []);

  // Mark all notifications as read
  const markAllAsRead = useCallback(async () => {
    try {
      const updatedCount = await markAllNotificationsAsRead();
      if (updatedCount > 0) {
        setNotifications(prev => 
          prev.map(notification => ({ ...notification, read: true }))
        );
        setUnreadCount(0);
      }
      return updatedCount;
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      return 0;
    }
  }, []);

  // Respond to connection request
  const respondToRequest = useCallback(async (requestId: string, response: 'accepted' | 'declined') => {
    try {
      const result = await respondToConnectionRequest(requestId, response);
      
      if (result && result.success) {
        // Remove the request from the list
        setConnectionRequests(prev => 
          prev.filter(request => request.request_id !== requestId)
        );
        // Refresh to get updated data
        setTimeout(() => {
          loadNotifications(true);
        }, 500);
        
        return result;
      }
      return result;
    } catch (error) {
      console.error('Error responding to connection request:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }, [loadNotifications]);

  // Add new notification to the list (for real-time updates)
  const addNotification = useCallback((newNotification: Notification) => {
    setNotifications(prev => [newNotification, ...prev]);
    if (!newNotification.read) {
      setUnreadCount(prev => prev + 1);
    }
  }, []);

  // Update notification in the list (for real-time updates)
  const updateNotification = useCallback((updatedNotification: Notification) => {
    setNotifications(prev => 
      prev.map(notification => 
        notification.id === updatedNotification.id ? updatedNotification : notification
      )
    );
  }, []);

  // Refresh notifications
  const refresh = useCallback(() => {
    loadNotifications(true);
  }, [loadNotifications]);

  // Load notifications on mount
  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Set up real-time subscription
  useEffect(() => {
    let subscription: any = null;
    let connectionSubscription: any = null;

    const setupSubscription = async () => {
      try {
        const user = await getCurrentUser();
        if (user) {
          subscription = subscribeToNotifications(
            user.id,
            addNotification,
            updateNotification
          );
        }
        
        // Subscribe to connection requests
        connectionSubscription = subscribeToConnectionRequests(() => {
          // Refresh connection requests when there's an update
          loadNotifications(true);
        });
      } catch (error) {
        console.error('Error setting up notifications subscription:', error);
      }
    };

    setupSubscription();

    return () => {
      if (subscription) {
        subscription.unsubscribe();
      }
      if (connectionSubscription) {
        connectionSubscription.unsubscribe();
      }
    };
  }, [addNotification, updateNotification]);

  return {
    notifications,
    connectionRequests,
    unreadCount,
    loading,
    refreshing,
    error,
    markAsRead,
    markAllAsRead,
    respondToRequest,
    refresh,
    loadNotifications,
  };
};