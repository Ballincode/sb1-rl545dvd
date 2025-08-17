import { useState, useEffect } from 'react';
import { Post, getPosts, createPost, togglePostLike } from '@/lib/supabase';

export const usePosts = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPosts = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      // Check if Supabase is properly configured
      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
      
      if (!supabaseUrl || !supabaseAnonKey) {
        console.warn('Supabase environment variables not found');
        setPosts([]);
        return;
      }

      const fetchedPosts = await getPosts();
      setPosts(fetchedPosts);
    } catch (err) {
      console.error('Error fetching posts:', err);
      
      // Provide more user-friendly error messages
      let errorMessage = 'Failed to fetch posts';
      if (err instanceof Error) {
        if (err.message.includes('Supabase is not configured')) {
          errorMessage = 'Database connection not configured. Please connect to Supabase.';
        } else if (err.message.includes('check your internet connection')) {
          errorMessage = 'Connection issue. Please check your internet and try again.';
        } else if (err.message.includes('Failed to fetch')) {
          errorMessage = 'Database connection failed. Please connect to Supabase or check your connection.';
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

  const createNewPost = async (postData: {
    content: string;
    post_type: Post['post_type'];
    location?: string;
    sports?: string[];
    media?: { url: string; type: 'image' | 'video' }[];
  }) => {
    try {
      const newPost = await createPost(postData);
      
      // Immediately refresh posts to show the new post at the top
      await fetchPosts(true);
      
      return newPost;
    } catch (err) {
      console.error('Error creating post:', err);
      throw err;
    }
  };

  const likePost = async (postId: string) => {
    try {
      // Make the actual API call
      const result = await togglePostLike(postId);
      return result;
    } catch (err) {
      console.error('Error toggling like:', err);
      throw err;
    }
  };

  // Function to add a new post to the beginning of the feed (for real-time updates)
  const addNewPostToFeed = (newPost: Post) => {
    setPosts(prevPosts => [newPost, ...prevPosts]);
  };

  // Function to get the latest posts (useful for refreshing after posting)
  const getLatestPosts = async () => {
    try {
      const latestPosts = await getPosts(10, 0); // Get latest 10 posts
      setPosts(latestPosts);
      return latestPosts;
    } catch (err) {
      console.error('Error fetching latest posts:', err);
      throw err;
    }
  };

  // Function to update a specific post in the feed
  const updatePostInFeed = (postId: string, updates: Partial<Post>) => {
    console.log('Updating post in feed:', postId, updates);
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

  // Function to remove a post from the feed
  const removePostFromFeed = (postId: string) => {
    setPosts(prevPosts => prevPosts.filter(post => post.id !== postId));
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  return {
    posts,
    loading,
    error,
    refreshing,
    fetchPosts,
    createNewPost,
    likePost,
    addNewPostToFeed,
    getLatestPosts,
    updatePostInFeed,
    removePostFromFeed,
    refresh: () => fetchPosts(true),
  };
};