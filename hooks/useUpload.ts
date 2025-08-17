import { useState } from 'react';
import { uploadPostMedia, uploadProfileImage as uploadProfileImageFromStorage, validateFile } from '@/lib/storage';
import { getCurrentUser } from '@/lib/supabase';
import { Alert } from 'react-native';

export interface UploadProgress {
  progress: number; // 0-100
  status: 'idle' | 'uploading' | 'processing' | 'success' | 'error';
  fileName?: string;
  fileType?: 'image' | 'video';
  error?: string;
}

export const useUpload = () => {
  const [uploadState, setUploadState] = useState<UploadProgress>({
    progress: 0,
    status: 'idle',
  });

  const uploadToSupabase = async (
    file: { uri: string; type: 'image' | 'video'; fileName?: string; mimeType?: string },
    fileName?: string
  ): Promise<string> => {
    try {
      console.log('Starting upload process:', file);
      
      // Validate file first
      const validation = validateFile(file, 'post-media');
      if (!validation.valid) {
        throw new Error(validation.error || 'Invalid file');
      }

      // Get current user
      const user = await getCurrentUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Reset state and start upload
      setUploadState({
        progress: 0,
        status: 'uploading',
        fileName: fileName || file.fileName || `${file.type}_${Date.now()}`,
        fileType: file.type,
      });

      console.log('User authenticated, starting upload to Supabase...');

      // Upload to Supabase Storage with progress tracking
      const result = await uploadPostMedia(
        file,
        user.id,
        {
          onProgress: (progress) => {
            console.log('Upload progress:', progress);
            setUploadState(prev => ({
              ...prev,
              progress,
              status: progress < 80 ? 'uploading' : 'processing',
            }));
          },
        }
      );

      console.log('Upload completed successfully:', result);

      // Mark as successful
      setUploadState(prev => ({
        ...prev,
        progress: 100,
        status: 'success',
      }));

      return result.url;
    } catch (error) {
      console.error('Upload error:', error);
      
      const errorMessage = error instanceof Error ? error.message : 'Upload failed';
      
      setUploadState(prev => ({
        ...prev,
        status: 'error',
        error: errorMessage,
      }));
      
      // Show user-friendly error message
      Alert.alert(
        'Upload Failed',
        errorMessage,
        [
          { text: 'OK', style: 'default' }
        ]
      );
      
      throw error;
    }
  };

  const uploadProfileImageFunc = async (
    file: { uri: string; fileName?: string; mimeType?: string },
    type: 'avatar' | 'cover'
  ): Promise<string> => {
    try {
      console.log('Starting profile image upload:', file, type);
      
      // Validate file first
      const validation = validateFile({ ...file, type: 'image' }, 'profile-media');
      if (!validation.valid) {
        throw new Error(validation.error || 'Invalid file');
      }

      // Get current user
      const user = await getCurrentUser();
      if (!user) {
        throw new Error('Please sign in to upload images');
      }

      // Reset state and start upload
      setUploadState({
        progress: 0,
        status: 'uploading',
        fileName: file.fileName || `${type}_${Date.now()}`,
        fileType: 'image',
      });

      console.log('User authenticated, starting profile upload to Supabase...');

      // Upload to Supabase Storage with progress tracking
      const result = await uploadProfileImageFromStorage(
        file,
        user.id,
        type,
        {
          onProgress: (progress) => {
            console.log('Profile upload progress:', progress);
            setUploadState(prev => ({
              ...prev,
              progress,
              status: progress < 80 ? 'uploading' : 'processing',
            }));
          },
        }
      );

      console.log('Profile upload completed successfully:', result);

      // Mark as successful
      setUploadState(prev => ({
        ...prev,
        progress: 100,
        status: 'success',
      }));

      return result.url;
    } catch (error) {
      console.error('Profile upload error:', error);
      
      const errorMessage = error instanceof Error ? error.message : 'Profile upload failed';
      
      setUploadState(prev => ({
        ...prev,
        status: 'error',
        error: errorMessage,
      }));
      
      // Show user-friendly error message
      Alert.alert(
        'Upload Failed',
        errorMessage,
        [
          { text: 'OK', style: 'default' }
        ]
      );
      
      throw error;
    }
  };

  const resetUpload = () => {
    console.log('Resetting upload state');
    setUploadState({
      progress: 0,
      status: 'idle',
    });
  };

  return {
    uploadState,
    uploadToSupabase,
    uploadProfileImage: uploadProfileImageFunc,
    resetUpload,
  };
};