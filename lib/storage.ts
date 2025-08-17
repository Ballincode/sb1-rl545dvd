import { supabase } from './supabase';

export interface UploadResult {
  url: string;
  path: string;
  fullPath: string;
}

export interface UploadOptions {
  onProgress?: (progress: number) => void;
  quality?: number; // 0-1 for image compression
  maxWidth?: number;
  maxHeight?: number;
}

// Helper function to generate unique file names
const generateFileName = (originalName: string, userId: string, type: 'image' | 'video'): string => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  
  // Handle data URIs and clean the original name
  let extension = type === 'image' ? 'jpg' : 'mp4';
  
  // If originalName is a data URI, extract the MIME type
  if (originalName && originalName.startsWith('data:')) {
    const mimeMatch = originalName.match(/data:([^;]+)/);
    if (mimeMatch) {
      const mimeType = mimeMatch[1];
      const mimeToExt: { [key: string]: string } = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/heif': 'heif',
        'image/heic': 'heic',
        'video/mp4': 'mp4',
        'video/quicktime': 'mov',
        'video/webm': 'webm',
      };
      extension = mimeToExt[mimeType] || extension;
    }
  } else if (originalName && originalName.length > 0 && originalName.length < 100) {
    // Only use originalName if it's reasonable length and not a data URI
    const nameParts = originalName.split('.');
    if (nameParts.length > 1) {
      extension = nameParts.pop()?.toLowerCase() || extension;
    }
  }
  
  // Convert HEIC to JPG for better compatibility
  if (extension === 'heic' || extension === 'heif') {
    console.log('Converting HEIC/HEIF to JPG for better compatibility');
    extension = 'jpg';
  }
  
  return `${userId}/${type}s/${timestamp}_${random}.${extension}`;
};

// Helper function to get file extension from URI
const getFileExtension = (uri: string, mimeType?: string): string => {
  // Handle data URIs
  if (uri.startsWith('data:')) {
    // Extract MIME type from data URI
    const mimeMatch = uri.match(/data:([^;]+)/);
    if (mimeMatch) {
      const extractedMimeType = mimeMatch[1];
      const mimeToExt: { [key: string]: string } = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/heif': 'heif',
        'image/heic': 'heic',
        'video/mp4': 'mp4',
        'video/quicktime': 'mov',
        'video/webm': 'webm',
      };
      return mimeToExt[extractedMimeType] || 'jpg';
    }
    
    if (mimeType) {
      const mimeToExt: { [key: string]: string } = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/heif': 'heif',
        'image/heic': 'heic',
        'video/mp4': 'mp4',
        'video/quicktime': 'mov',
        'video/webm': 'webm',
        'video/x-msvideo': 'avi',
      };
      return mimeToExt[mimeType] || 'jpg';
    }
    // Fallback for data URIs
    return 'jpg';
  }
  
  if (mimeType) {
    const mimeToExt: { [key: string]: string } = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/heif': 'heif',
      'image/heic': 'heic',
      'video/mp4': 'mp4',
      'video/quicktime': 'mov',
      'video/webm': 'webm',
      'video/x-msvideo': 'avi',
    };
    return mimeToExt[mimeType] || 'jpg';
  }
  
  // Fallback to URI extension
  const uriParts = uri.split('.');
  return uriParts.length > 1 ? uriParts.pop()! : 'jpg';
};

// Helper function to determine MIME type from file extension
const getMimeType = (extension: string): string => {
  const extToMime: { [key: string]: string } = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'webp': 'image/webp',
    'heif': 'image/heif',
    'heic': 'image/heic',
    'mp4': 'video/mp4',
    'mov': 'video/quicktime',
    'webm': 'video/webm',
    'avi': 'video/x-msvideo',
  };
  return extToMime[extension.toLowerCase()] || 'image/jpeg';
};

// Convert URI to File/Blob for upload with better error handling and mobile support
const uriToBlob = async (uri: string): Promise<Blob> => {
  try {
    console.log('Converting URI to blob:', uri);
    
    // Add timeout to prevent hanging
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000); // 45 second timeout for mobile
    
    // Improved handling for mobile file URIs
    let response: Response;
    
    // Detect platform for better error handling
    const platform = uri.startsWith('file://') ? 'ios' : 
                    uri.startsWith('content://') ? 'android' : 'web';
    
    console.log(`Detected platform: ${platform} for URI: ${uri.substring(0, 30)}...`);
    
    try {
      // Different fetch strategies based on platform
      if (platform === 'web') {
        response = await fetch(uri, {
          signal: controller.signal,
          headers: {
            'Cache-Control': 'no-cache',
          },
        });
      } else {
        // For mobile, use a simpler fetch without headers
        response = await fetch(uri, {
          signal: controller.signal,
        });
      }
    } catch (fetchError) {
      console.error(`Fetch failed on ${platform} platform:`, fetchError);
      
      // Last resort attempt with minimal options
      try {
        response = await fetch(uri, { signal: controller.signal });
      } catch (finalError) {
        throw new Error(`Failed to fetch file on ${platform} platform: ${finalError.message}`);
      }
    }
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch file: ${response.status} ${response.statusText}`);
    }
    
    const blob = await response.blob();
    console.log('Blob created successfully:', { size: blob.size, type: blob.type });
    
    // Validate blob
    if (blob.size === 0) {
      throw new Error('File appears to be empty');
    }
    
    if (blob.size > 50 * 1024 * 1024) { // 50MB limit
      throw new Error('File is too large (max 50MB)');
    }
    
    // For HEIC/HEIF images, set the correct MIME type if it's missing
    if (uri.toLowerCase().endsWith('.heic') || uri.toLowerCase().endsWith('.heif')) {
      if (!blob.type || blob.type === 'application/octet-stream') {
        console.log('Fixing MIME type for HEIC/HEIF image');
        // Create a new blob with the correct MIME type
        return new Blob([blob], { 
          type: uri.toLowerCase().endsWith('.heic') ? 'image/heic' : 'image/heif' 
        });
      }
    }
    
    return blob;
  } catch (error) {
    console.error('Error converting URI to blob:', error);
    
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new Error('Upload timed out. Please check your connection and try again.');
      }
      if (error.message.includes('Network request failed')) {
        throw new Error('Network error. Please check your connection and try again.');
      }
      throw new Error(`Failed to process file: ${error.message}`);
    }
    
    throw new Error('Failed to process file for upload');
  }
};

/**
 * Upload post media (images/videos) to Supabase Storage
 */
export const uploadPostMedia = async (
  file: { uri: string; type: 'image' | 'video'; fileName?: string; mimeType?: string },
  userId: string,
  options: UploadOptions = {}
): Promise<UploadResult> => {
  try {
    // Check if Supabase is configured before attempting upload
    if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
      throw new Error('Database not configured. Please click "Connect to Supabase" in the top right to set up your database connection.');
    }

    const { onProgress } = options;
    
    console.log('Starting upload for:', file);
    
    // Validate input
    if (!file.uri) {
      throw new Error('No file URI provided');
    }
    
    if (!userId) {
      throw new Error('User ID is required');
    }
    
    // Detect platform for analytics
    const platform = file.uri.startsWith('file://') ? 'ios' : 
                    file.uri.startsWith('content://') ? 'android' : 'web';
    
    // Generate clean file name
    const extension = getFileExtension(file.uri, file.mimeType);
    // Create a clean filename, avoiding data URIs
    const cleanFileName = file.fileName && 
                         !file.fileName.startsWith('data:') && 
                         file.fileName.length < 100
      ? file.fileName 
      : `${file.type}_${Date.now()}.${extension}`;
    const fileName = generateFileName(cleanFileName, userId, file.type);
    const mimeType = file.mimeType || getMimeType(extension);
    
    console.log('Upload details:', { 
      fileName, 
      mimeType, 
      extension, 
      platform,
      originalUri: file.uri.startsWith('data:') ? 'data:...' : file.uri.substring(0, 30) + '...' 
    });
    
    // Convert URI to blob
    onProgress?.(10);
    const blob = await uriToBlob(file.uri);
    
    onProgress?.(30);
    
    console.log('Uploading to Supabase Storage...');
    
    // Upload to Supabase Storage with retry logic
    let uploadAttempts = 0;
    const maxAttempts = 3;
    let uploadError: Error | null = null;
    
    while (uploadAttempts < maxAttempts) {
      try {
        const { data, error } = await supabase.storage
          .from('post-media')
          .upload(fileName, blob, {
            contentType: mimeType,
            upsert: false, // Don't overwrite existing files
          });

        if (error) {
          throw error;
        }

        console.log('Upload successful:', data);
        onProgress?.(80);

        // Get public URL
        const { data: urlData } = supabase.storage
          .from('post-media')
          .getPublicUrl(data.path);

        console.log('Public URL generated:', urlData.publicUrl);
        onProgress?.(100);


        return {
          url: urlData.publicUrl,
          path: data.path,
          fullPath: data.fullPath,
        };
      } catch (error) {
        uploadAttempts++;
        uploadError = error as Error;
        console.error(`Upload attempt ${uploadAttempts} failed:`, error);
        
        if (uploadAttempts < maxAttempts) {
          console.log(`Retrying upload (attempt ${uploadAttempts + 1}/${maxAttempts})...`);
          // Exponential backoff with jitter for mobile networks
          const delay = Math.min(1000 * Math.pow(2, uploadAttempts) + Math.random() * 1000, 10000);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    // If we get here, all attempts failed
    console.error('All upload attempts failed:', uploadError);
    throw new Error(`Upload failed after ${maxAttempts} attempts: ${uploadError?.message || 'Unknown error'}`);
    
  } catch (error) {
    console.error('Error uploading post media:', error);
    throw error;
  }
};

/**
 * Upload profile media (avatar/cover images) to Supabase Storage
 */
export const uploadProfileImage = async (
  file: { uri: string; fileName?: string; mimeType?: string },
  userId: string,
  type: 'avatar' | 'cover',
  options: UploadOptions = {}
): Promise<UploadResult> => {
  try {
    // Check if Supabase is configured before attempting upload
    if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
      throw new Error('Database not configured. Please click "Connect to Supabase" in the top right to set up your database connection.');
    }

    const { onProgress } = options;
    
    console.log('Starting profile upload for:', file);
    
    // Validate input
    if (!file.uri) {
      throw new Error('No file URI provided');
    }
    
    if (!userId) {
      throw new Error('User ID is required');
    }
    
    // Detect platform for analytics
    const platform = file.uri.startsWith('file://') ? 'ios' : 
                    file.uri.startsWith('content://') ? 'android' : 'web';
    
    // Generate file path with better handling for mobile formats
    const extension = getFileExtension(file.uri, file.mimeType);
    // Create a clean filename for profile images
    const cleanFileName = file.fileName && 
                         !file.fileName.startsWith('data:') && 
                         file.fileName.length < 100
      ? file.fileName 
      : `${type}_${Date.now()}.${extension}`;
    const fileName = `${userId}/${type}/${Date.now()}_${type}.${extension}`;
    const mimeType = file.mimeType || getMimeType(extension);
    
    console.log('Profile upload details:', { 
      fileName, 
      mimeType, 
      extension, 
      platform,
      originalUri: file.uri.substring(0, 30) + '...' 
    });
    
    // Convert URI to blob
    onProgress?.(10);
    const blob = await uriToBlob(file.uri);
    
    onProgress?.(30);
    
    console.log('Uploading profile media to Supabase Storage...');
    
    // Upload to Supabase Storage with retry logic
    let uploadAttempts = 0;
    const maxAttempts = 3;
    let uploadError: Error | null = null;
    
    while (uploadAttempts < maxAttempts) {
      try {
        const { data, error } = await supabase.storage
          .from('profile-media')
          .upload(fileName, blob, {
            contentType: mimeType,
            upsert: true, // Allow overwriting profile images
            duplex: 'half', // Add this for better mobile compatibility
          });

        if (error) {
          throw error;
        }

        console.log('Profile upload successful:', data);
        onProgress?.(80);

        // Get public URL
        const { data: urlData } = supabase.storage
          .from('profile-media')
          .getPublicUrl(data.path);

        console.log('Profile public URL generated:', urlData.publicUrl);
        onProgress?.(100);

        return {
          url: urlData.publicUrl,
          path: data.path,
          fullPath: data.fullPath,
        };
      } catch (error) {
        uploadAttempts++;
        uploadError = error as Error;
        console.error(`Profile upload attempt ${uploadAttempts} failed:`, error);
        
        if (uploadAttempts < maxAttempts) {
          console.log(`Retrying profile upload (attempt ${uploadAttempts + 1}/${maxAttempts})...`);
          // Exponential backoff with jitter for mobile networks
          const delay = Math.min(1000 * Math.pow(2, uploadAttempts) + Math.random() * 1000, 10000);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    // If we get here, all attempts failed
    console.error('All profile upload attempts failed:', uploadError);
    throw new Error(`Profile upload failed after ${maxAttempts} attempts: ${uploadError?.message || 'Unknown error'}`);
    
  } catch (error) {
    console.error('Error uploading profile media:', error);
    throw error;
  }
};

/**
 * Delete media from Supabase Storage
 */
export const deleteMedia = async (bucket: 'post-media' | 'profile-media', path: string): Promise<void> => {
  try {
    console.log('Deleting media:', { bucket, path });
    
    const { error } = await supabase.storage
      .from(bucket)
      .remove([path]);

    if (error) {
      console.error('Storage delete error:', error);
      throw new Error(`Delete failed: ${error.message}`);
    }
    
    console.log('Media deleted successfully');
  } catch (error) {
    console.error('Error deleting media:', error);
    throw error;
  }
};

/**
 * Get signed URL for private media (if needed in the future)
 */
export const getSignedUrl = async (
  bucket: 'post-media' | 'profile-media',
  path: string,
  expiresIn: number = 3600 // 1 hour default
): Promise<string> => {
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresIn);

    if (error) {
      throw new Error(`Failed to create signed URL: ${error.message}`);
    }

    return data.signedUrl;
  } catch (error) {
    console.error('Error creating signed URL:', error);
    throw error;
  }
};

/**
 * List user's media files
 */
export const listUserMedia = async (
  bucket: 'post-media' | 'profile-media',
  userId: string,
  folder?: string
): Promise<any[]> => {
  try {
    const path = folder ? `${userId}/${folder}` : userId;
    
    const { data, error } = await supabase.storage
      .from(bucket)
      .list(path);

    if (error) {
      throw new Error(`Failed to list media: ${error.message}`);
    }

    return data || [];
  } catch (error) {
    console.error('Error listing user media:', error);
    throw error;
  }
};

/**
 * Get storage usage for a user
 */
export const getUserStorageUsage = async (userId: string): Promise<{
  postMedia: number;
  profileMedia: number;
  total: number;
}> => {
  try {
    // Get post media usage
    const postMediaFiles = await listUserMedia('post-media', userId);
    const postMediaSize = postMediaFiles.reduce((total, file) => total + (file.metadata?.size || 0), 0);

    // Get profile media usage
    const profileMediaFiles = await listUserMedia('profile-media', userId);
    const profileMediaSize = profileMediaFiles.reduce((total, file) => total + (file.metadata?.size || 0), 0);

    return {
      postMedia: postMediaSize,
      profileMedia: profileMediaSize,
      total: postMediaSize + profileMediaSize,
    };
  } catch (error) {
    console.error('Error getting storage usage:', error);
    return { postMedia: 0, profileMedia: 0, total: 0 };
  }
};

/**
 * Validate file before upload
 */
export const validateFile = (
  file: { uri: string; type: 'image' | 'video'; size?: number; mimeType?: string },
  bucket: 'post-media' | 'profile-media'
): { valid: boolean; error?: string } => {
  const maxSizes = {
    'post-media': 50 * 1024 * 1024, // 50MB
    'profile-media': 10 * 1024 * 1024, // 10MB
  };

  const allowedTypes = {
    'post-media': ['image', 'video'],
    'profile-media': ['image'],
  };

  const allowedMimeTypes = {
    'post-media': [
      'image/jpeg', 'image/png', 'image/webp', 'image/heif', 'image/heic',
      'video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo'
    ],
    'profile-media': [
      'image/jpeg', 'image/png', 'image/webp', 'image/heif', 'image/heic'
    ],
  };

  // Check file URI
  if (!file.uri) {
    return {
      valid: false,
      error: 'No file selected',
    };
  }

  // Check file type
  if (!allowedTypes[bucket].includes(file.type)) {
    return {
      valid: false,
      error: `${file.type} files are not allowed in ${bucket}`,
    };
  }

  // Check MIME type if available
  if (file.mimeType && !allowedMimeTypes[bucket].includes(file.mimeType)) {
    return {
      valid: false,
      error: `File format ${file.mimeType} is not supported`,
    };
  }

  // Check file size (if available)
  if (file.size && file.size > maxSizes[bucket]) {
    const maxSizeMB = maxSizes[bucket] / (1024 * 1024);
    return {
      valid: false,
      error: `File size exceeds ${maxSizeMB}MB limit`,
    };
  }

  return { valid: true };
};