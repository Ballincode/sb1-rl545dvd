/*
  # Update Default Profile Images

  1. Changes
    - Update default avatar_url to a blue placeholder with "B" text
    - Update default cover_image_url to a blue placeholder with "BALLIN" text
    
  2. Purpose
    - Provide more branded default images for new users
    - Replace generic stock photos with app-specific placeholders
*/

-- Update the default values for avatar_url and cover_image_url in the profiles table
ALTER TABLE profiles 
  ALTER COLUMN avatar_url SET DEFAULT 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
  ALTER COLUMN cover_image_url SET DEFAULT 'https://via.placeholder.com/1200x400/1E40AF/FFFFFF?text=BALLIN';

-- Update existing profiles that are using the default images
UPDATE profiles
SET avatar_url = 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B'
WHERE avatar_url = 'https://images.pexels.com/photos/220453/pexels-photo-220453.jpeg?auto=compress&cs=tinysrgb&w=400';

UPDATE profiles
SET cover_image_url = 'https://via.placeholder.com/1200x400/1E40AF/FFFFFF?text=BALLIN'
WHERE cover_image_url = 'https://images.pexels.com/photos/274422/pexels-photo-274422.jpeg?auto=compress&cs=tinysrgb&w=800';