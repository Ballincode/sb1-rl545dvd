/*
  # Initial Ballin Database Schema

  1. New Tables
    - `profiles` - User profiles with sports, location, and account type
    - `posts` - User posts with content and media
    - `post_media` - Media attachments for posts
    - `post_likes` - Like system for posts
    - `post_comments` - Comment system for posts
    - `connections` - User connections/following system
    - `connection_requests` - Connection request management
    - `notifications` - User notification system
    - `custom_stats` - User custom statistics
    - `experiences` - User experience/work history

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage their own data
    - Add policies for public read access where appropriate

  3. Functions
    - RPC functions for notifications and connection management
    - Search functions for profiles by sports
*/

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  username text UNIQUE NOT NULL,
  sport text DEFAULT '',
  sports text[] DEFAULT '{}',
  position text DEFAULT '',
  location text DEFAULT '',
  bio text DEFAULT '',
  website text DEFAULT '',
  coach text DEFAULT '',
  avatar_url text DEFAULT 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
  cover_image_url text DEFAULT 'https://via.placeholder.com/1200x400/1E40AF/FFFFFF?text=BALLIN',
  verified boolean DEFAULT false,
  height text DEFAULT '',
  weight text DEFAULT '',
  birth_date text DEFAULT '',
  followers_count integer DEFAULT 0,
  following_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create posts table
CREATE TABLE IF NOT EXISTS posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  post_type text DEFAULT 'training' CHECK (post_type IN ('training', 'achievement', 'opportunity', 'event')),
  location text DEFAULT '',
  sports text[] DEFAULT '{}',
  likes_count integer DEFAULT 0,
  comments_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create post_media table
CREATE TABLE IF NOT EXISTS post_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  media_url text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  file_size integer,
  original_filename text,
  mime_type text,
  upload_platform text DEFAULT 'web',
  created_at timestamptz DEFAULT now()
);

-- Create post_likes table
CREATE TABLE IF NOT EXISTS post_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(post_id, user_id)
);

-- Create post_comments table
CREATE TABLE IF NOT EXISTS post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create connections table
CREATE TABLE IF NOT EXISTS connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  following_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(follower_id, following_id)
);

-- Create connection_requests table
CREATE TABLE IF NOT EXISTS connection_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  recipient_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(requester_id, recipient_id)
);

-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  actor_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  type text NOT NULL CHECK (type IN ('like', 'comment', 'follow', 'mention')),
  entity_type text NOT NULL CHECK (entity_type IN ('post', 'comment', 'profile')),
  entity_id text NOT NULL,
  message text NOT NULL,
  read boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, actor_id, type, entity_type, entity_id)
);

-- Create custom_stats table
CREATE TABLE IF NOT EXISTS custom_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  url text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create experiences table
CREATE TABLE IF NOT EXISTS experiences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  organization text NOT NULL,
  role text NOT NULL,
  sport text NOT NULL,
  time_from text NOT NULL,
  time_to text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE experiences ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view all profiles" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Posts policies
CREATE POLICY "Users can view all posts" ON posts FOR SELECT USING (true);
CREATE POLICY "Users can create own posts" ON posts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own posts" ON posts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own posts" ON posts FOR DELETE USING (auth.uid() = user_id);

-- Post media policies
CREATE POLICY "Users can view all post media" ON post_media FOR SELECT USING (true);
CREATE POLICY "Users can manage media for own posts" ON post_media FOR ALL USING (
  EXISTS (SELECT 1 FROM posts WHERE posts.id = post_media.post_id AND posts.user_id = auth.uid())
);

-- Post likes policies
CREATE POLICY "Users can view all likes" ON post_likes FOR SELECT USING (true);
CREATE POLICY "Users can manage own likes" ON post_likes FOR ALL USING (auth.uid() = user_id);

-- Post comments policies
CREATE POLICY "Users can view all comments" ON post_comments FOR SELECT USING (true);
CREATE POLICY "Users can create comments" ON post_comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own comments" ON post_comments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own comments" ON post_comments FOR DELETE USING (auth.uid() = user_id);

-- Connections policies
CREATE POLICY "Users can view all connections" ON connections FOR SELECT USING (true);
CREATE POLICY "Users can manage own connections" ON connections FOR ALL USING (
  auth.uid() = follower_id OR auth.uid() = following_id
);

-- Connection requests policies
CREATE POLICY "Users can view relevant connection requests" ON connection_requests FOR SELECT USING (
  auth.uid() = requester_id OR auth.uid() = recipient_id
);
CREATE POLICY "Users can create connection requests" ON connection_requests FOR INSERT WITH CHECK (auth.uid() = requester_id);
CREATE POLICY "Users can update relevant connection requests" ON connection_requests FOR UPDATE USING (
  auth.uid() = requester_id OR auth.uid() = recipient_id
);
CREATE POLICY "Users can delete own connection requests" ON connection_requests FOR DELETE USING (auth.uid() = requester_id);

-- Notifications policies
CREATE POLICY "Users can view own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own notifications" ON notifications FOR UPDATE USING (auth.uid() = user_id);

-- Custom stats policies
CREATE POLICY "Users can view all custom stats" ON custom_stats FOR SELECT USING (true);
CREATE POLICY "Users can manage own custom stats" ON custom_stats FOR ALL USING (auth.uid() = user_id);

-- Experiences policies
CREATE POLICY "Users can view all experiences" ON experiences FOR SELECT USING (true);
CREATE POLICY "Users can manage own experiences" ON experiences FOR ALL USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_posts_user_id ON posts(user_id);
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_post_likes_post_id ON post_likes(post_id);
CREATE INDEX IF NOT EXISTS idx_post_likes_user_id ON post_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_post_comments_post_id ON post_comments(post_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read);
CREATE INDEX IF NOT EXISTS idx_connection_requests_recipient ON connection_requests(recipient_id);
CREATE INDEX IF NOT EXISTS idx_connection_requests_status ON connection_requests(status);

-- Create RPC functions

-- Function to search profiles by sports
CREATE OR REPLACE FUNCTION search_profiles_by_sports(
  sport_query text,
  limit_count integer DEFAULT 20,
  offset_count integer DEFAULT 0
)
RETURNS SETOF profiles
LANGUAGE sql
STABLE
AS $$
  SELECT *
  FROM profiles
  WHERE sport_query = ANY(sports) OR sport ILIKE '%' || sport_query || '%'
  ORDER BY verified DESC, name ASC
  LIMIT limit_count
  OFFSET offset_count;
$$;

-- Function to get unread notification count
CREATE OR REPLACE FUNCTION get_unread_notification_count(user_uuid uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COUNT(*)::integer
  FROM notifications
  WHERE user_id = user_uuid AND read = false;
$$;

-- Function to get user notifications
CREATE OR REPLACE FUNCTION get_user_notifications(
  user_uuid uuid,
  limit_count integer DEFAULT 50,
  offset_count integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  type text,
  entity_type text,
  entity_id text,
  message text,
  read boolean,
  created_at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_avatar_url text,
  actor_sport text,
  actor_verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT 
    n.id,
    n.type,
    n.entity_type,
    n.entity_id,
    n.message,
    n.read,
    n.created_at,
    n.actor_id,
    p.name as actor_name,
    p.avatar_url as actor_avatar_url,
    p.sport as actor_sport,
    p.verified as actor_verified
  FROM notifications n
  JOIN profiles p ON n.actor_id = p.id
  WHERE n.user_id = user_uuid
  ORDER BY n.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
$$;

-- Function to get pending connection requests
CREATE OR REPLACE FUNCTION get_pending_connection_requests()
RETURNS TABLE (
  id uuid,
  requester_id uuid,
  recipient_id uuid,
  status text,
  created_at timestamptz,
  requester jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT 
    cr.id,
    cr.requester_id,
    cr.recipient_id,
    cr.status,
    cr.created_at,
    jsonb_build_object(
      'id', p.id,
      'name', p.name,
      'avatar_url', p.avatar_url,
      'sport', p.sport,
      'verified', p.verified
    ) as requester
  FROM connection_requests cr
  JOIN profiles p ON cr.requester_id = p.id
  WHERE cr.recipient_id = auth.uid() AND cr.status = 'pending'
  ORDER BY cr.created_at DESC;
$$;

-- Function to get connection request status
CREATE OR REPLACE FUNCTION get_connection_request_status(other_user_id uuid)
RETURNS TABLE (
  request_exists boolean,
  request_status text,
  is_requester boolean,
  request_id uuid
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT 
    CASE WHEN cr.id IS NOT NULL THEN true ELSE false END as request_exists,
    COALESCE(cr.status, 'none') as request_status,
    CASE WHEN cr.requester_id = auth.uid() THEN true ELSE false END as is_requester,
    cr.id as request_id
  FROM connection_requests cr
  WHERE (cr.requester_id = auth.uid() AND cr.recipient_id = other_user_id)
     OR (cr.requester_id = other_user_id AND cr.recipient_id = auth.uid())
  LIMIT 1;
$$;

-- Function to send connection request
CREATE OR REPLACE FUNCTION send_connection_request(recipient_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  request_id uuid;
  existing_request uuid;
BEGIN
  -- Check if request already exists
  SELECT id INTO existing_request
  FROM connection_requests
  WHERE requester_id = auth.uid() AND recipient_id = recipient_user_id;
  
  IF existing_request IS NOT NULL THEN
    RETURN existing_request;
  END IF;
  
  -- Create new connection request
  INSERT INTO connection_requests (requester_id, recipient_id, status)
  VALUES (auth.uid(), recipient_user_id, 'pending')
  RETURNING id INTO request_id;
  
  -- Create notification
  INSERT INTO notifications (user_id, actor_id, type, entity_type, entity_id, message)
  VALUES (
    recipient_user_id,
    auth.uid(),
    'follow',
    'profile',
    auth.uid()::text,
    'sent you a connection request'
  );
  
  RETURN request_id;
END;
$$;

-- Function to respond to connection request
CREATE OR REPLACE FUNCTION respond_to_connection_request(
  request_id uuid,
  response text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  req_record connection_requests;
BEGIN
  -- Get the request
  SELECT * INTO req_record
  FROM connection_requests
  WHERE id = request_id AND recipient_id = auth.uid();
  
  IF req_record.id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Update request status
  UPDATE connection_requests
  SET status = response, updated_at = now()
  WHERE id = request_id;
  
  -- If accepted, create connection
  IF response = 'accepted' THEN
    INSERT INTO connections (follower_id, following_id)
    VALUES (req_record.requester_id, req_record.recipient_id);
    
    -- Create notification for requester
    INSERT INTO notifications (user_id, actor_id, type, entity_type, entity_id, message)
    VALUES (
      req_record.requester_id,
      auth.uid(),
      'follow',
      'profile',
      auth.uid()::text,
      'accepted your connection request'
    );
  END IF;
  
  RETURN true;
END;
$$;

-- Function to mark notification as read
CREATE OR REPLACE FUNCTION mark_notification_read(notification_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
AS $$
  UPDATE notifications
  SET read = true
  WHERE id = notification_id AND user_id = auth.uid()
  RETURNING true;
$$;

-- Function to mark all notifications as read
CREATE OR REPLACE FUNCTION mark_all_notifications_read()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
AS $$
  UPDATE notifications
  SET read = true
  WHERE user_id = auth.uid() AND read = false
  RETURNING (SELECT COUNT(*) FROM notifications WHERE user_id = auth.uid() AND read = true)::integer;
$$;