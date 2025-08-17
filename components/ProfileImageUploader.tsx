import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Camera, Upload, X } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { useUpload } from '@/hooks/useUpload';

interface ProfileImageUploaderProps {
  type: 'avatar' | 'cover';
  currentImageUrl?: string;
  onImageUploaded: (imageUrl: string) => void;
  disabled?: boolean;
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#374151',
    marginBottom: 12,
  },
  imageContainer: {
    position: 'relative',
    alignSelf: 'center',
    marginBottom: 8,
  },
  coverImageContainer: {
    alignSelf: 'stretch',
  },
  image: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#E5E7EB',
  },
  coverImage: {
    width: '100%',
    height: 120,
    borderRadius: 12,
  },
  uploadButton: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: '#3B82F6',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  coverUploadButton: {
    bottom: 12,
    right: 12,
  },
  uploadButtonDisabled: {
    backgroundColor: '#9CA3AF',
    shadowOpacity: 0,
    elevation: 0,
  },
  uploadButtonText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  helperText: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 16,
  },
});
export default function ProfileImageUploader({
  type,
  currentImageUrl,
  onImageUploaded,
  disabled = false,
}: ProfileImageUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const { uploadProfileImage } = useUpload();

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'We need access to your photo library to upload images.',
        [{ text: 'OK' }]
      );
      return false;
    }
    return true;
  };

  const handleImagePicker = async () => {
    if (disabled || isUploading) return;

    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: type === 'avatar' ? [1, 1] : [16, 9],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        await handleUpload(asset.uri, asset.fileName, asset.mimeType);
      }
    } catch (error) {
      console.error('Error selecting image:', error);
      Alert.alert('Error', 'Failed to select image. Please try again.');
    }
  };

  const handleUpload = async (uri: string, fileName?: string, mimeType?: string) => {
    try {
      setIsUploading(true);

      const uploadedUrl = await uploadProfileImage(
        { uri, fileName, mimeType },
        type
      );

      onImageUploaded(uploadedUrl);
      
      Alert.alert(
        'Success',
        `${type === 'avatar' ? 'Profile photo' : 'Cover image'} updated successfully!`
      );
    } catch (error) {
      console.error('Upload error:', error);
      Alert.alert(
        'Upload Failed',
        error instanceof Error ? error.message : 'Failed to upload image'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const getPlaceholderImage = () => {
    if (type === 'avatar') {
      return 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B';
    }
    return 'https://via.placeholder.com/1200x400/1E40AF/FFFFFF?text=BALLIN';
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {type === 'avatar' ? 'Profile Photo' : 'Cover Image'}
      </Text>
      
      <View style={[
        styles.imageContainer,
        type === 'cover' && styles.coverImageContainer
      ]}>
        <Image
          source={{ uri: currentImageUrl || getPlaceholderImage() }}
          style={[
            styles.image,
            type === 'cover' && styles.coverImage
          ]}
        />
        
        <TouchableOpacity
          style={[
            styles.uploadButton,
            type === 'cover' && styles.coverUploadButton,
            (disabled || isUploading) && styles.uploadButtonDisabled
          ]}
          onPress={handleImagePicker}
          disabled={disabled || isUploading}
        >
          {isUploading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Camera size={16} color="#FFFFFF" />
              <Text style={styles.uploadButtonText}>
                {currentImageUrl ? 'Change' : 'Upload'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
      
      <Text style={styles.helperText}>
        {type === 'avatar' 
          ? 'Recommended: Square image, at least 400x400px'
          : 'Recommended: 16:9 aspect ratio, at least 1200x400px'
        }
      </Text>
    </View>
  );
}