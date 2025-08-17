/*
  # Update Storage Buckets and Policies for Enhanced Mobile Support

  1. Storage Buckets
    - Update `post-media` bucket with enhanced mobile format support
    - Update `profile-media` bucket with HEIF/HEIC support
    - Increase file size limits and add new MIME types
    
  2. Storage Policies
    - Create policies only if they don't already exist
    - Support for mobile-specific file formats
    - Enhanced security for user-based folder access
    
  3. Mobile Format Support
    - HEIF/HEIC images from iPhone
    - H.264 MOV videos from mobile devices
    - Enhanced file validation and processing
*/

-- Update existing buckets or create if they don't exist
DO $$
BEGIN
  -- Update post-media bucket
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'post-media') THEN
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
  ELSE
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'post-media',
      'post-media',
      true,
      52428800, -- 50MB limit
      ARRAY[
        'image/jpeg', 
        'image/png', 
        'image/webp', 
        'image/heif',
        'image/heic',
        'video/mp4', 
        'video/quicktime', 
        'video/webm',
        'video/x-msvideo'
      ]
    );
  END IF;

  -- Update profile-media bucket
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'profile-media') THEN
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
  ELSE
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'profile-media',
      'profile-media', 
      true,
      10485760, -- 10MB limit for profile images
      ARRAY[
        'image/jpeg', 
        'image/png', 
        'image/webp',
        'image/heif',
        'image/heic'
      ]
    );
  END IF;
END $$;

-- Create storage policies for post-media bucket (only if they don't exist)
DO $$
BEGIN
  -- Public read access for post media
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Public read access for post media'
  ) THEN
    CREATE POLICY "Public read access for post media"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'post-media');
  END IF;

  -- Authenticated users can upload post media
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Authenticated users can upload post media'
  ) THEN
    CREATE POLICY "Authenticated users can upload post media"
      ON storage.objects FOR INSERT
      WITH CHECK (
        bucket_id = 'post-media' 
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  -- Users can update their own post media
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Users can update their own post media'
  ) THEN
    CREATE POLICY "Users can update their own post media"
      ON storage.objects FOR UPDATE
      USING (
        bucket_id = 'post-media' 
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  -- Users can delete their own post media
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Users can delete their own post media'
  ) THEN
    CREATE POLICY "Users can delete their own post media"
      ON storage.objects FOR DELETE
      USING (
        bucket_id = 'post-media' 
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END $$;

-- Create storage policies for profile-media bucket (only if they don't exist)
DO $$
BEGIN
  -- Public read access for profile media
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Public read access for profile media'
  ) THEN
    CREATE POLICY "Public read access for profile media"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'profile-media');
  END IF;

  -- Authenticated users can upload profile media
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Authenticated users can upload profile media'
  ) THEN
    CREATE POLICY "Authenticated users can upload profile media"
      ON storage.objects FOR INSERT
      WITH CHECK (
        bucket_id = 'profile-media' 
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  -- Users can update their own profile media
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Users can update their own profile media'
  ) THEN
    CREATE POLICY "Users can update their own profile media"
      ON storage.objects FOR UPDATE
      USING (
        bucket_id = 'profile-media' 
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  -- Users can delete their own profile media
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Users can delete their own profile media'
  ) THEN
    CREATE POLICY "Users can delete their own profile media"
      ON storage.objects FOR DELETE
      USING (
        bucket_id = 'profile-media' 
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END $$;