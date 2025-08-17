import { useState, useEffect } from 'react';
import { Post, getUserPosts, togglePostLike } from '@/lib/supabase';

export const useUserPosts = (userId?: string) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchUserPosts = async (isRefresh = false) => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      // Fetch more posts to ensure we get all user posts
      const fetchedPosts = await getUserPosts(userId, 100, 0); // Increased limit to 100
      setPosts(fetchedPosts);
      console.log(`Fetched ${fetchedPosts.length} posts for user ${userId}`);
    } catch (err) {
      console.error('Error fetching user posts:', err);
      
      // Provide more user-friendly error messages
      let errorMessage = 'Failed to fetch posts';
      if (err instanceof Error) {
        if (err.message.includes('check your internet connection')) {
          errorMessage = 'Connection issue. Please check your internet and try again.';
        } else if (err.message.includes('Failed to fetch')) {
          errorMessage = 'Network error. Please try refreshing the page.';
        } else {
          errorMessage = err.message;
        }
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const likePost = async (postId: string) => {
    try {
      // Make the actual API call first
      const result = await togglePostLike(postId);
      return result;
    } catch (err) {
      console.error('Error toggling like:', err);
      throw err;
    }
  };

  // Function to refresh posts (useful after creating a new post)
  const refreshPosts = () => {
    fetchUserPosts(true);
  };

  // Function to update a specific post in the feed
  const updatePostInFeed = (postId: string, updates: Partial<Post>) => {
    console.log('Updating user post in feed:', postId, updates);
    setPosts(prevPosts => 
      prevPosts.map(post => 
        post.id === postId ? { 
          ...post, 
          ...updates,
          // Ensure counts are always numbers and non-negative
          likes_count: updates.likes_count !== undefined ? 
            Math.max(0, Number(updates.likes_count)) : post.likes_count,
          comments_count: updates.comments_count !== undefined ? 
            Math.max(0, Number(updates.comments_count)) : post.comments_count
        } : post
      )
    );
  };

  useEffect(() => {
    console.log('useUserPosts: userId changed to:', userId);
    fetchUserPosts();
  }, [userId]);

  return {
    posts,
    loading,
    error,
    refreshing,
    likePost,
    refreshPosts,
    updatePostInFeed,
    refresh: () => fetchUserPosts(true),
  };
};