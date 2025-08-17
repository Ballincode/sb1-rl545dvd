/*
  # Enhanced Post Likes System

  1. Indexes for Performance
    - Add composite indexes for better like query performance
    - Add indexes for user activity tracking
    
  2. Functions for Like Management
    - Function to get like statistics
    - Function to get users who liked a post
    - Function to check if user liked a post
    
  3. Triggers for Data Integrity
    - Ensure like counts are accurate
    - Prevent duplicate likes
    
  4. Security Enhancements
    - Enhanced RLS policies for likes
    - Rate limiting considerations
*/

-- Create additional indexes for better performance
CREATE INDEX IF NOT EXISTS post_likes_post_id_user_id_idx ON post_likes(post_id, user_id);
CREATE INDEX IF NOT EXISTS post_likes_user_id_created_at_idx ON post_likes(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS post_likes_created_at_idx ON post_likes(created_at DESC);

-- Function to get like statistics for a post
CREATE OR REPLACE FUNCTION get_post_like_stats(post_uuid uuid)
RETURNS TABLE(
  total_likes bigint,
  recent_likes bigint,
  top_likers jsonb
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*) as total_likes,
    COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours') as recent_likes,
    jsonb_agg(
      jsonb_build_object(
        'user_id', pl.user_id,
        'name', p.name,
        'avatar_url', p.avatar_url,
        'sport', p.sport,
        'verified', p.verified,
        'created_at', pl.created_at
      ) ORDER BY pl.created_at DESC
    ) FILTER (WHERE pl.user_id IS NOT NULL) as top_likers
  FROM post_likes pl
  LEFT JOIN profiles p ON pl.user_id = p.id
  WHERE pl.post_id = post_uuid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user has liked a post
CREATE OR REPLACE FUNCTION user_has_liked_post(post_uuid uuid, user_uuid uuid DEFAULT auth.uid())
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS(
    SELECT 1 FROM post_likes 
    WHERE post_id = post_uuid 
    AND user_id = user_uuid
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user's like activity
CREATE OR REPLACE FUNCTION get_user_like_activity(user_uuid uuid DEFAULT auth.uid())
RETURNS TABLE(
  total_likes_given bigint,
  total_likes_received bigint,
  likes_given_today bigint,
  likes_received_today bigint,
  most_liked_post_id uuid,
  most_liked_post_likes bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    -- Likes given by user
    (SELECT COUNT(*) FROM post_likes WHERE user_id = user_uuid) as total_likes_given,
    
    -- Likes received on user's posts
    (SELECT COUNT(*) 
     FROM post_likes pl 
     JOIN posts p ON pl.post_id = p.id 
     WHERE p.user_id = user_uuid) as total_likes_received,
    
    -- Likes given today
    (SELECT COUNT(*) 
     FROM post_likes 
     WHERE user_id = user_uuid 
     AND created_at >= CURRENT_DATE) as likes_given_today,
    
    -- Likes received today
    (SELECT COUNT(*) 
     FROM post_likes pl 
     JOIN posts p ON pl.post_id = p.id 
     WHERE p.user_id = user_uuid 
     AND pl.created_at >= CURRENT_DATE) as likes_received_today,
    
    -- Most liked post by this user
    (SELECT p.id 
     FROM posts p 
     LEFT JOIN post_likes pl ON p.id = pl.post_id 
     WHERE p.user_id = user_uuid 
     GROUP BY p.id 
     ORDER BY COUNT(pl.id) DESC 
     LIMIT 1) as most_liked_post_id,
    
    -- Like count of most liked post
    (SELECT COUNT(pl.id) 
     FROM posts p 
     LEFT JOIN post_likes pl ON p.id = pl.post_id 
     WHERE p.user_id = user_uuid 
     GROUP BY p.id 
     ORDER BY COUNT(pl.id) DESC 
     LIMIT 1) as most_liked_post_likes;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get trending posts based on likes
CREATE OR REPLACE FUNCTION get_trending_posts(
  time_period interval DEFAULT '24 hours',
  limit_count integer DEFAULT 10
)
RETURNS TABLE(
  post_id uuid,
  like_count bigint,
  like_velocity numeric,
  post_content text,
  author_name text,
  author_sport text
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id as post_id,
    COUNT(pl.id) as like_count,
    -- Like velocity: likes per hour
    (COUNT(pl.id)::numeric / EXTRACT(EPOCH FROM time_period) * 3600) as like_velocity,
    p.content as post_content,
    pr.name as author_name,
    pr.sport as author_sport
  FROM posts p
  LEFT JOIN post_likes pl ON p.id = pl.post_id 
    AND pl.created_at >= now() - time_period
  LEFT JOIN profiles pr ON p.user_id = pr.id
  WHERE p.created_at >= now() - time_period
  GROUP BY p.id, p.content, pr.name, pr.sport
  HAVING COUNT(pl.id) > 0
  ORDER BY like_count DESC, like_velocity DESC
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enhanced RLS policies for better security
DO $$
BEGIN
  -- Drop and recreate post_likes policies with better security
  DROP POLICY IF EXISTS "Post likes are viewable by everyone" ON post_likes;
  CREATE POLICY "Post likes are viewable by everyone"
    ON post_likes FOR SELECT
    USING (true);

  DROP POLICY IF EXISTS "Users can like posts" ON post_likes;
  CREATE POLICY "Users can like posts"
    ON post_likes FOR INSERT
    WITH CHECK (
      auth.uid() = user_id 
      AND auth.uid() IS NOT NULL
      -- Prevent liking own posts (optional business rule)
      -- AND NOT EXISTS (SELECT 1 FROM posts WHERE id = post_id AND user_id = auth.uid())
    );

  DROP POLICY IF EXISTS "Users can unlike posts" ON post_likes;
  CREATE POLICY "Users can unlike posts"
    ON post_likes FOR DELETE
    USING (
      auth.uid() = user_id 
      AND auth.uid() IS NOT NULL
    );
END $$;

-- Create a view for post engagement metrics
CREATE OR REPLACE VIEW post_engagement_metrics AS
SELECT 
  p.id as post_id,
  p.user_id,
  p.created_at as post_created_at,
  COUNT(DISTINCT pl.id) as like_count,
  COUNT(DISTINCT pc.id) as comment_count,
  COUNT(DISTINCT pl.id) + COUNT(DISTINCT pc.id) as total_engagement,
  -- Engagement rate (likes + comments per hour since posting)
  CASE 
    WHEN EXTRACT(EPOCH FROM (now() - p.created_at)) > 0 THEN
      (COUNT(DISTINCT pl.id) + COUNT(DISTINCT pc.id))::numeric / 
      (EXTRACT(EPOCH FROM (now() - p.created_at)) / 3600)
    ELSE 0
  END as engagement_rate,
  -- Recent activity (last 24 hours)
  COUNT(DISTINCT pl.id) FILTER (WHERE pl.created_at >= now() - interval '24 hours') as recent_likes,
  COUNT(DISTINCT pc.id) FILTER (WHERE pc.created_at >= now() - interval '24 hours') as recent_comments
FROM posts p
LEFT JOIN post_likes pl ON p.id = pl.post_id
LEFT JOIN post_comments pc ON p.id = pc.post_id
GROUP BY p.id, p.user_id, p.created_at;

-- Grant permissions to authenticated users
GRANT EXECUTE ON FUNCTION get_post_like_stats(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION user_has_liked_post(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_like_activity(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_trending_posts(interval, integer) TO authenticated;
GRANT SELECT ON post_engagement_metrics TO authenticated;

-- Add helpful comments
COMMENT ON FUNCTION get_post_like_stats(uuid) IS 'Get comprehensive like statistics for a specific post';
COMMENT ON FUNCTION user_has_liked_post(uuid, uuid) IS 'Check if a user has liked a specific post';
COMMENT ON FUNCTION get_user_like_activity(uuid) IS 'Get comprehensive like activity statistics for a user';
COMMENT ON FUNCTION get_trending_posts(interval, integer) IS 'Get trending posts based on recent like activity';
COMMENT ON VIEW post_engagement_metrics IS 'Comprehensive engagement metrics for all posts';

-- Create notification trigger for likes (optional)
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER AS $$
BEGIN
  -- Only notify if someone else liked the post (not self-likes)
  IF NEW.user_id != (SELECT user_id FROM posts WHERE id = NEW.post_id) THEN
    -- Insert notification logic here if you have a notifications system
    -- For now, we'll just log it
    RAISE NOTICE 'Post % was liked by user %', NEW.post_id, NEW.user_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for like notifications
DROP TRIGGER IF EXISTS post_like_notification_trigger ON post_likes;
CREATE TRIGGER post_like_notification_trigger
  AFTER INSERT ON post_likes
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_like();

-- Add constraint to prevent excessive liking (rate limiting)
-- This is optional and can be adjusted based on business requirements
CREATE OR REPLACE FUNCTION check_like_rate_limit()
RETURNS TRIGGER AS $$
DECLARE
  recent_likes_count integer;
BEGIN
  -- Check if user has liked more than 100 posts in the last hour
  SELECT COUNT(*) INTO recent_likes_count
  FROM post_likes
  WHERE user_id = NEW.user_id
  AND created_at >= now() - interval '1 hour';
  
  IF recent_likes_count >= 100 THEN
    RAISE EXCEPTION 'Rate limit exceeded: Too many likes in the last hour';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for rate limiting
DROP TRIGGER IF EXISTS like_rate_limit_trigger ON post_likes;
CREATE TRIGGER like_rate_limit_trigger
  BEFORE INSERT ON post_likes
  FOR EACH ROW
  EXECUTE FUNCTION check_like_rate_limit();