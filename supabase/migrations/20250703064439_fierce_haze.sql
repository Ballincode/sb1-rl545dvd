/*
  # Enhanced Media Support and Database Optimization

  1. Database Enhancements
    - Add indexes for better media query performance
    - Add constraints for data integrity
    - Add metadata columns for enhanced media tracking
    
  2. Storage Optimization
    - Ensure proper bucket configuration
    - Add metadata tracking for uploads
    - Enhanced error handling and logging
    
  3. iOS Media Support
    - Full HEIC/HEIF image support
    - MOV video format support
    - Enhanced file validation and processing
*/

-- Add indexes for better performance on media queries
CREATE INDEX IF NOT EXISTS post_media_media_type_idx ON post_media(media_type);
CREATE INDEX IF NOT EXISTS post_media_created_at_idx ON post_media(created_at DESC);

-- Add metadata columns to post_media for enhanced tracking
DO $$
BEGIN
  -- Add file_size column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'file_size'
  ) THEN
    ALTER TABLE post_media ADD COLUMN file_size bigint;
  END IF;

  -- Add original_filename column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'original_filename'
  ) THEN
    ALTER TABLE post_media ADD COLUMN original_filename text;
  END IF;

  -- Add mime_type column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'mime_type'
  ) THEN
    ALTER TABLE post_media ADD COLUMN mime_type text;
  END IF;

  -- Add upload_platform column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'upload_platform'
  ) THEN
    ALTER TABLE post_media ADD COLUMN upload_platform text DEFAULT 'web';
  END IF;
END $$;

-- Add check constraints for data integrity
DO $$
BEGIN
  -- Add file size constraint (max 50MB)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'post_media_file_size_check'
  ) THEN
    ALTER TABLE post_media ADD CONSTRAINT post_media_file_size_check 
    CHECK (file_size IS NULL OR file_size <= 52428800);
  END IF;

  -- Add platform constraint
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'post_media_platform_check'
  ) THEN
    ALTER TABLE post_media ADD CONSTRAINT post_media_platform_check 
    CHECK (upload_platform IN ('web', 'ios', 'android'));
  END IF;
END $$;

-- Create function to update media metadata
CREATE OR REPLACE FUNCTION update_media_metadata()
RETURNS TRIGGER AS $$
BEGIN
  -- Set default values for new media entries
  IF NEW.upload_platform IS NULL THEN
    NEW.upload_platform := 'web';
  END IF;
  
  -- Validate media URL
  IF NEW.media_url IS NULL OR NEW.media_url = '' THEN
    RAISE EXCEPTION 'Media URL cannot be empty';
  END IF;
  
  -- Ensure media URL is accessible
  IF NOT (NEW.media_url LIKE 'http%') THEN
    RAISE EXCEPTION 'Media URL must be a valid HTTP/HTTPS URL';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for media metadata validation
DROP TRIGGER IF EXISTS validate_media_metadata ON post_media;
CREATE TRIGGER validate_media_metadata
  BEFORE INSERT OR UPDATE ON post_media
  FOR EACH ROW
  EXECUTE FUNCTION update_media_metadata();

-- Add function to clean up orphaned media
CREATE OR REPLACE FUNCTION cleanup_orphaned_media()
RETURNS void AS $$
BEGIN
  -- This function can be called periodically to clean up media files
  -- that are no longer referenced by any posts
  DELETE FROM post_media 
  WHERE post_id NOT IN (SELECT id FROM posts);
  
  -- Log the cleanup
  RAISE NOTICE 'Cleaned up orphaned media entries';
END;
$$ LANGUAGE plpgsql;

-- Add function to get media statistics
CREATE OR REPLACE FUNCTION get_media_stats(user_uuid uuid DEFAULT NULL)
RETURNS TABLE(
  total_media_count bigint,
  total_file_size bigint,
  image_count bigint,
  video_count bigint,
  ios_uploads bigint,
  android_uploads bigint,
  web_uploads bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*) as total_media_count,
    COALESCE(SUM(pm.file_size), 0) as total_file_size,
    COUNT(*) FILTER (WHERE pm.media_type = 'image') as image_count,
    COUNT(*) FILTER (WHERE pm.media_type = 'video') as video_count,
    COUNT(*) FILTER (WHERE pm.upload_platform = 'ios') as ios_uploads,
    COUNT(*) FILTER (WHERE pm.upload_platform = 'android') as android_uploads,
    COUNT(*) FILTER (WHERE pm.upload_platform = 'web') as web_uploads
  FROM post_media pm
  JOIN posts p ON pm.post_id = p.id
  WHERE (user_uuid IS NULL OR p.user_id = user_uuid);
END;
$$ LANGUAGE plpgsql;

-- Update storage bucket configuration to ensure iOS format support
DO $$
BEGIN
  -- Update post-media bucket with enhanced iOS support
  UPDATE storage.buckets 
  SET 
    allowed_mime_types = ARRAY[
      'image/jpeg', 
      'image/png', 
      'image/webp', 
      'image/heif',
      'image/heic',
      'video/mp4', 
      'video/quicktime', 
      'video/webm',
      'video/x-msvideo'
    ],
    file_size_limit = 52428800
  WHERE id = 'post-media';

  -- Update profile-media bucket with iOS image support
  UPDATE storage.buckets 
  SET 
    allowed_mime_types = ARRAY[
      'image/jpeg', 
      'image/png', 
      'image/webp',
      'image/heif',
      'image/heic'
    ],
    file_size_limit = 10485760
  WHERE id = 'profile-media';
END $$;

-- Add RLS policies for enhanced media access control
DO $$
BEGIN
  -- Policy for media statistics access
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'post_media' 
    AND policyname = 'Users can view their own media stats'
  ) THEN
    CREATE POLICY "Users can view their own media stats"
      ON post_media FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM posts 
          WHERE posts.id = post_media.post_id 
          AND posts.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS posts_user_id_created_at_idx ON posts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS post_likes_post_id_user_id_idx ON post_likes(post_id, user_id);
CREATE INDEX IF NOT EXISTS post_comments_post_id_created_at_idx ON post_comments(post_id, created_at DESC);

-- Add helpful comments
COMMENT ON TABLE post_media IS 'Stores media files associated with posts, with enhanced iOS format support';
COMMENT ON COLUMN post_media.file_size IS 'File size in bytes, used for storage quota management';
COMMENT ON COLUMN post_media.original_filename IS 'Original filename from user device, helpful for iOS HEIC/MOV files';
COMMENT ON COLUMN post_media.mime_type IS 'MIME type of the file, important for iOS HEIC/MOV format handling';
COMMENT ON COLUMN post_media.upload_platform IS 'Platform used for upload (web, ios, android) for analytics and debugging';

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_media_stats(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_orphaned_media() TO service_role;