/*
  # Create Storage Buckets for Media Files

  1. Storage Buckets
    - `post-media` - For storing post images and videos
    - `profile-media` - For storing profile avatars and cover images
    
  2. Storage Policies
    - Public read access for all media
    - Authenticated users can upload to their own folders
    - Users can only delete their own media
    
  3. Security
    - RLS enabled on storage
    - Folder-based organization by user ID
    - File type restrictions for security
*/

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  (
    'post-media',
    'post-media',
    true,
    52428800, -- 50MB limit
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm']
  ),
  (
    'profile-media',
    'profile-media', 
    true,
    10485760, -- 10MB limit for profile images
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for post-media bucket
CREATE POLICY "Public read access for post media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'post-media');

CREATE POLICY "Authenticated users can upload post media"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'post-media' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can update their own post media"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'post-media' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete their own post media"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'post-media' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Create storage policies for profile-media bucket
CREATE POLICY "Public read access for profile media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'profile-media');

CREATE POLICY "Authenticated users can upload profile media"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'profile-media' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can update their own profile media"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'profile-media' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete their own profile media"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'profile-media' 
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );