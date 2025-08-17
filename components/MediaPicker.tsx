import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Alert,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Image as ImageIcon, Video, X, Upload } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { MediaTypeOptions, ImagePickerOptions } from 'expo-image-picker';

interface MediaPickerProps {
  visible: boolean;
  onClose: () => void;
  onMediaSelected: (media: { uri: string; type: 'image' | 'video'; fileName?: string; mimeType?: string }) => void;
}

export default function MediaPicker({ visible, onClose, onMediaSelected }: MediaPickerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');

  const requestPermissions = async () => {
    try {
      console.log('Requesting media library permissions...');
      
      // For web, permissions are handled differently
      if (Platform.OS === 'web') {
        return true;
      }

      // Request media library permissions
      const { status: mediaStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      console.log('Media library permission status:', mediaStatus);
      
      if (mediaStatus !== 'granted') {
        Alert.alert(
          'Permission Required',
          'We need access to your photo library to upload images. Please enable this in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Try Again', 
              onPress: async () => {
                await ImagePicker.requestMediaLibraryPermissionsAsync();
              }
            }
          ]
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error('Permission request error:', error);
      Alert.alert('Error', 'Failed to request permissions. Please try again.');
      return false;
    }
  };

  const requestCameraPermissions = async () => {
    try {
      console.log('Requesting camera permissions...');
      
      if (Platform.OS === 'web') {
        Alert.alert('Not Available', 'Camera is not available on web platform. Please use the photo library option instead.');
        return false;
      }

      // Request camera permissions
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      console.log('Camera permission status:', cameraStatus);
      
      if (cameraStatus !== 'granted') {
        Alert.alert(
          'Camera Permission Required',
          'We need access to your camera to take photos. Please enable this in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Try Again', 
              onPress: async () => {
                await ImagePicker.requestCameraPermissionsAsync();
              }
            }
          ]
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error('Camera permission request error:', error);
      Alert.alert('Error', 'Failed to request camera permissions. Please try again.');
      return false;
    }
  };

  const getFileName = (uri: string, type: 'image' | 'video', mimeType?: string) => {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    
    // Determine extension from MIME type or fallback to default
    let extension = type === 'image' ? 'jpg' : 'mp4';
    
    if (mimeType) {
      const mimeToExt: { [key: string]: string } = {
        'image/jpeg': 'jpg',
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
    
    // Convert HEIC/HEIF to JPG for compatibility
    if (extension === 'heic' || extension === 'heif') {
      extension = 'jpg';
    }
    
    return `${type}_${timestamp}_${random}.${extension}`;
  };

  const handleImagePicker = async () => {
    console.log('Starting image picker...');
    
    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      console.log('Permission denied for image picker');
      return;
    }

    setIsLoading(true);
    setLoadingMessage('Opening photo library...');
    
    try {
      console.log('Launching image library...');
      
      // Create options object with platform-specific handling
      const options: ImagePickerOptions = {
        mediaTypes: Platform.OS === 'web' ? 'Images' as any : MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
        allowsMultipleSelection: false,
        exif: false,
        base64: false,
      };

      // Add presentation style only on native platforms
      if (Platform.OS !== 'web') {
        options.presentationStyle = ImagePicker.UIImagePickerPresentationStyle.AUTOMATIC;
      }
      
      const result = await ImagePicker.launchImageLibraryAsync(options);

      console.log('Image picker result:', result);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        console.log('Selected asset:', asset);
        
        // Validate the asset
        if (!asset.uri) {
          throw new Error('No valid image URI received');
        }

        // Get file extension and handle HEIC/HEIF files
        let fileExtension = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
        let mimeType = asset.mimeType || 'image/jpeg';
        
        // Special handling for iOS HEIC/HEIF images
        if (fileExtension === 'heic' || fileExtension === 'heif' || 
            mimeType === 'image/heic' || mimeType === 'image/heif') {
          console.log('Detected HEIC/HEIF image, will be converted to JPG for compatibility');
          fileExtension = 'jpg';
          mimeType = 'image/jpeg';
        }
        
        // Generate a clean filename
        const fileName = `image_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExtension}`;
        
        console.log('Image selected successfully:', { 
          uri: asset.uri, 
          fileName, 
          mimeType,
          width: asset.width,
          height: asset.height 
        });
        
        setLoadingMessage('Processing image...');
        
        // Small delay to show processing message
        setTimeout(() => {
          onMediaSelected({
            uri: asset.uri,
            type: 'image',
            fileName,
            mimeType,
          });
          onClose();
        }, 500);
      } else {
        console.log('Image picker was canceled or no assets');
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert(
        'Error', 
        'Failed to select image. Please try again or check your device permissions.',
        [
          { text: 'OK', style: 'default' }
        ]
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleVideoPicker = async () => {
    console.log('Starting video picker...');
    
    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      console.log('Permission denied for video picker');
      return;
    }

    setIsLoading(true);
    setLoadingMessage('Opening video library...');
    
    try {
      console.log('Launching video library...');
      
      // Create options object with platform-specific handling
      const options: ImagePickerOptions = {
        mediaTypes: Platform.OS === 'web' ? 'Videos' as any : MediaTypeOptions.Videos,
        allowsEditing: true,
        quality: 0.8,
        videoMaxDuration: 60, // 60 seconds max
        allowsMultipleSelection: false,
      };

      // Add platform-specific options
      if (Platform.OS !== 'web') {
        options.videoQuality = ImagePicker.VideoQuality.Medium;
        options.presentationStyle = ImagePicker.UIImagePickerPresentationStyle.AUTOMATIC;
      }
      
      const result = await ImagePicker.launchImageLibraryAsync(options);

      console.log('Video picker result:', result);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        console.log('Selected video asset:', asset);
        
        // Validate the asset
        if (!asset.uri) {
          throw new Error('No valid video URI received');
        }

        const fileName = getFileName(asset.uri, 'video', asset.mimeType);
        
        console.log('Video selected successfully:', { 
          uri: asset.uri, 
          fileName, 
          mimeType: asset.mimeType,
          duration: asset.duration,
          width: asset.width,
          height: asset.height 
        });
        
        setLoadingMessage('Processing video...');
        
        // Small delay to show processing message
        setTimeout(() => {
          onMediaSelected({
            uri: asset.uri,
            type: 'video',
            fileName,
            mimeType: asset.mimeType,
          });
          onClose();
        }, 500);
      } else {
        console.log('Video picker was canceled or no assets');
      }
    } catch (error) {
      console.error('Video picker error:', error);
      Alert.alert(
        'Error', 
        'Failed to select video. Please try again or check your device permissions.',
        [
          { text: 'OK', style: 'default' }
        ]
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleCamera = async () => {
    console.log('Starting camera...');
    
    if (Platform.OS === 'web') {
      Alert.alert('Not Available', 'Camera is not available on web platform. Please use the photo library option instead.');
      return;
    }

    const hasCameraPermission = await requestCameraPermissions();
    if (!hasCameraPermission) {
      console.log('Camera permission denied');
      return;
    }

    setIsLoading(true);
    setLoadingMessage('Opening camera...');
    
    try {
      console.log('Launching camera...');
      
      const options: ImagePickerOptions = {
        mediaTypes: MediaTypeOptions.All,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
        videoMaxDuration: 60,
        exif: false,
        base64: false,
        presentationStyle: ImagePicker.UIImagePickerPresentationStyle.AUTOMATIC,
        videoQuality: ImagePicker.VideoQuality.Medium,
      };

      const result = await ImagePicker.launchCameraAsync(options);

      console.log('Camera result:', result);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        console.log('Camera capture asset:', asset);
        
        // Validate the asset
        if (!asset.uri) {
          throw new Error('No valid media URI received from camera');
        }

        const type = asset.type === 'video' ? 'video' : 'image';
        const fileName = getFileName(asset.uri, type, asset.mimeType);
        
        console.log('Camera capture successful:', { 
          uri: asset.uri, 
          type, 
          fileName, 
          mimeType: asset.mimeType,
          width: asset.width,
          height: asset.height 
        });
        
        setLoadingMessage(`Processing ${type}...`);
        
        // Small delay to show processing message
        setTimeout(() => {
          onMediaSelected({
            uri: asset.uri,
            type,
            fileName,
            mimeType: asset.mimeType,
          });
          onClose();
        }, 500);
      } else {
        console.log('Camera was canceled or no assets');
      }
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert(
        'Error', 
        'Failed to capture media. Please try again or check your camera permissions.',
        [
          { text: 'OK', style: 'default' }
        ]
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Add Media</Text>
          <TouchableOpacity 
            style={styles.closeButton} 
            onPress={onClose}
            disabled={isLoading}
          >
            <X size={24} color={isLoading ? "#9CA3AF" : "#6B7280"} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <Text style={styles.subtitle}>Choose how you want to add media to your post</Text>

          <View style={styles.optionsContainer}>
            {Platform.OS !== 'web' && (
              <TouchableOpacity
                style={[styles.option, isLoading && styles.optionDisabled]}
                onPress={handleCamera}
                disabled={isLoading}
              >
                <View style={styles.optionIcon}>
                  <Camera size={32} color={isLoading ? "#9CA3AF" : "#3B82F6"} />
                </View>
                <Text style={[styles.optionTitle, isLoading && styles.disabledText]}>Camera</Text>
                <Text style={[styles.optionDescription, isLoading && styles.disabledText]}>
                  Take a photo or record a video
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.option, isLoading && styles.optionDisabled]}
              onPress={handleImagePicker}
              disabled={isLoading}
            >
              <View style={styles.optionIcon}>
                <ImageIcon size={32} color={isLoading ? "#9CA3AF" : "#10B981"} />
              </View>
              <Text style={[styles.optionTitle, isLoading && styles.disabledText]}>Photo Library</Text>
              <Text style={[styles.optionDescription, isLoading && styles.disabledText]}>
                Choose a photo from your library
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.option, isLoading && styles.optionDisabled]}
              onPress={handleVideoPicker}
              disabled={isLoading}
            >
              <View style={styles.optionIcon}>
                <Video size={32} color={isLoading ? "#9CA3AF" : "#8B5CF6"} />
              </View>
              <Text style={[styles.optionTitle, isLoading && styles.disabledText]}>Video Library</Text>
              <Text style={[styles.optionDescription, isLoading && styles.disabledText]}>
                Choose a video from your library (max 60s)
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.infoContainer}>
            <Upload size={20} color="#6B7280" />
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoText}>
                Supported formats: JPG, PNG, HEIF/HEIC, MP4, MOV{'\n'}
                Max video duration: 60 seconds
              </Text>
              <Text style={styles.infoSubtext}>
                Files will be automatically processed and optimized for sharing
              </Text>
            </View>
          </View>

          {isLoading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={styles.loadingText}>
                {loadingMessage || 'Processing...'}
              </Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  optionsContainer: {
    gap: 16,
    marginBottom: 32,
  },
  option: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  optionDisabled: {
    opacity: 0.5,
    backgroundColor: '#F3F4F6',
  },
  optionIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  optionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 8,
  },
  optionDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  disabledText: {
    color: '#9CA3AF',
  },
  infoContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoText: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    lineHeight: 18,
    marginBottom: 8,
  },
  infoSubtext: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
    lineHeight: 16,
  },
  loadingContainer: {
    marginTop: 20,
    padding: 20,
    backgroundColor: '#EFF6FF',
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
    marginTop: 12,
    textAlign: 'center',
  },
});