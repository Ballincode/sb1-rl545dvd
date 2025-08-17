/*
  # Add comments_count column to posts table

  1. New Columns
    - `comments_count` (integer, default 0) - Cached count of comments for performance

  2. Updates
    - Add the missing comments_count column to the posts table
    - Set default value to 0 for existing posts
    - Add index for performance optimization

  3. Data Migration
    - Update existing posts with correct comment counts
*/

-- Add the comments_count column to posts table
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS comments_count INTEGER DEFAULT 0;

-- Create index for better performance when querying by comments_count
CREATE INDEX IF NOT EXISTS posts_comments_count_idx ON public.posts USING btree (comments_count);

-- Update existing posts with correct comment counts
UPDATE public.posts 
SET comments_count = (
  SELECT COUNT(*) 
  FROM public.post_comments 
  WHERE post_comments.post_id = posts.id 
  AND post_comments.is_deleted = false
);

-- Create or replace function to update comments count
CREATE OR REPLACE FUNCTION update_post_comments_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Increment comments count when a new comment is added
    UPDATE public.posts 
    SET comments_count = comments_count + 1 
    WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    -- Decrement comments count when a comment is deleted
    UPDATE public.posts 
    SET comments_count = comments_count - 1 
    WHERE id = OLD.post_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Handle soft deletion (is_deleted flag changes)
    IF OLD.is_deleted = false AND NEW.is_deleted = true THEN
      -- Comment was soft deleted
      UPDATE public.posts 
      SET comments_count = comments_count - 1 
      WHERE id = NEW.post_id;
    ELSIF OLD.is_deleted = true AND NEW.is_deleted = false THEN
      -- Comment was restored
      UPDATE public.posts 
      SET comments_count = comments_count + 1 
      WHERE id = NEW.post_id;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update comments count
DROP TRIGGER IF EXISTS update_post_comments_count_trigger ON public.post_comments;
CREATE TRIGGER update_post_comments_count_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.post_comments
  FOR EACH ROW EXECUTE FUNCTION update_post_comments_count();