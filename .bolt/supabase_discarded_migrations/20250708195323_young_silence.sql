/*
  # Enhance Mobile Media Upload Support

  1. Storage Improvements
    - Update storage bucket configurations to better support mobile image formats
    - Add explicit support for iOS HEIC/HEIF formats
    - Improve MIME type handling for mobile uploads
    
  2. Post Media Enhancements
    - Add additional metadata columns to post_media table
    - Add platform detection for better debugging
    - Improve error handling for mobile uploads
    
  3. Mobile Format Support
    - Add explicit support for iOS camera formats
    - Support HEIC/HEIF images from iPhone
    - Support MOV videos from iOS devices
*/

-- Update storage buckets to support additional mobile formats
DO $$
BEGIN
  -- Update post-media bucket with enhanced mobile format support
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

-- Add additional metadata columns to post_media if they don't exist
DO $$
BEGIN
  -- Add upload_platform column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'upload_platform'
  ) THEN
    ALTER TABLE post_media ADD COLUMN upload_platform text DEFAULT 'web' CHECK (upload_platform IN ('web', 'ios', 'android'));
  END IF;
  
  -- Add mime_type column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'mime_type'
  ) THEN
    ALTER TABLE post_media ADD COLUMN mime_type text;
  END IF;
  
  -- Add original_filename column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'original_filename'
  ) THEN
    ALTER TABLE post_media ADD COLUMN original_filename text;
  END IF;
END $$;

-- Add helpful comments to tables
COMMENT ON TABLE post_media IS 'Stores media files associated with posts, with enhanced iOS format support';
COMMENT ON COLUMN post_media.original_filename IS 'Original filename from user device, helpful for iOS HEIC/MOV files';
COMMENT ON COLUMN post_media.mime_type IS 'MIME type of the file, important for iOS HEIC/MOV format handling';
COMMENT ON COLUMN post_media.upload_platform IS 'Platform used for upload (web, ios, android) for analytics and debugging';