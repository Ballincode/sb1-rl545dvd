/*
  # Enhance Comments System with Advanced Features

  1. Enhanced Comments Table
    - Add comment metadata and tracking
    - Add comment threading support (for future replies)
    - Add comment moderation features
    
  2. Comment Likes System
    - Create comment_likes table for liking comments
    - Add RLS policies for comment likes
    
  3. Performance Optimizations
    - Add indexes for better comment query performance
    - Add functions for comment statistics
    
  4. Real-time Features
    - Ensure proper RLS for real-time subscriptions
    - Add comment notification triggers
*/

-- Add enhanced columns to post_comments table
DO $$
BEGIN
  -- Add parent_id for comment threading (replies)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'parent_id'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN parent_id uuid REFERENCES post_comments(id) ON DELETE CASCADE;
  END IF;

  -- Add edit tracking
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'edited_at'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN edited_at timestamptz;
  END IF;

  -- Add moderation status
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'is_deleted'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN is_deleted boolean DEFAULT false;
  END IF;

  -- Add like count for performance
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'likes_count'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN likes_count integer DEFAULT 0;
  END IF;

  -- Add reply count for threading
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'replies_count'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN replies_count integer DEFAULT 0;
  END IF;
END $$;

-- Create comment_likes table
CREATE TABLE IF NOT EXISTS comment_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid REFERENCES post_comments(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(comment_id, user_id)
);

-- Enable RLS on comment_likes
ALTER TABLE comment_likes ENABLE ROW LEVEL SECURITY;

-- Comment likes policies
CREATE POLICY "Comment likes are viewable by everyone"
  ON comment_likes FOR SELECT
  USING (true);

CREATE POLICY "Users can like comments"
  ON comment_likes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unlike comments"
  ON comment_likes FOR DELETE
  USING (auth.uid() = user_id);

-- Add constraints for data integrity
DO $$
BEGIN
  -- Ensure comment content is not empty
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'post_comments_content_check'
  ) THEN
    ALTER TABLE post_comments ADD CONSTRAINT post_comments_content_check 
    CHECK (length(trim(content)) > 0 AND length(content) <= 500);
  END IF;

  -- Ensure likes count is non-negative
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'post_comments_likes_count_check'
  ) THEN
    ALTER TABLE post_comments ADD CONSTRAINT post_comments_likes_count_check 
    CHECK (likes_count >= 0);
  END IF;

  -- Ensure replies count is non-negative
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'post_comments_replies_count_check'
  ) THEN
    ALTER TABLE post_comments ADD CONSTRAINT post_comments_replies_count_check 
    CHECK (replies_count >= 0);
  END IF;
END $$;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS comment_likes_comment_id_idx ON comment_likes(comment_id);
CREATE INDEX IF NOT EXISTS comment_likes_user_id_idx ON comment_likes(user_id);
CREATE INDEX IF NOT EXISTS post_comments_parent_id_idx ON post_comments(parent_id);
CREATE INDEX IF NOT EXISTS post_comments_is_deleted_idx ON post_comments(is_deleted);

-- Function to update comment like counts
CREATE OR REPLACE FUNCTION update_comment_likes_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE post_comments 
    SET likes_count = likes_count + 1 
    WHERE id = NEW.comment_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE post_comments 
    SET likes_count = GREATEST(0, likes_count - 1) 
    WHERE id = OLD.comment_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for comment like counts
DROP TRIGGER IF EXISTS update_comment_likes_count_trigger ON comment_likes;
CREATE TRIGGER update_comment_likes_count_trigger
  AFTER INSERT OR DELETE ON comment_likes
  FOR EACH ROW
  EXECUTE FUNCTION update_comment_likes_count();

-- Function to update reply counts
CREATE OR REPLACE FUNCTION update_comment_replies_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.parent_id IS NOT NULL THEN
    UPDATE post_comments 
    SET replies_count = replies_count + 1 
    WHERE id = NEW.parent_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' AND OLD.parent_id IS NOT NULL THEN
    UPDATE post_comments 
    SET replies_count = GREATEST(0, replies_count - 1) 
    WHERE id = OLD.parent_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' AND OLD.parent_id IS DISTINCT FROM NEW.parent_id THEN
    -- Handle parent change (rare case)
    IF OLD.parent_id IS NOT NULL THEN
      UPDATE post_comments 
      SET replies_count = GREATEST(0, replies_count - 1) 
      WHERE id = OLD.parent_id;
    END IF;
    IF NEW.parent_id IS NOT NULL THEN
      UPDATE post_comments 
      SET replies_count = replies_count + 1 
      WHERE id = NEW.parent_id;
    END IF;
    RETURN NEW;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create trigger for reply counts
DROP TRIGGER IF EXISTS update_comment_replies_count_trigger ON post_comments;
CREATE TRIGGER update_comment_replies_count_trigger
  AFTER INSERT OR UPDATE OR DELETE ON post_comments
  FOR EACH ROW
  EXECUTE FUNCTION update_comment_replies_count();

-- Function to update edited_at timestamp
CREATE OR REPLACE FUNCTION update_comment_edited_at()
RETURNS TRIGGER AS $$
BEGIN
  -- Only update edited_at if content actually changed
  IF OLD.content IS DISTINCT FROM NEW.content THEN
    NEW.edited_at = now();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for edited_at
DROP TRIGGER IF EXISTS update_comment_edited_at_trigger ON post_comments;
CREATE TRIGGER update_comment_edited_at_trigger
  BEFORE UPDATE ON post_comments
  FOR EACH ROW
  EXECUTE FUNCTION update_comment_edited_at();

-- Function to get comment statistics
CREATE OR REPLACE FUNCTION get_comment_stats(post_uuid uuid DEFAULT NULL, user_uuid uuid DEFAULT NULL)
RETURNS TABLE(
  total_comments bigint,
  total_replies bigint,
  total_likes bigint,
  user_comments bigint,
  user_likes_given bigint,
  user_likes_received bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*) FILTER (WHERE pc.parent_id IS NULL AND NOT pc.is_deleted) as total_comments,
    COUNT(*) FILTER (WHERE pc.parent_id IS NOT NULL AND NOT pc.is_deleted) as total_replies,
    COALESCE(SUM(pc.likes_count), 0) as total_likes,
    COUNT(*) FILTER (WHERE pc.user_id = user_uuid AND NOT pc.is_deleted) as user_comments,
    COUNT(cl.id) FILTER (WHERE cl.user_id = user_uuid) as user_likes_given,
    COALESCE(SUM(pc.likes_count) FILTER (WHERE pc.user_id = user_uuid), 0) as user_likes_received
  FROM post_comments pc
  LEFT JOIN comment_likes cl ON pc.id = cl.comment_id
  WHERE (post_uuid IS NULL OR pc.post_id = post_uuid)
    AND (user_uuid IS NULL OR pc.user_id = user_uuid OR cl.user_id = user_uuid);
END;
$$ LANGUAGE plpgsql;

-- Function to soft delete comments (for moderation)
CREATE OR REPLACE FUNCTION soft_delete_comment(comment_uuid uuid)
RETURNS boolean AS $$
DECLARE
  comment_exists boolean;
BEGIN
  -- Check if comment exists and user owns it
  SELECT EXISTS(
    SELECT 1 FROM post_comments 
    WHERE id = comment_uuid 
    AND user_id = auth.uid()
    AND NOT is_deleted
  ) INTO comment_exists;
  
  IF NOT comment_exists THEN
    RETURN false;
  END IF;
  
  -- Soft delete the comment
  UPDATE post_comments 
  SET is_deleted = true, content = '[deleted]'
  WHERE id = comment_uuid;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get comment thread (for replies)
CREATE OR REPLACE FUNCTION get_comment_thread(parent_comment_uuid uuid)
RETURNS TABLE(
  id uuid,
  content text,
  user_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  edited_at timestamptz,
  likes_count integer,
  level integer
) AS $$
BEGIN
  RETURN QUERY
  WITH RECURSIVE comment_tree AS (
    -- Base case: get the parent comment
    SELECT 
      pc.id,
      pc.content,
      pc.user_id,
      pc.created_at,
      pc.updated_at,
      pc.edited_at,
      pc.likes_count,
      0 as level
    FROM post_comments pc
    WHERE pc.id = parent_comment_uuid
      AND NOT pc.is_deleted
    
    UNION ALL
    
    -- Recursive case: get replies
    SELECT 
      pc.id,
      pc.content,
      pc.user_id,
      pc.created_at,
      pc.updated_at,
      pc.edited_at,
      pc.likes_count,
      ct.level + 1
    FROM post_comments pc
    INNER JOIN comment_tree ct ON pc.parent_id = ct.id
    WHERE NOT pc.is_deleted
      AND ct.level < 3 -- Limit nesting to 3 levels
  )
  SELECT * FROM comment_tree
  ORDER BY level, created_at;
END;
$$ LANGUAGE plpgsql;

-- Update existing RLS policies to handle soft deletion
DROP POLICY IF EXISTS "Post comments are viewable by everyone" ON post_comments;
CREATE POLICY "Post comments are viewable by everyone"
  ON post_comments FOR SELECT
  USING (NOT is_deleted);

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_comment_stats(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION soft_delete_comment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_comment_thread(uuid) TO authenticated;

-- Add helpful comments
COMMENT ON TABLE comment_likes IS 'Stores likes for individual comments';
COMMENT ON COLUMN post_comments.parent_id IS 'References parent comment for threading/replies';
COMMENT ON COLUMN post_comments.edited_at IS 'Timestamp when comment was last edited';
COMMENT ON COLUMN post_comments.is_deleted IS 'Soft deletion flag for moderation';
COMMENT ON COLUMN post_comments.likes_count IS 'Cached count of likes for performance';
COMMENT ON COLUMN post_comments.replies_count IS 'Cached count of replies for performance';

-- Initialize likes_count for existing comments
UPDATE post_comments 
SET likes_count = (
  SELECT COUNT(*) 
  FROM comment_likes 
  WHERE comment_likes.comment_id = post_comments.id
)
WHERE likes_count = 0;