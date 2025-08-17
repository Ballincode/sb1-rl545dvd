import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  ActivityIndicator,
  Alert,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, Send, Heart, MessageCircle, MoveVertical as MoreVertical, CreditCard as Edit3, Trash2, AtSign } from 'lucide-react-native';
import VideoPlayer from './VideoPlayer';
import { router } from 'expo-router';
import { 
  addComment, 
  getPostComments, 
  updateComment, 
  deleteComment, 
  PostComment,
  searchProfilesByUsername,
  getCurrentUser,
  subscribeToPostComments 
} from '@/lib/supabase';

interface Comment {
  id: string;
  author: {
    id: string;
    name: string;
    avatar: string;
    verified?: boolean;
  };
  content: string;
  timeAgo: string;
  likes: number;
  replies?: Comment[];
  isLiked?: boolean;
  created_at: string;
  canEdit?: boolean;
  canDelete?: boolean;
}

interface CommentsModalProps {
  visible: boolean;
  onClose: () => void;
  postId: string;
  postAuthor: {
    name: string;
    avatar: string;
    verified?: boolean;
    id?: string;
  };
  postContent: string;
  postImage?: string;
  postVideo?: string;
  onCommentAdded?: () => void;
  autoFocusInput?: boolean;
}

export default function CommentsModal({
  visible,
  onClose,
  postId,
  postAuthor,
  postContent,
  postImage,
  postVideo,
  onCommentAdded,
  autoFocusInput = false,
}: CommentsModalProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [inputHeight, setInputHeight] = useState(44);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionResults, setMentionResults] = useState<any[]>([]);
  const [mentionPosition, setMentionPosition] = useState<number | null>(null);
  const [localCommentsCount, setLocalCommentsCount] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const textInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      loadComments();
      loadCurrentUser();
      
      // Auto focus the input if requested
      if (autoFocusInput && textInputRef.current) {
        setTimeout(() => {
          textInputRef.current?.focus();
        }, 300);
      }
    }
  }, [visible, postId, autoFocusInput]);

  // Update local comments count when comments array changes
  useEffect(() => {
    setLocalCommentsCount(comments.length);
  }, [comments.length]);

  // Handle mention search
  useEffect(() => {
    const searchUsers = async () => {
      if (mentionQuery !== null && mentionQuery.length >= 1) {
        try {
          const results = await searchProfilesByUsername(mentionQuery, 5);
          setMentionResults(results);
        } catch (error) {
          console.error('Error searching users for mention:', error);
          setMentionResults([]);
        }
      } else {
        setMentionResults([]);
      }
    };
    
    searchUsers();
  }, [mentionQuery]);

  // Keyboard handling for mobile
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const keyboardDidShow = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      // Scroll to ensure input is visible
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    const keyboardDidHide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      keyboardDidShow?.remove();
      keyboardDidHide?.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible || !postId) return;

    // Subscribe to real-time comment updates
    const subscription = subscribeToPostComments(
      postId,
      (newComment) => {
        // Check if comment already exists to prevent duplicates
        setComments(prev => {
          const commentExists = prev.some(comment => comment.id === newComment.id);
          if (commentExists) {
            return prev;
          }
          const transformedComment = transformComment(newComment);
          const newComments = [transformedComment, ...prev];
          setLocalCommentsCount(newComments.length);
          return newComments;
        });
        
        if (onCommentAdded) {
          onCommentAdded();
        }
      },
      (updatedComment) => {
        const transformedComment = transformComment(updatedComment);
        setComments(prev => 
          prev.map(comment => 
            comment.id === updatedComment.id ? transformedComment : comment
          )
        );
      },
      (deletedCommentId) => {
        setComments(prev => {
          const filteredComments = prev.filter(comment => comment.id !== deletedCommentId);
          setLocalCommentsCount(filteredComments.length);
          return filteredComments;
        });
        onCommentAdded?.();
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, [visible, postId]);

  const loadCurrentUser = async () => {
    try {
      const user = await getCurrentUser();
      setCurrentUser(user);
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const loadComments = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const fetchedComments = await getPostComments(postId);
      const transformedComments: Comment[] = fetchedComments.map(transformComment);
      setComments(transformedComments);
      setLocalCommentsCount(transformedComments.length);
    } catch (err) {
      console.error('Error loading comments:', err);
      setError('Failed to load comments');
    } finally {
      setIsLoading(false);
    }
  };

  const transformComment = (comment: PostComment): Comment => {
    return {
      id: comment.id,
      author: {
        id: comment.profiles?.id || '',
        name: comment.profiles?.name || 'Unknown User',
        avatar: comment.profiles?.avatar_url || 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
        verified: comment.profiles?.verified || false,
      },
      content: comment.content,
      timeAgo: formatTimeAgo(comment.created_at),
      likes: 0,
      isLiked: false,
      created_at: comment.created_at,
      canEdit: currentUser?.id === comment.user_id,
      canDelete: currentUser?.id === comment.user_id,
    };
  };

  const formatTimeAgo = (dateString: string): string => {
    const now = new Date();
    const commentDate = new Date(dateString);
    const diffInSeconds = Math.floor((now.getTime() - commentDate.getTime()) / 1000);

    if (diffInSeconds < 60) {
      return 'now';
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes}m`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours}h`;
    } else {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days}d`;
    }
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim() || isSubmitting) return;

    const trimmedContent = newComment.trim();
    setIsSubmitting(true);
    setNewComment(''); // Clear input immediately for better UX

    // Create a temporary comment object for immediate display
    if (currentUser) {
      const tempId = `temp-${Date.now()}`;
      const tempComment: Comment = {
        id: tempId,
        author: {
          id: currentUser.id,
          name: currentUser.name || 'You',
          avatar: currentUser.avatar_url || 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
          verified: currentUser.verified || false,
        },
        content: trimmedContent,
        timeAgo: 'now',
        likes: 0,
        created_at: new Date().toISOString(),
        canEdit: true,
        canDelete: true,
      };
      
      // Add temporary comment to the list
      setComments(prev => [tempComment, ...prev]);
      setLocalCommentsCount(prev => prev + 1);
      
    }

    try {
      const commentData = await addComment(postId, trimmedContent);
      setInputHeight(44);
      
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      
      if (Platform.OS !== 'web') {
        textInputRef.current?.blur();
      }
      
      // Update parent post's comment count after successful submission
      if (onCommentAdded) {
        onCommentAdded();
      }
    } catch (error) {
      console.error('Error adding comment:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to add comment';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
      
      // Remove the temporary comment if there was an error
      if (currentUser) {
        setComments(prev => prev.filter(comment => !comment.id.toString().startsWith('temp-')));
        setLocalCommentsCount(prev => Math.max(0, prev - 1));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditComment = (commentId: string, currentContent: string) => {
    setEditingCommentId(commentId);
    setEditingContent(currentContent);
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!editingContent.trim()) return;

    try {
      const updatedComment = await updateComment(commentId, editingContent.trim());
      const transformedComment = transformComment(updatedComment);
      setComments(prev => 
        prev.map(comment => 
          comment.id === commentId ? transformedComment : comment
        )
      );
      
      setEditingCommentId(null);
      setEditingContent('');
    } catch (error) {
      console.error('Error updating comment:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to update comment';
      Alert.alert('Error', errorMessage);
    }
  };

  const handleCancelEdit = () => {
    setEditingCommentId(null);
    setEditingContent('');
  };

  const handleDeleteComment = (commentId: string) => {
    Alert.alert(
      'Delete Comment',
      'Are you sure you want to delete this comment?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteComment(commentId);
              setComments(prev => prev.filter(comment => comment.id !== commentId));
              setLocalCommentsCount(prev => Math.max(0, prev - 1));
              // Update parent post's comment count when comment is deleted
              onCommentAdded?.();
            } catch (error) {
              console.error('Error deleting comment:', error);
              const errorMessage = error instanceof Error ? error.message : 'Failed to delete comment';
              Alert.alert('Error', errorMessage);
            }
          }
        }
      ]
    );
  };

  const handleLikeComment = (commentId: string) => {
    // TODO: Implement comment liking with database persistence
    console.log('Comment like functionality to be implemented');
  };

  const handleInputFocus = () => {
    setIsInputFocused(true);
  };

  const handleInputBlur = () => {
    setIsInputFocused(false);
  };

  const handleInputChange = (text: string) => {
    setNewComment(text);
    
    // Check for mention
    const lastAtSymbolIndex = text.lastIndexOf('@');
    if (lastAtSymbolIndex !== -1) {
      // Check if there's a space after the @ symbol
      const textAfterAt = text.substring(lastAtSymbolIndex + 1);
      const hasSpaceAfterQuery = /\s/.test(textAfterAt);
      
      if (!hasSpaceAfterQuery) {
        setMentionPosition(lastAtSymbolIndex);
        setMentionQuery(textAfterAt);
        return;
      }
    }
    
    // Reset mention state if no @ symbol or if there's a space after it
    setMentionPosition(null);
    setMentionQuery(null);
  };

  const handleSelectMention = (username: string) => {
    if (mentionPosition !== null) {
      const beforeMention = newComment.substring(0, mentionPosition);
      const afterMention = newComment.substring(mentionPosition + 1 + (mentionQuery?.length || 0));
      
      // Replace the mention query with the selected username
      const updatedText = `${beforeMention}@${username}${afterMention}`;
      setNewComment(updatedText);
      
      // Reset mention state
      setMentionPosition(null);
      setMentionQuery(null);
      
      // Focus the input
      textInputRef.current?.focus();
    }
  };

  const handleContentSizeChange = (event: any) => {
    const newHeight = Math.min(Math.max(44, event.nativeEvent.contentSize.height + 20), 120);
    setInputHeight(newHeight);
  };

  const handleAuthorNamePress = () => {
    router.push(`/profile/${postAuthor.id || 'unknown'}`);
  };

  const handleCommentAuthorPress = (authorId: string) => {
    if (authorId && authorId !== currentUser?.id) {
      router.push(`/profile/${authorId}`);
    }
  };

  // Function to parse and format comment text with mentions
  const renderCommentWithMentions = (text: string) => {
    // Regular expression to match @username
    const mentionRegex = /@([a-zA-Z0-9_]{3,30})\b/g;
    
    // Split the text by mentions
    const parts = text.split(mentionRegex);
    
    if (parts.length <= 1) {
      return <Text style={styles.commentText}>{text}</Text>;
    }
    
    // Find all mentions
    const mentions = text.match(mentionRegex) || [];
    
    // Build the formatted text with mentions
    const formattedText: React.ReactNode[] = [];
    
    parts.forEach((part, index) => {
      // Add the text part
      if (part) {
        formattedText.push(
          <Text key={`text-${index}`} style={styles.commentText}>{part}</Text>
        );
      }
      
      // Add the mention if there is one for this position
      if (index < mentions.length) {
        const mention = mentions[index];
        const username = mention.substring(1); // Remove the @ symbol
        
        formattedText.push(
          <TouchableOpacity 
            key={`mention-${index}`}
            onPress={() => router.push(`/profile/${username}`)}
          >
            <Text style={styles.mentionText}>{mention}</Text>
          </TouchableOpacity>
        );
      }
    });
    
    return <Text>{formattedText}</Text>;
  };

  const renderComment = (comment: Comment) => {
    const isEditing = editingCommentId === comment.id;

    return (
      <View key={comment.id} style={styles.commentItem}>
        <Image source={{ uri: comment.author.avatar }} style={styles.commentAvatar} />
        
        <View style={styles.commentContent}>
          <View style={styles.commentHeader}>
            <View style={styles.commentAuthorInfo}>
              <TouchableOpacity onPress={() => handleCommentAuthorPress(comment.author.id)} activeOpacity={0.7}>
                <Text style={styles.commentAuthorName}>{comment.author.name}</Text>
              </TouchableOpacity>
              {comment.author.verified && (
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedText}>✓</Text>
                </View>
              )}
              <Text style={styles.commentTime}>• {comment.timeAgo}</Text>
            </View>
            
            {(comment.canEdit || comment.canDelete) && (
              <View style={styles.commentActions}>
                {comment.canEdit && (
                  <TouchableOpacity 
                    style={styles.commentActionIcon}
                    onPress={() => handleEditComment(comment.id, comment.content)}
                  >
                    <Edit3 size={14} color="#6B7280" />
                  </TouchableOpacity>
                )}
                {comment.canDelete && (
                  <TouchableOpacity 
                    style={styles.commentActionIcon}
                    onPress={() => handleDeleteComment(comment.id)}
                  >
                    <Trash2 size={14} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
          
          {isEditing ? (
            <View style={styles.editContainer}>
              <TextInput
                style={styles.editInput}
                value={editingContent}
                onChangeText={setEditingContent}
                multiline
                maxLength={500}
                autoFocus
              />
              <View style={styles.editActions}>
                <TouchableOpacity 
                  style={styles.cancelButton}
                  onPress={handleCancelEdit}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.saveButton}
                  onPress={() => handleSaveEdit(comment.id)}
                  disabled={!editingContent.trim()}
                >
                  <Text style={styles.saveButtonText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.commentText}>{comment.content}</Text>

              <View style={styles.commentInteractions}>
                <TouchableOpacity
                  style={[styles.commentActionButton, comment.isLiked && styles.likedCommentButton]}
                  onPress={() => handleLikeComment(comment.id)}
                >
                  <Heart
                    size={14}
                    color={comment.isLiked ? '#EF4444' : '#9CA3AF'}
                    fill={comment.isLiked ? '#EF4444' : 'none'}
                  />
                  <Text style={[styles.commentActionText, comment.isLiked && styles.likedCommentText]}>
                    {comment.likes > 0 ? comment.likes : 'Like'}
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.commentActionButton}>
                  <MessageCircle size={14} color="#9CA3AF" />
                  <Text style={styles.commentActionText}>Reply</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Comments</Text>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <X size={24} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Post Preview - Compact */}
        <View style={styles.postPreview}>
          <View style={styles.postHeader}>
            <Image source={{ uri: postAuthor.avatar }} style={styles.postAvatar} />
            <View style={styles.postAuthorInfo}>
              <View style={styles.postAuthorNameRow}>
                <Text style={styles.postAuthorName}>{postAuthor.name}</Text>
                {postAuthor.verified && (
                  <View style={styles.verifiedBadge}>
                    <Text style={styles.verifiedText}>✓</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
          <Text style={styles.postContentText} numberOfLines={2}>
            {postContent}
          </Text>
          {postImage && (
            <Image source={{ uri: postImage }} style={styles.postPreviewImage} />
          )}
          {postVideo && (
            <View style={styles.postPreviewVideoContainer}>
              <VideoPlayer 
                uri={postVideo} 
                style={styles.postPreviewVideo}
                showControls={false}
                autoPlay={true}
                loop={true}
              />
            </View>
          )}
        </View>

        {/* Comments List */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.commentsList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.commentsListContent,
            Platform.OS !== 'web' && keyboardHeight > 0 && { paddingBottom: keyboardHeight + 20 }
          ]}
        >
          <View style={styles.commentsHeader}>
            <Text style={styles.commentsCount}>
              {localCommentsCount} {localCommentsCount === 1 ? 'comment' : 'comments'}
            </Text>
          </View>
          
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={styles.loadingText}>Loading comments...</Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={loadComments}>
                <Text style={styles.retryButtonText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : comments.length > 0 ? (
            comments.map(renderComment)
          ) : (
            <View style={styles.noCommentsContainer}>
              <MessageCircle size={48} color="#D1D5DB" />
              <Text style={styles.noCommentsTitle}>No comments yet</Text>
              <Text style={styles.noCommentsText}>Be the first to share your thoughts!</Text>
            </View>
          )}
        </ScrollView>

        {/* Comment Input - Always Visible */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.inputContainer}
        >
          <View style={[
            styles.inputWrapper,
            isInputFocused && styles.inputWrapperFocused
          ]}>
            <Image
              source={{ uri: currentUser?.user_metadata?.avatar_url || 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B' }}
              style={styles.inputAvatar}
            />
            
            <View style={styles.textInputContainer}>
              <TextInput
                ref={textInputRef}
                style={[
                  styles.textInput,
                  { height: Math.max(44, inputHeight) },
                  isInputFocused && styles.textInputFocused
                ]}
                placeholder="Add a comment..."
                placeholderTextColor="#9CA3AF"
                value={newComment}
                onChangeText={handleInputChange}
                onFocus={handleInputFocus}
                onBlur={handleInputBlur}
                onContentSizeChange={handleContentSizeChange}
                multiline
                autoFocus={autoFocusInput}
                maxLength={500}
                editable={!isSubmitting}
                scrollEnabled={inputHeight >= 120}
                textAlignVertical="top"
                returnKeyType="default"
                blurOnSubmit={false}
              />
              
              {/* Character count when focused */}
              {isInputFocused && (
                <Text style={[
                  styles.characterCount,
                  newComment.length > 450 && styles.characterCountWarning,
                  newComment.length >= 500 && styles.characterCountError
                ]}>
                  {newComment.length}/500
                </Text>
              )}
            </View>
            
            {/* Mention Results */}
            {mentionResults.length > 0 && mentionPosition !== null && (
              <View style={styles.mentionResults}>
                {mentionResults.map((user) => (
                  <TouchableOpacity
                    key={user.id}
                    style={styles.mentionResultItem}
                    onPress={() => handleSelectMention(user.username)}
                  >
                    <Image source={{ uri: user.avatar_url }} style={styles.mentionAvatar} />
                    <View style={styles.mentionUserInfo}>
                      <Text style={styles.mentionName}>{user.name}</Text>
                      <Text style={styles.mentionUsername}>@{user.username}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            
            <TouchableOpacity
              style={[
                styles.sendButton,
                (newComment.trim() && !isSubmitting) ? styles.sendButtonActive : styles.sendButtonInactive
              ]}
              onPress={handleSubmitComment}
              disabled={!newComment.trim() || isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Send size={18} color={newComment.trim() ? "#FFFFFF" : "#9CA3AF"} />
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const { height, width } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  closeButton: {
    padding: 4,
  },
  postPreview: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  postAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 10,
  },
  postAuthorInfo: {
    flex: 1,
  },
  postAuthorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  postAuthorName: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  verifiedBadge: {
    backgroundColor: '#3B82F6',
    borderRadius: 6,
    width: 12,
    height: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontFamily: 'Inter-Bold',
  },
  postContentText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    lineHeight: 18,
    marginBottom: 8,
  },
  postPreviewImage: {
    width: '100%',
    height: 100,
    borderRadius: 6,
  },
  postPreviewVideoContainer: {
    width: '100%',
    height: 100,
    borderRadius: 6,
    overflow: 'hidden',
  },
  postPreviewVideo: {
    width: '100%',
    height: 100,
  },
  commentsList: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  commentsListContent: {
    paddingBottom: 20,
  },
  commentsHeader: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  commentsCount: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    marginTop: 12,
  },
  errorContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#EF4444',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  commentItem: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F9FAFB',
  },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 12,
  },
  commentContent: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  commentAuthorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  commentAuthorName: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  commentTime: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
    marginLeft: 4,
  },
  commentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  commentActionIcon: {
    padding: 4,
  },
  commentText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#262626',
    lineHeight: 18,
    marginBottom: 8,
  },
  mentionText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    lineHeight: 18,
  },
  editContainer: {
    marginBottom: 8,
  },
  editInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#111827',
    backgroundColor: '#F9FAFB',
    minHeight: 60,
    textAlignVertical: 'top',
    marginBottom: 8,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cancelButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#F3F4F6',
  },
  cancelButtonText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  saveButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#3B82F6',
  },
  saveButtonText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  commentInteractions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  commentActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  likedCommentButton: {
    backgroundColor: '#FEF2F2',
  },
  commentActionText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#8E8E8E',
  },
  likedCommentText: {
    color: '#EF4444',
  },
  noCommentsContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  noCommentsTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#262626',
    marginTop: 16,
    marginBottom: 8,
  },
  noCommentsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#8E8E8E',
    textAlign: 'center',
  },
  mentionResults: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    maxHeight: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  mentionResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  mentionAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 12,
  },
  mentionUserInfo: {
    flex: 1,
  },
  mentionName: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  mentionUsername: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  // Simplified Input Styles
  inputContainer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  inputWrapperFocused: {
    borderColor: '#3B82F6',
    backgroundColor: '#FFFFFF',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  inputAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginTop: 4,
  },
  textInputContainer: {
    flex: 1,
    position: 'relative',
  },
  textInput: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#111827',
    lineHeight: 20,
    minHeight: 36,
    paddingVertical: 8,
    paddingHorizontal: 0,
    textAlignVertical: 'top',
  },
  textInputFocused: {
    fontSize: 16,
    lineHeight: 24,
  },
  characterCount: {
    position: 'absolute',
    bottom: -18,
    right: 0,
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
  },
  characterCountWarning: {
    color: '#F59E0B',
  },
  characterCountError: {
    color: '#EF4444',
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonActive: {
    backgroundColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  sendButtonInactive: {
    backgroundColor: '#F3F4F6',
  },
});