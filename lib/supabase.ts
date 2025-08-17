import { createClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';

// Get environment variables
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Check if Supabase is configured
export const isSupabaseConfigured = (): boolean => {
  return !!(supabaseUrl && supabaseAnonKey);
};

// Create Supabase client
export const supabase = createClient<Database>(
  supabaseUrl || '',
  supabaseAnonKey || '',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'implicit',
    },
    realtime: {
      params: {
        eventsPerSecond: 2,
      },
    },
  }
);

// Types
export interface Profile {
  id: string;
  name: string;
  username: string;
  sports: string[];
  position: string;
  location: string;
  bio: string;
  website: string;
  coach: string;
  avatar_url: string;
  cover_image_url: string;
  verified: boolean;
  height: string;
  weight: string;
  birth_date: string;
  followers_count: number;
  following_count: number;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  content: string;
  post_type: 'training' | 'achievement' | 'opportunity' | 'event';
  location: string;
  sports: string[];
  likes_count: number;
  comments_count: number;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  post_media?: PostMedia[];
  user_has_liked?: boolean;
}

export interface PostMedia {
  id: string;
  post_id: string;
  media_url: string;
  media_type: 'image' | 'video';
  created_at: string;
}

export interface PostComment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

// Auth functions
export const getCurrentUser = async () => {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (error) {
      console.error('Error getting current user:', error);
      return null;
    }
    return user;
  } catch (error) {
    console.error('Error in getCurrentUser:', error);
    return null;
  }
};

export const getCurrentProfile = async (): Promise<Profile | null> => {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured');
    return null;
  }

  try {
    const user = await getCurrentUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error) {
      console.error('Error getting current profile:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error in getCurrentProfile:', error);
    return null;
  }
};

// Get profile by ID
export const getProfileById = async (profileId: string): Promise<Profile | null> => {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured');
    return null;
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', profileId)
      .single();

    if (error) {
      console.error('Error getting profile by ID:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error in getProfileById:', error);
    return null;
  }
};

// Profile functions
export const createProfile = async (profileData: Partial<Profile>): Promise<Profile> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    // Prepare sports data
    const sportsArray = Array.isArray(profileData.sports) ? profileData.sports : [];
    const cleanedSports = sportsArray.filter(sport => sport && sport.trim()).map(sport => sport.trim());

    const profileToCreate = {
      id: user.id,
      name: profileData.name || '',
      username: profileData.username || '',
      sports: cleanedSports,
      position: profileData.position || '',
      location: profileData.location || '',
      bio: profileData.bio || '',
      website: profileData.website || '',
      coach: profileData.coach || '',
      avatar_url: profileData.avatar_url || 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
      cover_image_url: profileData.cover_image_url || 'https://via.placeholder.com/1200x400/1E40AF/FFFFFF?text=BALLIN',
      verified: false,
      height: profileData.height || '',
      weight: profileData.weight || '',
      birth_date: profileData.birth_date || '',
    };

    console.log('Creating profile with sports data:', {
      sports: cleanedSports,
      sportsCount: cleanedSports.length
    });

    const { data, error } = await supabase
      .from('profiles')
      .insert(profileToCreate)
      .select()
      .single();

    if (error) {
      console.error('Error creating profile:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in createProfile:', error);
    throw error;
  }
};

export const updateProfile = async (profileData: Partial<Profile>): Promise<Profile> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    // Prepare sports data
    const sportsArray = Array.isArray(profileData.sports) ? profileData.sports : [];
    const cleanedSports = sportsArray.filter(sport => sport && sport.trim()).map(sport => sport.trim());

    // Remove fields that don't exist in the database
    const { experiences, customStats, ...dbProfileData } = profileData;

    const updateData = {
      ...dbProfileData,
      sports: cleanedSports,
      updated_at: new Date().toISOString(),
    };

    console.log('Updating profile with sports data:', {
      sports: cleanedSports,
      sportsCount: cleanedSports.length
    });

    const { data, error } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', user.id)
      .select()
      .single();

    if (error) {
      console.error('Error updating profile:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in updateProfile:', error);
    throw error;
  }
};

// Posts functions
export const getPosts = async (limit = 50, offset = 0): Promise<Post[]> => {
  try {
    const currentUser = await getCurrentUser();
    
    console.log('getPosts: Fetching posts with limit:', limit, 'offset:', offset);
    
    // Get posts with profiles, media, and engagement counts
    const { data: postsData, error } = await supabase
      .from('posts')
      .select(`
        *,
        profiles (
          id,
          name,
          username,
          avatar_url,
          verified,
          sports,
          position
        ),
        post_media (
          id,
          media_url,
          media_type
        )
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching posts:', error);
      throw new Error(error.message);
    }

    console.log('getPosts: Raw posts data from database:', postsData?.length || 0);
    if (postsData && postsData.length > 0) {
      console.log('getPosts: First post data:', {
        id: postsData[0].id,
        likes_count: postsData[0].likes_count,
        comments_count: postsData[0].comments_count,
        content: postsData[0].content.substring(0, 50) + '...',
        post_likes: postsData[0].post_likes,
        post_comments: postsData[0].post_comments
      });
    }

    // Get actual counts from related tables and user's likes if authenticated
    if (currentUser && postsData) {
      const postIds = postsData.map(post => post.id);
      
      console.log('getPosts: Checking user likes for posts:', postIds.length);
      
      // Get user's likes and actual counts for all posts
      const [{ data: userLikes }, { data: likeCounts }, { data: commentCounts }] = await Promise.all([
        supabase
        .from('post_likes')
        .select('post_id')
        .eq('user_id', currentUser.id)
        .in('post_id', postIds),
        supabase
          .from('post_likes')
          .select('post_id')
          .in('post_id', postIds),
        supabase
          .from('post_comments')
          .select('post_id')
          .eq('is_deleted', false)
          .in('post_id', postIds)
      ]);
      
      const likedPostIds = new Set(userLikes?.map(like => like.post_id) || []);
      
      // Count likes and comments for each post
      const likeCountMap = new Map<string, number>();
      const commentCountMap = new Map<string, number>();
      
      (likeCounts || []).forEach(like => {
        likeCountMap.set(like.post_id, (likeCountMap.get(like.post_id) || 0) + 1);
      });
      
      (commentCounts || []).forEach(comment => {
        commentCountMap.set(comment.post_id, (commentCountMap.get(comment.post_id) || 0) + 1);
      });
      
      console.log('getPosts: User has liked posts:', Array.from(likedPostIds));
      console.log('getPosts: Like counts:', Object.fromEntries(likeCountMap));
      console.log('getPosts: Comment counts:', Object.fromEntries(commentCountMap));
      
      const postsWithLikes = postsData.map(post => ({
        ...post,
        user_has_liked: likedPostIds.has(post.id),
        // Use actual counts from related tables, fallback to post table counts
        likes_count: likeCountMap.get(post.id) || Number(post.likes_count) || 0,
        comments_count: commentCountMap.get(post.id) || Number(post.comments_count) || 0,
      }));
      
      console.log('getPosts: Final posts with likes:', postsWithLikes.length);
      if (postsWithLikes.length > 0) {
        console.log('getPosts: First post final data:', {
          id: postsWithLikes[0].id,
          likes_count: postsWithLikes[0].likes_count,
          comments_count: postsWithLikes[0].comments_count,
          user_has_liked: postsWithLikes[0].user_has_liked
        });
      }
      
      return postsWithLikes;
    }

    // For unauthenticated users, ensure counts are numbers
    const postsWithCounts = (postsData || []).map(post => ({
      ...post,
      likes_count: Number(post.likes_count) || 0,
      comments_count: Number(post.comments_count) || 0,
      user_has_liked: false,
    }));
    
    console.log('getPosts: Posts for unauthenticated user:', postsWithCounts.length);
    return postsWithCounts;
  } catch (error) {
    console.error('Error in getPosts:', error);
    throw error;
  }
};

export const getUserPosts = async (userId: string, limit = 50, offset = 0): Promise<Post[]> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const currentUser = await getCurrentUser();
    
    console.log('getUserPosts: Fetching posts for userId:', userId, 'limit:', limit);
    
    const { data: postsData, error } = await supabase
      .from('posts')
      .select(`
        *,
        profiles (
          id,
          name,
          username,
          avatar_url,
          verified,
          sports,
          position
        ),
        post_media (
          id,
          media_url,
          media_type
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);


    if (error) {
      console.error('Error fetching user posts:', error);
      throw new Error(error.message);
    }

    console.log('getUserPosts: Raw posts data from database:', postsData?.length || 0);
    if (postsData && postsData.length > 0) {
      console.log('getUserPosts: First post data:', {
        id: postsData[0].id,
        likes_count: postsData[0].likes_count,
        comments_count: postsData[0].comments_count,
        user_id: postsData[0].user_id
      });
    }

    // Get actual counts from related tables and user's likes if authenticated
    if (currentUser && postsData) {
      const postIds = postsData.map(post => post.id);
      
      // Get user's likes and actual counts for all posts
      const [{ data: userLikes }, { data: likeCounts }, { data: commentCounts }] = await Promise.all([
        supabase
          .from('post_likes')
          .select('post_id')
          .eq('user_id', currentUser.id)
          .in('post_id', postIds),
        supabase
          .from('post_likes')
          .select('post_id')
          .in('post_id', postIds),
        supabase
          .from('post_comments')
          .select('post_id')
          .eq('is_deleted', false)
          .in('post_id', postIds)
      ]);
      
      const likedPostIds = new Set(userLikes?.map(like => like.post_id) || []);
      
      // Count likes and comments for each post
      const likeCountMap = new Map<string, number>();
      const commentCountMap = new Map<string, number>();
      
      (likeCounts || []).forEach(like => {
        likeCountMap.set(like.post_id, (likeCountMap.get(like.post_id) || 0) + 1);
      });
      
      (commentCounts || []).forEach(comment => {
        commentCountMap.set(comment.post_id, (commentCountMap.get(comment.post_id) || 0) + 1);
      });
      
      const postsWithLikes = postsData.map(post => ({
        ...post,
        user_has_liked: likedPostIds.has(post.id),
        // Use actual counts from related tables
        likes_count: likeCountMap.get(post.id) || 0,
        comments_count: commentCountMap.get(post.id) || 0,
      }));
      
      console.log('getUserPosts: Final posts with likes:', postsWithLikes.length);
      return postsWithLikes;
    }

    // For unauthenticated users, get actual counts from related tables
    if (postsData && postsData.length > 0) {
      const postIds = postsData.map(post => post.id);
      
      const [{ data: likeCounts }, { data: commentCounts }] = await Promise.all([
        supabase
          .from('post_likes')
          .select('post_id')
          .in('post_id', postIds),
        supabase
          .from('post_comments')
          .select('post_id')
          .eq('is_deleted', false)
          .in('post_id', postIds)
      ]);
      
      // Count likes and comments for each post
      const likeCountMap = new Map<string, number>();
      const commentCountMap = new Map<string, number>();
      
      (likeCounts || []).forEach(like => {
        likeCountMap.set(like.post_id, (likeCountMap.get(like.post_id) || 0) + 1);
      });
      
      (commentCounts || []).forEach(comment => {
        commentCountMap.set(comment.post_id, (commentCountMap.get(comment.post_id) || 0) + 1);
      });
      
      const postsWithCounts = postsData.map(post => ({
        ...post,
        likes_count: likeCountMap.get(post.id) || 0,
        comments_count: commentCountMap.get(post.id) || 0,
        user_has_liked: false,
      }));
      
      return postsWithCounts;
    }
    
    return [];
  } catch (error) {
    console.error('Error in getUserPosts:', error);
    throw error;
  }
};

export const createPost = async (postData: {
  content: string;
  post_type: Post['post_type'];
  location?: string;
  sports?: string[];
  media?: { url: string; type: 'image' | 'video' }[];
}): Promise<Post> => {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Creating post with post_type:', postData.post_type);

    const { data, error } = await supabase
      .from('posts')
      .insert({
        user_id: user.id,
        content: postData.content,
        post_type: postData.post_type,
        location: postData.location || '',
        sports: postData.sports || [],
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating post:', error);
      throw new Error(error.message);
    }

    // If media is provided, insert it into post_media table
    if (postData.media && postData.media.length > 0) {
      const mediaInserts = postData.media.map(media => ({
        post_id: data.id,
        media_url: media.url,
        media_type: media.type,
        upload_platform: 'web', // Since this is running in web environment
      }));

      const { error: mediaError } = await supabase
        .from('post_media')
        .insert(mediaInserts);

      if (mediaError) {
        console.error('Error inserting post media:', mediaError);
        // Don't throw error here, post was created successfully
        console.warn('Post created but media insertion failed');
      } else {
        console.log('Post media inserted successfully');
      }
    }

    console.log('Post created successfully with type:', data.post_type);
    return data;
  } catch (error) {
    console.error('Error in createPost:', error);
    throw error;
  }
};

export const togglePostLike = async (postId: string): Promise<{ action: 'liked' | 'unliked' }> => {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    // Check if user has already liked this post
    const { data: existingLikes, error: checkError } = await supabase
      .from('post_likes')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (checkError) {
      throw new Error(`Failed to check like status: ${checkError.message}`);
    }

    const existingLike = existingLikes;

    if (existingLike) {
      // User has liked the post, so unlike it
      const { error: deleteError } = await supabase
        .from('post_likes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', user.id);

      if (deleteError) {
        throw new Error(`Failed to unlike post: ${deleteError.message}`);
      }

      return { action: 'unliked' };
    } else {
      // User hasn't liked the post, so like it
      const { error: insertError } = await supabase
        .from('post_likes')
        .insert({
          post_id: postId,
          user_id: user.id,
        })
        .select('id');

      if (insertError) {
        throw new Error(`Failed to like post: ${insertError.message}`);
      }

      return { action: 'liked' };
    }
  } catch (error) {
    console.error('Error toggling like:', error);
    throw error;
  }
};

// Test notification creation function
export const testNotificationSystem = async (): Promise<boolean> => {
  try {
    // Check if Supabase is configured first
    if (!isSupabaseConfigured()) {
      console.warn('testNotificationSystem: Supabase not configured');
      return false;
    }

    const user = await getCurrentUser();
    if (!user) {
      console.warn('testNotificationSystem: No authenticated user, skipping test');
      return false;
    }

    console.log('Testing notification system for user:', user.id);
    
    // Add timeout to prevent hanging
    const testPromise = supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .limit(1);
      
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Notification test timeout')), 5000)
    );
    
    const { error } = await Promise.race([
      testPromise,
      timeoutPromise
    ]) as any;

    if (error) {
      // Handle network errors gracefully
      if (error.message?.includes('Failed to fetch') || 
          error.message?.includes('Network request failed') ||
          error.message?.includes('Notification test timeout')) {
        console.warn('testNotificationSystem: Network error during test:', error.message);
      } else {
        console.warn('testNotificationSystem: Database error during test:', error.message);
      }
      return false;
    }

    console.log('testNotificationSystem: Test successful');
    return true;
  } catch (error) {
    // Handle network errors gracefully
    if (error instanceof Error && 
        (error.message.includes('Failed to fetch') || 
         error.message.includes('Network request failed') ||
         error.message.includes('Notification test timeout'))) {
      console.warn('testNotificationSystem: Network error:', error.message);
    } else {
      console.warn('testNotificationSystem: Unexpected error:', error);
    }
    return false;
  }
};

// Comments functions
export const getPostComments = async (postId: string): Promise<PostComment[]> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const { data, error } = await supabase
      .from('post_comments')
      .select(`
        *,
        profiles (
          id,
          name,
          avatar_url,
          verified
        )
      `)
      .eq('post_id', postId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching comments:', error);
      throw new Error(error.message);
    }

    return data || [];
  } catch (error) {
    console.error('Error in getPostComments:', error);
    throw error;
  }
};

export const addComment = async (postId: string, content: string): Promise<PostComment> => {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    const { data, error } = await supabase
      .from('post_comments')
      .insert({
        post_id: postId,
        user_id: user.id,
        content: content.trim(),
      })
      .select(`
        *,
        profiles (
          id,
          name,
          avatar_url,
          verified
        )
      `)
      .single();

    if (error) {
      console.error('Error adding comment:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in addComment:', error);
    throw error;
  }
};

export const updateComment = async (commentId: string, content: string): Promise<PostComment> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const { data, error } = await supabase
      .from('post_comments')
      .update({
        content: content.trim(),
        edited_at: new Date().toISOString(),
      })
      .eq('id', commentId)
      .select(`
        *,
        profiles (
          id,
          name,
          avatar_url,
          verified
        )
      `)
      .single();

    if (error) {
      console.error('Error updating comment:', error);
      throw new Error(error.message);
    }

    return data;
  } catch (error) {
    console.error('Error in updateComment:', error);
    throw error;
  }
};

export const deleteComment = async (commentId: string): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const { error } = await supabase
      .from('post_comments')
      .delete()
      .eq('id', commentId);

    if (error) {
      console.error('Error deleting comment:', error);
      throw new Error(error.message);
    }
  } catch (error) {
    console.error('Error in deleteComment:', error);
    throw error;
  }
};

// Search functions
export const searchProfilesByUsername = async (query: string, limit = 10): Promise<Profile[]> => {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .ilike('username', `%${query}%`)
      .limit(limit);

    if (error) {
      console.error('Error searching profiles:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in searchProfilesByUsername:', error);
    return [];
  }
};

export const getSuggestedProfiles = async (limit = 20): Promise<Profile[]> => {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Error fetching suggested profiles:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in getSuggestedProfiles:', error);
    return [];
  }
};

// Real-time subscriptions
export const subscribeToPostComments = (
  postId: string,
  onCommentAdded: (comment: PostComment) => void,
  onCommentUpdated: (comment: PostComment) => void,
  onCommentDeleted: (commentId: string) => void
) => {
  const subscription = supabase
    .channel(`post_comments:${postId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'post_comments',
        filter: `post_id=eq.${postId}`,
      },
      async (payload) => {
        const { data } = await supabase
          .from('post_comments')
          .select(`
            *,
            profiles (
              id,
              name,
              avatar_url,
              verified
            )
          `)
          .eq('id', payload.new.id)
          .single();

        if (data) {
          onCommentAdded(data);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'post_comments',
        filter: `post_id=eq.${postId}`,
      },
      async (payload) => {
        const { data } = await supabase
          .from('post_comments')
          .select(`
            *,
            profiles (
              id,
              name,
              avatar_url,
              verified
            )
          `)
          .eq('id', payload.new.id)
          .single();

        if (data) {
          onCommentUpdated(data);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'post_comments',
        filter: `post_id=eq.${postId}`,
      },
      (payload) => {
        onCommentDeleted(payload.old.id);
      }
    )
    .subscribe();

  return subscription;
};

// Utility functions
export const saveUserCustomStats = async (stats: any[]): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Saving custom stats for user:', user.id, stats);

    // Delete existing custom stats for this user
    const { error: deleteError } = await supabase
      .from('custom_stats')
      .delete()
      .eq('user_id', user.id);

    if (deleteError) {
      console.error('Error deleting existing custom stats:', deleteError);
      throw new Error('Failed to update custom stats');
    }

    // Insert new custom stats if any
    if (stats.length > 0) {
      const statsToInsert = stats
        .filter(stat => stat.name && stat.url)
        .map(stat => ({
          user_id: user.id,
          name: stat.name.trim(),
          url: stat.url.trim(),
        }));

      console.log('Inserting custom stats:', statsToInsert);

      if (statsToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from('custom_stats')
          .insert(statsToInsert);

        if (insertError) {
          console.error('Error inserting custom stats:', insertError);
          throw new Error('Failed to save custom stats');
        }
      }
    }

    console.log('Custom stats saved successfully');
  } catch (error) {
    console.error('Error in saveUserCustomStats:', error);
    throw error;
  }
};

export const saveUserExperiences = async (experiences: any[]): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Saving experiences for user:', user.id, experiences);

    // Delete existing experiences for this user
    const { error: deleteError } = await supabase
      .from('experiences')
      .delete()
      .eq('user_id', user.id);

    if (deleteError) {
      console.error('Error deleting existing experiences:', deleteError);
      throw new Error('Failed to update experiences');
    }

    // Insert new experiences if any
    if (experiences.length > 0) {
      const experiencesToInsert = experiences
        .filter(exp => exp.organization && exp.role && exp.sport && exp.timeFrom && exp.timeTo)
        .map(exp => ({
          user_id: user.id,
          organization: exp.organization.trim(),
          role: exp.role.trim(),
          sport: exp.sport.trim(),
          time_from: exp.timeFrom.trim(),
          time_to: exp.timeTo.trim(),
        }));

      console.log('Inserting experiences:', experiencesToInsert);

      if (experiencesToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from('experiences')
          .insert(experiencesToInsert);

        if (insertError) {
          console.error('Error inserting experiences:', insertError);
          throw new Error('Failed to save experiences');
        }
      }
    }

    console.log('Experiences saved successfully');
  } catch (error) {
    console.error('Error in saveUserExperiences:', error);
    throw error;
  }
};

// Delete a specific experience
export const deleteUserExperience = async (experienceId: string): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Deleting experience:', experienceId, 'for user:', user.id);

    const { error } = await supabase
      .from('experiences')
      .delete()
      .eq('id', experienceId)
      .eq('user_id', user.id); // Ensure user can only delete their own experiences

    if (error) {
      console.error('Error deleting experience:', error);
      throw new Error('Failed to delete experience');
    }

    console.log('Experience deleted successfully');
  } catch (error) {
    console.error('Error in deleteUserExperience:', error);
    throw error;
  }
};

// Update a specific experience
export const updateUserExperience = async (experienceId: string, experienceData: {
  organization: string;
  role: string;
  sport: string;
  time_from: string;
  time_to: string;
}): Promise<void> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Updating experience:', experienceId, 'for user:', user.id, experienceData);

    const { error } = await supabase
      .from('experiences')
      .update({
        organization: experienceData.organization.trim(),
        role: experienceData.role.trim(),
        sport: experienceData.sport.trim(),
        time_from: experienceData.time_from.trim(),
        time_to: experienceData.time_to.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', experienceId)
      .eq('user_id', user.id); // Ensure user can only update their own experiences

    if (error) {
      console.error('Error updating experience:', error);
      throw new Error('Failed to update experience');
    }

    console.log('Experience updated successfully');
  } catch (error) {
    console.error('Error in updateUserExperience:', error);
    throw error;
  }
};

// Add a new experience
export const addUserExperience = async (experienceData: {
  organization: string;
  role: string;
  sport: string;
  time_from: string;
  time_to: string;
}): Promise<string> => {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase not configured');
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    console.log('Adding new experience for user:', user.id, experienceData);

    const { data, error } = await supabase
      .from('experiences')
      .insert({
        user_id: user.id,
        organization: experienceData.organization.trim(),
        role: experienceData.role.trim(),
        sport: experienceData.sport.trim(),
        time_from: experienceData.time_from.trim(),
        time_to: experienceData.time_to.trim(),
      })
      .select('id')
      .single();

    if (error) {
      console.error('Error adding experience:', error);
      throw new Error('Failed to add experience');
    }

    console.log('Experience added successfully:', data.id);
    return data.id;
  } catch (error) {
    console.error('Error in addUserExperience:', error);
    throw error;
  }
};
export const saveAgencyAthletes = async (athletes: any[]): Promise<void> => {
  // Implementation for agency athletes
  console.log('Saving agency athletes:', athletes);
};

// Additional helper functions for profile management
export const getProfileStats = async (userId: string): Promise<any> => {
  // Implementation for profile stats
  console.log('Getting profile stats for user:', userId);
  return null;
};

export const getUserCustomStats = async (userId: string): Promise<any[]> => {
  if (!isSupabaseConfigured()) {
    console.log('Supabase not configured for getUserCustomStats');
    return [];
  }

  try {
    console.log('getUserCustomStats: Loading custom stats for userId:', userId);
    const { data, error } = await supabase
      .from('custom_stats')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('getUserCustomStats: Database error:', error);
      return [];
    }

    console.log('getUserCustomStats: Raw data from database:', data);
    console.log('getUserCustomStats: Number of records found:', data?.length || 0);
    
    if (data && data.length > 0) {
      console.log('getUserCustomStats: First stat record:', data[0]);
    }
    
    return data || [];
  } catch (error) {
    console.error('getUserCustomStats: Catch block error:', error);
    return [];
  }
};

export const getUserExperiences = async (userId: string): Promise<any[]> => {
  if (!isSupabaseConfigured()) {
    console.log('Supabase not configured for getUserExperiences');
    return [];
  }

  try {
    console.log('getUserExperiences: Loading experiences for userId:', userId);
    const { data, error } = await supabase
      .from('experiences')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('getUserExperiences: Database error:', error);
      return [];
    }

    console.log('getUserExperiences: Raw data from database:', data);
    console.log('getUserExperiences: Number of records found:', data?.length || 0);
    
    if (data && data.length > 0) {
      console.log('getUserExperiences: First experience record:', data[0]);
    }
    
    return data || [];
  } catch (error) {
    console.error('getUserExperiences: Catch block error:', error);
    return [];
  }
};

export const areUsersConnected = async (otherUserId: string): Promise<boolean> => {
  if (!isSupabaseConfigured()) {
    return false;
  }

  try {
    const user = await getCurrentUser();
    if (!user) return false;

    const { data, error } = await supabase
      .from('connections')
      .select('id')
      .or(`and(follower_id.eq.${user.id},following_id.eq.${otherUserId}),and(follower_id.eq.${otherUserId},following_id.eq.${user.id})`)
      .limit(1);

    if (error) {
      console.error('Error checking connection:', error);
      return false;
    }

    return (data && data.length > 0) || false;
  } catch (error) {
    console.error('Error in areUsersConnected:', error);
    return false;
  }
};

export const getUserConnections = async (userId: string, limit = 50, offset = 0): Promise<any[]> => {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('connections')
      .select(`
        *,
        follower:follower_id(id, name, avatar_url, verified, sports, position, location),
        following:following_id(id, name, avatar_url, verified, sports, position, location)
      `)
      .or(`follower_id.eq.${userId},following_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error getting connections:', error);
      return [];
    }

    // Transform the data to return the other user's profile
    const connections = (data || []).map((connection, index) => {
      const otherUser = connection.follower_id === userId ? connection.following : connection.follower;
      return {
        ...otherUser,
        sport: otherUser.sports && otherUser.sports.length > 0 ? otherUser.sports[0] : 'N/A',
        connection_id: connection.id, // Add unique connection ID
        unique_key: `${connection.id}-${otherUser.id}-${index}` // Ensure unique key
      };
    });

    // Remove duplicates based on user ID
    const uniqueConnections = connections.filter((connection, index, self) => 
      index === self.findIndex(c => c.id === connection.id)
    );
    return uniqueConnections;
  } catch (error) {
    console.error('Error in getUserConnections:', error);
    return [];
  }
};

export const searchProfiles = async (query: string, limit = 10): Promise<Profile[]> => {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    // Add timeout to prevent hanging
    const searchPromise = supabase
      .from('profiles')
      .select('*')
      .or(`name.ilike.%${query}%,username.ilike.%${query}%,location.ilike.%${query}%`)
      .limit(limit);
      
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Search timeout')), 8000)
    );
    
    const { data, error } = await Promise.race([
      searchPromise,
      timeoutPromise
    ]) as any;

    if (error) {
      if (error.message?.includes('Failed to fetch') || 
          error.message?.includes('Network request failed') ||
          error.message?.includes('Search timeout')) {
        console.warn('Network error searching profiles:', error.message);
      } else {
        console.error('Error searching profiles:', error);
      }
      return [];
    }

    return data || [];
  } catch (error) {
    if (error instanceof Error && 
        (error.message.includes('Failed to fetch') || 
         error.message.includes('Network request failed') ||
         error.message.includes('Search timeout'))) {
      console.warn('Network error in searchProfiles:', error.message);
    } else {
      console.error('Error in searchProfiles:', error);
    }
    return [];
  }
};