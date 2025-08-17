import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Heart, MessageCircle, Share, MoveHorizontal as MoreHorizontal, Trophy, Target, Zap, Calendar, MapPin } from 'lucide-react-native';
import { Link, router } from 'expo-router';
import CommentsModal from './CommentsModal';
import VideoPlayer from './VideoPlayer';
import { getCurrentUser } from '@/lib/supabase';

interface PostCardProps {
  postId: string;
  author: {
    name: string;
    username?: string;
    sports: string[];
    position?: string;
    avatar: string;
    verified?: boolean;
    id?: string;
  };
  content: string;
  image?: string;
  video?: string;
  location?: string;
  likes: number;
  comments: number;
  timeAgo: string;
  isLiked?: boolean;
  sports?: string[];
  postType?: 'training' | 'achievement' | 'opportunity' | 'event';
  onLike?: () => void;
  onCommentAdded?: () => void;
  updatePostInFeed?: (postId: string, updates: any) => void;
}

export default function PostCard({ 
  postId,
  author, 
  content, 
  image, 
  video,
  location,
  likes, 
  comments, 
  timeAgo,
  isLiked = false,
  sports = [],
  postType,
  onLike,
  onCommentAdded,
  updatePostInFeed
}: PostCardProps) {
  const [showComments, setShowComments] = useState(false);
  const [localLiked, setLocalLiked] = useState(isLiked);
  const [localLikes, setLocalLikes] = useState(likes);
  const [localComments, setLocalComments] = useState(comments);
  const [isLiking, setIsLiking] = useState(false);
  const [isCommenting, setIsCommenting] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [lastTap, setLastTap] = useState<number | null>(null);

  // Get current user ID to prevent self-navigation
  React.useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const user = await getCurrentUser();
        setCurrentUserId(user?.id || null);
      } catch (error) {
        console.error('Error loading current user:', error);
      }
    };
    loadCurrentUser();
  }, []);

  const handleLike = async () => {
    if (isLiking) return; // Prevent double-taps
    
    // Optimistic update - update UI immediately
    const wasLiked = localLiked;
    const newLikedState = !wasLiked;
    const newLikesCount = wasLiked ? Math.max(0, localLikes - 1) : localLikes + 1;
    
    setLocalLiked(newLikedState);
    setLocalLikes(newLikesCount);
    
    // Update the post in the feed immediately
    updatePostInFeed?.(postId, {
      user_has_liked: newLikedState,
      likes_count: newLikesCount
    });
    
    setIsLiking(true);
    
    try {
      if (onLike) {
        await onLike();
      }
    } catch (error) {
      console.error('PostCard: Error in handleLike:', error);
      
      // Revert optimistic update on error
      setLocalLiked(wasLiked);
      setLocalLikes(wasLiked ? localLikes : Math.max(0, localLikes - 1));
      updatePostInFeed?.(postId, {
        user_has_liked: wasLiked,
        likes_count: wasLiked ? localLikes : Math.max(0, localLikes - 1)
      });
      
      Alert.alert('Error', 'Failed to update like. Please try again.');
    } finally {
      setIsLiking(false);
    }
  };

  const handleDoubleTap = () => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300; // milliseconds
    
    if (lastTap && (now - lastTap) < DOUBLE_TAP_DELAY) {
      // Double tap detected - trigger like
      handleLike();
      setLastTap(null); // Reset to prevent triple tap
    } else {
      // Single tap - set timestamp
      setLastTap(now);
    }
  };
  // Function to parse and format post content with mentions
  const renderContentWithMentions = (text: string) => {
    // Regular expression to match @username
    const mentionRegex = /@([a-zA-Z0-9_]{3,30})\b/g;
    
    // Split the text by mentions
    const parts = text.split(mentionRegex);
    
    if (parts.length <= 1) {
      return <Text style={styles.content}>{text}</Text>;
    }
    
    // Find all mentions
    const mentions = text.match(mentionRegex) || [];
    
    // Build the formatted text with mentions
    const formattedText: React.ReactNode[] = [];
    
    parts.forEach((part, index) => {
      // Add the text part
      if (part && part.trim()) {
        formattedText.push(
          <Text key={`text-${index}`}>{part}</Text>
        );
      }
      
      // Add the mention if there is one for this position
      if (index < mentions.length) {
        const mention = mentions[index];
        const username = mention.substring(1); // Remove the @ symbol
        
        formattedText.push(
          <Link key={`mention-${index}`} href={`/profile/${username}`} asChild>
            <Text style={styles.mentionText}>{mention}</Text>
          </Link>
        );
      }
    });
    
    return <Text style={styles.content}>{formattedText}</Text>;
  };

  const handleProfilePress = () => {
    // Don't navigate if it's the current user's profile or if no author ID
    if (!author.id || author.id === currentUserId) {
      return;
    }
    
    // Navigate to the other user's profile
    router.push(`/profile/${author.id}`);
  };

  const handleAuthorNamePress = () => {
    // Don't navigate if it's the current user's profile or if no author ID
    if (!author.id || author.id === currentUserId) {
      return;
    }
    
    // Navigate to the other user's profile
    router.push(`/profile/${author.id}`);
  };

  const handleCommentsPress = () => {
    setIsCommenting(true);
    setShowComments(true);
  };

  const handleCommentAdded = () => {
    // Increment local comment count when a new comment is added
    setLocalComments(prev => prev + 1);
    
    // Update the post in the feed with new comment count (use the incremented value)
    updatePostInFeed?.(postId, { comments_count: localComments + 1 });
    
    onCommentAdded?.();
  };


  // Get post type display info
  const getPostTypeInfo = (type?: string) => {
    switch (type) {
      case 'training':
        return { label: 'Training', icon: <Trophy size={12} color="#D97706" />, color: '#FEF3C7' };
      case 'achievement':
        return { label: 'Achievement', icon: <Target size={12} color="#CA8A04" />, color: '#FEF9C3' };
      case 'opportunity':
        return { label: 'Opportunity', icon: <Zap size={12} color="#059669" />, color: '#D1FAE5' };
      case 'event':
        return { label: 'Event', icon: <Calendar size={12} color="#7C3AED" />, color: '#E9D5FF' };
      default:
        return null;
    }
  };

  const postTypeInfo = getPostTypeInfo(postType);

  // Sync local state with props when they change
  React.useEffect(() => {
    console.log('PostCard: Props updated for post:', postId, {
      likes: likes,
      comments: comments,
      isLiked: isLiked
    });
    setLocalLiked(isLiked);
  }, [isLiked]);

  React.useEffect(() => {
    console.log('PostCard likes count updated:', likes, 'for post:', postId);
    setLocalLikes(likes);
  }, [likes]);

  React.useEffect(() => {
    console.log('PostCard comments count updated:', comments, 'for post:', postId);
    setLocalComments(comments);
  }, [comments]);

  return (
    <>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.authorSection}
            onPress={handleProfilePress}
            activeOpacity={0.7}
          >
            <Image source={{ uri: author.avatar }} style={styles.avatar} />
            <View style={styles.authorInfo}>
              <View style={styles.nameRow}>
                <TouchableOpacity onPress={handleAuthorNamePress} activeOpacity={0.7}>
                  <Text style={styles.authorName}>{author.name}</Text>
                </TouchableOpacity>
                {author.verified && (
                  <View style={styles.verifiedBadge}>
                    <Text style={styles.verifiedText}>✓</Text>
                  </View>
                )}
              </View>
              <Text style={styles.authorSport}>{author.position}</Text>
              <Text style={styles.timeAgo}>{timeAgo}</Text>
            </View>
          </TouchableOpacity>
          
          <View style={styles.headerRight}>
            {/* Post Type Badge */}
            {postTypeInfo && (
              <View style={[styles.postTypeBadge, { backgroundColor: postTypeInfo.color }]}>
                {postTypeInfo.icon}
                <Text style={styles.postTypeBadgeText}>{postTypeInfo.label}</Text>
              </View>
            )}
            
            {/* Location */}
            {location && (
              <View style={styles.locationTag}>
                <MapPin size={12} color="#6B7280" />
                <Text style={styles.locationText}>{location}</Text>
              </View>
            )}
          </View>
        </View>

        {renderContentWithMentions(content)}

        {/* Sports Tags */}
        {sports && sports.length > 0 && (
          <View style={styles.sportsContainer}>
            {sports.map((sport, index) => (
              <View key={sport} style={styles.sportTag}>
                <Text style={styles.sportTagText}>{sport}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Media Content */}
        {image && (
          <TouchableOpacity 
            onPress={handleDoubleTap}
            activeOpacity={1}
            style={styles.imageContainer}
          >
            <Image source={{ uri: image }} style={styles.postImage} />
          </TouchableOpacity>
        )}

        {video && (
          <View style={styles.videoContainer}>
            <VideoPlayer 
              uri={video} 
              style={styles.postVideo}
              showControls={false}
              autoPlay={true}
              loop={true}
            />
          </View>
        )}


        <View style={styles.actions}>
          <TouchableOpacity 
            style={[
              styles.actionButton, 
              localLiked && styles.likedButton,
              isLiking && styles.actionButtonDisabled
            ]} 
            onPress={handleLike}
            disabled={isLiking}
          >
            <Heart 
              size={20} 
              color={localLiked ? '#EF4444' : '#6B7280'} 
              fill={localLiked ? '#EF4444' : 'none'} 
            />
            <Text style={[styles.actionText, localLiked && styles.likedText]}>
              {localLikes.toLocaleString()}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={handleCommentsPress}>
            <MessageCircle size={20} color="#6B7280" />
            <Text style={styles.actionText}>
              {localComments.toLocaleString()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <CommentsModal
        visible={showComments}
        onClose={() => {
          setShowComments(false);
          setIsCommenting(false);
        }}
        postId={postId}
        postAuthor={author}
        postContent={content}
        postImage={image}
        onCommentAdded={handleCommentAdded}
        autoFocusInput={isCommenting}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
    paddingVertical: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  authorSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  authorInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  authorName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  authorAccountType: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginRight: 6,
  },
  verifiedBadge: {
    backgroundColor: '#3B82F6',
    borderRadius: 10,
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
  authorSport: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 2,
  },
  timeAgo: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  headerRight: {
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 8,
  },
  content: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    lineHeight: 22,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  mentionText: {
    color: '#3B82F6',
    fontFamily: 'Inter-Medium',
  },
  postVideo: {
    width: '100%',
    height: 240,
  },
  postImage: {
    width: '100%',
    height: 240,
  },
  imageContainer: {
    marginBottom: 12,
  },
  videoContainer: {
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 6,
  },
  actionButtonDisabled: {
    opacity: 0.6,
  },
  likedButton: {
    backgroundColor: '#FEF2F2',
  },
  actionText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    marginLeft: 6,
  },
  likedText: {
    color: '#EF4444',
  },
  sportsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sportTag: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sportTagText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  locationTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  locationText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  postTypeBadgeContainer: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  postTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  postTypeBadgeText: {
    fontSize: 11,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
  },
});