/*
  # Fix Comments System

  1. Ensure all comment functions exist and work properly
  2. Fix any missing triggers or constraints
  3. Add proper error handling for comment operations
  4. Ensure RLS policies are correctly configured
*/

-- Ensure the post_comments table has all required columns
DO $$
BEGIN
  -- Add parent_id for comment threading (replies) if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'parent_id'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN parent_id uuid REFERENCES post_comments(id) ON DELETE CASCADE;
  END IF;

  -- Add edit tracking if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'edited_at'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN edited_at timestamptz;
  END IF;

  -- Add moderation status if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'is_deleted'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN is_deleted boolean DEFAULT false;
  END IF;

  -- Add like count for performance if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'likes_count'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN likes_count integer DEFAULT 0;
  END IF;

  -- Add reply count for threading if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_comments' AND column_name = 'replies_count'
  ) THEN
    ALTER TABLE post_comments ADD COLUMN replies_count integer DEFAULT 0;
  END IF;
END $$;

-- Create comment_likes table if it doesn't exist
CREATE TABLE IF NOT EXISTS comment_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid REFERENCES post_comments(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(comment_id, user_id)
);

-- Enable RLS on comment_likes
ALTER TABLE comment_likes ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist and recreate them
DO $$
BEGIN
  -- Comment likes policies
  DROP POLICY IF EXISTS "Comment likes are viewable by everyone" ON comment_likes;
  CREATE POLICY "Comment likes are viewable by everyone"
    ON comment_likes FOR SELECT
    USING (true);

  DROP POLICY IF EXISTS "Users can like comments" ON comment_likes;
  CREATE POLICY "Users can like comments"
    ON comment_likes FOR INSERT
    WITH CHECK (auth.uid() = user_id);

  DROP POLICY IF EXISTS "Users can unlike comments" ON comment_likes;
  CREATE POLICY "Users can unlike comments"
    ON comment_likes FOR DELETE
    USING (auth.uid() = user_id);

  -- Update post_comments policies to handle soft deletion
  DROP POLICY IF EXISTS "Post comments are viewable by everyone" ON post_comments;
  CREATE POLICY "Post comments are viewable by everyone"
    ON post_comments FOR SELECT
    USING (NOT is_deleted);

  DROP POLICY IF EXISTS "Users can insert their own comments" ON post_comments;
  CREATE POLICY "Users can insert their own comments"
    ON post_comments FOR INSERT
    WITH CHECK (auth.uid() = user_id);

  DROP POLICY IF EXISTS "Users can update their own comments" ON post_comments;
  CREATE POLICY "Users can update their own comments"
    ON post_comments FOR UPDATE
    USING (auth.uid() = user_id);

  DROP POLICY IF EXISTS "Users can delete their own comments" ON post_comments;
  CREATE POLICY "Users can delete their own comments"
    ON post_comments FOR DELETE
    USING (auth.uid() = user_id);
END $$;

-- Add constraints for data integrity
DO $$
BEGIN
  -- Ensure comment content is not empty and within limits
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
CREATE INDEX IF NOT EXISTS comment_likes_comment_id_user_id_key ON comment_likes(comment_id, user_id);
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

-- Initialize likes_count for existing comments
UPDATE post_comments 
SET likes_count = COALESCE((
  SELECT COUNT(*) 
  FROM comment_likes 
  WHERE comment_likes.comment_id = post_comments.id
), 0)
WHERE likes_count IS NULL OR likes_count = 0;

-- Initialize replies_count for existing comments
UPDATE post_comments 
SET replies_count = COALESCE((
  SELECT COUNT(*) 
  FROM post_comments replies
  WHERE replies.parent_id = post_comments.id
    AND NOT replies.is_deleted
), 0)
WHERE replies_count IS NULL OR replies_count = 0;

-- Grant necessary permissions
GRANT ALL ON comment_likes TO authenticated;
GRANT EXECUTE ON FUNCTION update_comment_likes_count() TO authenticated;
GRANT EXECUTE ON FUNCTION update_comment_replies_count() TO authenticated;
GRANT EXECUTE ON FUNCTION update_comment_edited_at() TO authenticated;