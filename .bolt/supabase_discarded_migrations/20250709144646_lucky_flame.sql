/*
  # Fix Mobile Image Upload Issues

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
      'video/x-msvideo',
      'application/octet-stream' -- For iOS HEIC files that sometimes get misidentified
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
      'image/heic',
      'application/octet-stream' -- For iOS HEIC files that sometimes get misidentified
    ],
    file_size_limit = 10485760
  WHERE id = 'profile-media';
END $$;

-- Add additional metadata columns to post_media if they don't exist
DO $$
BEGIN
  -- Add file_size column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'file_size'
  ) THEN
    ALTER TABLE post_media ADD COLUMN file_size bigint;
    COMMENT ON COLUMN post_media.file_size IS 'File size in bytes, used for storage quota management';
  END IF;
  
  -- Add original_filename column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'original_filename'
  ) THEN
    ALTER TABLE post_media ADD COLUMN original_filename text;
    COMMENT ON COLUMN post_media.original_filename IS 'Original filename from user device, helpful for iOS HEIC/MOV files';
  END IF;
  
  -- Add mime_type column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'mime_type'
  ) THEN
    ALTER TABLE post_media ADD COLUMN mime_type text;
    COMMENT ON COLUMN post_media.mime_type IS 'MIME type of the file, important for iOS HEIC/MOV format handling';
  END IF;
  
  -- Add upload_platform column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'post_media' AND column_name = 'upload_platform'
  ) THEN
    ALTER TABLE post_media ADD COLUMN upload_platform text DEFAULT 'web';
    COMMENT ON COLUMN post_media.upload_platform IS 'Platform used for upload (web, ios, android) for analytics and debugging';
  END IF;
END $$;

-- Add constraints for data integrity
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

-- Update existing post_media entries to set default platform
UPDATE post_media
SET upload_platform = 'web'
WHERE upload_platform IS NULL;

-- Add helpful comments to tables
COMMENT ON TABLE post_media IS 'Stores media files associated with posts, with enhanced iOS format support';