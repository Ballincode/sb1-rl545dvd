import { useState, useEffect, useCallback } from 'react';
import { 
  getUserConversations, 
  getConversationMessages, 
  sendMessage, 
  markConversationRead,
  subscribeToConversation,
  subscribeToUserConversations,
  Conversation,
  Message
} from '@/lib/messaging';

export const useMessaging = (conversationId?: string) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Load conversations
  const loadConversations = useCallback(async (isRefreshing = false) => {
    try {
      if (isRefreshing) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const data = await getUserConversations();
      setConversations(data);
    } catch (err) {
      console.error('Error loading conversations:', err);
      setError(err instanceof Error ? err.message : 'Failed to load conversations');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Load messages for a specific conversation
  const loadMessages = useCallback(async (conversationId: string, isRefreshing = false) => {
    try {
      if (isRefreshing) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const data = await getConversationMessages(conversationId);
      setMessages(data);

      // Mark conversation as read
      await markConversationRead(conversationId);
    } catch (err) {
      console.error('Error loading messages:', err);
      setError(err instanceof Error ? err.message : 'Failed to load messages');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Send a message
  const sendNewMessage = useCallback(async (conversationId: string, content: string) => {
    try {
      setSending(true);
      setError(null);

      await sendMessage(conversationId, content);
    } catch (err) {
      console.error('Error sending message:', err);
      setError(err instanceof Error ? err.message : 'Failed to send message');
      throw err;
    } finally {
      setSending(false);
    }
  }, []);

  // Subscribe to new messages in a conversation
  useEffect(() => {
    if (!conversationId) return;

    const subscription = subscribeToConversation(conversationId, (newMessage) => {
      setMessages(prev => [...prev, newMessage]);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [conversationId]);

  // Subscribe to conversation updates
  useEffect(() => {
    const subscription = subscribeToUserConversations((updatedConversation) => {
      setConversations(prev => 
        prev.map(conv => 
          conv.conversation_id === updatedConversation.conversation_id 
            ? updatedConversation 
            : conv
        )
      );
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Initial load
  useEffect(() => {
    loadConversations();
    
    if (conversationId) {
      loadMessages(conversationId);
    }
  }, [loadConversations, loadMessages, conversationId]);

  return {
    conversations,
    messages,
    loading,
    refreshing,
    sending,
    error,
    loadConversations,
    loadMessages,
    sendMessage: sendNewMessage,
    refresh: () => {
      if (conversationId) {
        loadMessages(conversationId, true);
      } else {
        loadConversations(true);
      }
    }
  };
};