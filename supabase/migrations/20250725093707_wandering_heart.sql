/*
  # Add Post Notifications System

  1. Functions
    - `notify_post_like()` - Creates notification when someone likes a post
    - `notify_post_comment()` - Creates notification when someone comments on a post
    - `check_like_rate_limit()` - Prevents spam liking

  2. Triggers
    - Trigger on post_likes INSERT to notify post author
    - Trigger on post_comments INSERT to notify post author
    - Rate limiting trigger on post_likes

  3. Security
    - Functions are security definer to allow notification creation
    - Proper checks to prevent self-notifications
    - Rate limiting to prevent spam
*/

-- Function to create notification for post likes
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER AS $$
DECLARE
  post_author_id UUID;
  liker_profile RECORD;
  notification_message TEXT;
BEGIN
  -- Get the post author
  SELECT user_id INTO post_author_id
  FROM posts
  WHERE id = NEW.post_id;
  
  -- Don't notify if user likes their own post
  IF post_author_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  
  -- Get liker's profile info
  SELECT name, avatar_url, verified, sports, position
  INTO liker_profile
  FROM profiles
  WHERE id = NEW.user_id;
  
  -- Create notification message
  notification_message := liker_profile.name || ' liked your post';
  
  -- Insert notification (use INSERT with ON CONFLICT to handle duplicates)
  INSERT INTO notifications (
    user_id,
    actor_id,
    type,
    entity_type,
    entity_id,
    message
  )
  VALUES (
    post_author_id,
    NEW.user_id,
    'like',
    'post',
    NEW.post_id::TEXT,
    notification_message
  )
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
  DO UPDATE SET
    message = EXCLUDED.message,
    read = false,
    created_at = now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create notification for post comments
CREATE OR REPLACE FUNCTION notify_post_comment()
RETURNS TRIGGER AS $$
DECLARE
  post_author_id UUID;
  commenter_profile RECORD;
  notification_message TEXT;
  post_content TEXT;
BEGIN
  -- Skip if comment is deleted
  IF NEW.is_deleted = true THEN
    RETURN NEW;
  END IF;
  
  -- Get the post author and content
  SELECT user_id, content INTO post_author_id, post_content
  FROM posts
  WHERE id = NEW.post_id;
  
  -- Don't notify if user comments on their own post
  IF post_author_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  
  -- Get commenter's profile info
  SELECT name, avatar_url, verified, sports, position
  INTO commenter_profile
  FROM profiles
  WHERE id = NEW.user_id;
  
  -- Create notification message
  notification_message := commenter_profile.name || ' commented on your post';
  
  -- Insert notification (use INSERT with ON CONFLICT to handle duplicates)
  INSERT INTO notifications (
    user_id,
    actor_id,
    type,
    entity_type,
    entity_id,
    message
  )
  VALUES (
    post_author_id,
    NEW.user_id,
    'comment',
    'post',
    NEW.post_id::TEXT,
    notification_message
  )
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
  DO UPDATE SET
    message = EXCLUDED.message,
    read = false,
    created_at = now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check like rate limiting (prevent spam)
CREATE OR REPLACE FUNCTION check_like_rate_limit()
RETURNS TRIGGER AS $$
DECLARE
  recent_likes_count INTEGER;
BEGIN
  -- Check how many likes this user has made in the last minute
  SELECT COUNT(*)
  INTO recent_likes_count
  FROM post_likes
  WHERE user_id = NEW.user_id
    AND created_at > now() - INTERVAL '1 minute';
  
  -- Allow up to 10 likes per minute
  IF recent_likes_count >= 10 THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait before liking more posts.';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for post notifications
DROP TRIGGER IF EXISTS post_like_notification_trigger ON post_likes;
CREATE TRIGGER post_like_notification_trigger
  AFTER INSERT ON post_likes
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_like();

DROP TRIGGER IF EXISTS post_comment_notification_trigger ON post_comments;
CREATE TRIGGER post_comment_notification_trigger
  AFTER INSERT ON post_comments
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_comment();

-- Create rate limiting trigger for likes
DROP TRIGGER IF EXISTS like_rate_limit_trigger ON post_likes;
CREATE TRIGGER like_rate_limit_trigger
  BEFORE INSERT ON post_likes
  FOR EACH ROW
  EXECUTE FUNCTION check_like_rate_limit();