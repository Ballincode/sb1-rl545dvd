import { supabase } from './supabase';
import { getCurrentUser, getCurrentProfile, isSupabaseConfigured } from './supabase';


export interface Conversation {
  conversation_id: string;
  created_at: string;
  updated_at: string;
  last_message: string;
  last_message_time: string;
  other_user_id: string;
  other_user_name: string;
  other_user_avatar: string;
  other_user_sport: string;
  other_user_verified: boolean;
  unread_count: number;
  last_read_time: string;
  is_online: boolean;
}

export interface Message {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_avatar: string;
  sender_verified: boolean;
  content: string;
  created_at: string;
  is_read: boolean;
  read_at: string | null;
  is_current_user: boolean;
}

/**
 * Create a conversation with another user
 * @param otherUserId The ID of the user to create a conversation with
 * @returns The ID of the created conversation
 */
export const createConversation = async (otherUserId: string): Promise<string> => {
  try {
    const { data, error } = await supabase.rpc('create_conversation', {
      other_user_id: otherUserId
    });

    if (error) {
      console.error('Error creating conversation:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in createConversation:', error);
    throw error;
  }
};

/**
 * Get a conversation between the current user and another user
 * @param otherUserId The ID of the other user
 * @returns The ID of the conversation, or null if none exists
 */
export const getConversationBetweenUsers = async (otherUserId: string): Promise<string | null> => {
  try {
    const { data, error } = await supabase.rpc('get_conversation_between_users', {
      other_user_id: otherUserId
    });

    if (error) {
      console.error('Error getting conversation between users:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in getConversationBetweenUsers:', error);
    throw error;
  }
};

/**
 * Get all conversations for the current user
 * @param limit The maximum number of conversations to return
 * @param offset The offset for pagination
 * @returns An array of conversations
 */
export const getUserConversations = async (limit = 50, offset = 0): Promise<Conversation[]> => {
  try {
    const { data, error } = await supabase.rpc('get_user_conversations', {
      limit_count: limit,
      offset_count: offset
    });

    if (error) {
      console.error('Error getting user conversations:', error);
      throw new Error(error.message);
    }

    return data || [];
  } catch (error) {
    console.error('Error in getUserConversations:', error);
    throw error;
  }
};

/**
 * Get messages for a conversation
 * @param conversationId The ID of the conversation
 * @param limit The maximum number of messages to return
 * @param offset The offset for pagination
 * @returns An array of messages
 */
export const getConversationMessages = async (
  conversationId: string,
  limit = 50,
  offset = 0
): Promise<Message[]> => {
  try {
    const { data, error } = await supabase.rpc('get_conversation_messages', {
      conversation_uuid: conversationId,
      limit_count: limit,
      offset_count: offset
    });

    if (error) {
      console.error('Error getting conversation messages:', error);
      throw new Error(error.message);
    }

    // Sort messages by created_at in ascending order (oldest first)
    return (data || []).sort((a, b) => 
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  } catch (error) {
    console.error('Error in getConversationMessages:', error);
    throw error;
  }
};

/**
 * Send a message in a conversation
 * @param conversationId The ID of the conversation
 * @param content The message content
 * @returns The ID of the sent message and the timestamp
 */
export const sendMessage = async (
  conversationId: string,
  content: string
): Promise<{ message_id: string; sent_at: string }> => {
  try {
    const { data, error } = await supabase.rpc('send_message', {
      conversation_uuid: conversationId,
      message_content: content
    });

    if (error) {
      console.error('Error sending message:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in sendMessage:', error);
    throw error;
  }
};

/**
 * Mark a message as read
 * @param messageId The ID of the message
 * @returns Whether the operation was successful
 */
export const markMessageRead = async (messageId: string): Promise<boolean> => {
  try {
    const { data, error } = await supabase.rpc('mark_message_read', {
      message_uuid: messageId
    });

    if (error) {
      console.error('Error marking message as read:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in markMessageRead:', error);
    throw error;
  }
};

/**
 * Mark all messages in a conversation as read
 * @param conversationId The ID of the conversation
 * @returns The number of messages marked as read
 */
export const markConversationRead = async (conversationId: string): Promise<number> => {
  try {
    const { data, error } = await supabase.rpc('mark_conversation_read', {
      conversation_uuid: conversationId
    });

    if (error) {
      console.error('Error marking conversation as read:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in markConversationRead:', error);
    throw error;
  }
};

/**
 * Get the count of unread messages for the current user
 * @returns The count of unread messages
 */
export const getUnreadMessageCount = async (): Promise<number> => {
  try {
    // Check if Supabase is properly configured
    if (!isSupabaseConfigured()) {
      console.warn('Supabase not configured - returning 0 unread messages');
      return 0;
    }

    // Get current user first
    const user = await getCurrentUser();
    if (!user) {
      console.warn('No authenticated user - returning 0 unread messages');
      return 0;
    }

    const { data, error } = await supabase.rpc('get_unread_message_count', {
      user_uuid: user.id
    });

    if (error) {
      console.error('Error getting unread message count:', error);
      return 0;
    }

    return data || 0;
  } catch (error) {
    // Handle network errors gracefully
    if (error instanceof Error && 
        (error.message.includes('Failed to fetch') || 
         error.message.includes('Network request failed') ||
         error.name === 'AuthRetryableFetchError' ||
         error.message.includes('fetch'))) {
      console.warn('Network error getting unread message count, user may be offline:', error.message);
      return 0;
    }
    console.error('Unexpected error in getUnreadMessageCount:', error);
    return 0;
  }
};

/**
 * Check if a conversation has unread messages for the current user
 * @param conversationId The ID of the conversation
 * @returns Whether the conversation has unread messages
 */
export const checkConversationUnread = async (conversationId: string): Promise<boolean> => {
  try {
    const { data, error } = await supabase.rpc('get_conversation_unread_status', {
      conversation_uuid: conversationId
    });

    if (error) {
      console.error('Error checking conversation unread status:', error);
      throw new Error(error.message);
    }

    return data?.has_unread || false;
  } catch (error) {
    console.error('Error in checkConversationUnread:', error);
    throw error;
  }
};

/**
 * Subscribe to new messages in a conversation
 * @param conversationId The ID of the conversation
 * @param onNewMessage Callback function when a new message is received
 * @returns The subscription object
 */
export const subscribeToConversation = (
  conversationId: string,
  onNewMessage: (message: Message) => void
) => {
  const subscription = supabase
    .channel(`messages:${conversationId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      async (payload) => {
        // Get the current user to determine if this is their message
        const currentUser = await getCurrentProfile();
        
        // Get the sender profile
        const { data: senderProfile } = await supabase
          .from('profiles')
          .select('name, avatar_url, verified')
          .eq('id', payload.new.sender_id)
          .single();
        
        // Create a complete message object
        const message = {
          ...payload.new,
          sender_name: senderProfile?.name || 'Unknown User',
          sender_avatar: senderProfile?.avatar_url || '',
          sender_verified: senderProfile?.verified || false,
          is_current_user: currentUser?.id === payload.new.sender_id || false
        };
        
        onNewMessage(message);
      }
    )
    .subscribe();

  return subscription;
};

/**
 * Subscribe to user conversations for real-time updates
 * @param onUpdate Callback function when a conversation is updated
 * @returns The subscription object
 */
export const subscribeToUserConversations = (
  onUpdate: (conversation: any) => void
) => {
  const subscription = supabase
    .channel('user_conversations')
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'conversations',
      },
      async (payload) => {
        // Check if the current user is part of this conversation
        const currentUser = await getCurrentUser();
        if (!currentUser) return;
        
        const { data: isParticipant } = await supabase
          .from('conversation_participants')
          .select('id')
          .eq('conversation_id', payload.new.id)
          .eq('user_id', currentUser.id)
          .single();
        
        if (isParticipant) {
          // Get the updated conversation with all details
          const { data: conversations } = await supabase.rpc('get_user_conversations', {
            limit_count: 1,
            offset_count: 0
          });
          
          if (conversations && conversations.length > 0) {
            const updatedConversation = conversations.find(
              (c: any) => c.conversation_id === payload.new.id
            );
            
            if (updatedConversation) {
              onUpdate(updatedConversation);
            }
          }
        }
      }
    )
    .subscribe();

  return subscription;
};