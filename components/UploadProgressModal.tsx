import React from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Upload, CircleCheck as CheckCircle, CircleAlert as AlertCircle } from 'lucide-react-native';

interface UploadProgressModalProps {
  visible: boolean;
  progress: number; // 0-100
  status: 'uploading' | 'processing' | 'success' | 'error';
  fileName?: string;
  fileType?: 'image' | 'video';
  error?: string;
}

export default function UploadProgressModal({
  visible,
  progress,
  status,
  fileName,
  fileType,
  error,
}: UploadProgressModalProps) {
  const getStatusText = () => {
    switch (status) {
      case 'uploading':
        return fileType === 'video' ? 'Uploading video...' : 'Uploading image...';
      case 'processing':
        return fileType === 'video' ? 'Processing video...' : 'Processing image...';
      case 'success':
        return 'Upload complete!';
      case 'error':
        return 'Upload failed';
      default:
        return 'Preparing upload...';
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'success':
        return <CheckCircle size={48} color="#10B981" />;
      case 'error':
        return <AlertCircle size={48} color="#EF4444" />;
      default:
        return <Upload size={48} color="#3B82F6" />;
    }
  };

  const getProgressColor = () => {
    switch (status) {
      case 'success':
        return '#10B981';
      case 'error':
        return '#EF4444';
      default:
        return '#3B82F6';
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.container}>
          <View style={styles.modal}>
            {/* Status Icon */}
            <View style={styles.iconContainer}>
              {status === 'uploading' || status === 'processing' ? (
                <View style={styles.animatedIconContainer}>
                  <Upload size={48} color="#3B82F6" />
                  <ActivityIndicator 
                    size="large" 
                    color="#3B82F6" 
                    style={styles.spinner}
                  />
                </View>
              ) : (
                getStatusIcon()
              )}
            </View>

            {/* Status Text */}
            <Text style={styles.statusText}>{getStatusText()}</Text>

            {/* File Name */}
            {fileName && (
              <Text style={styles.fileName} numberOfLines={1}>
                {fileName}
              </Text>
            )}

            {/* Progress Bar */}
            <View style={styles.progressContainer}>
              <View style={styles.progressBarBackground}>
                <View 
                  style={[
                    styles.progressBarFill,
                    { 
                      width: `${Math.min(100, Math.max(0, progress))}%`,
                      backgroundColor: getProgressColor()
                    }
                  ]} 
                />
              </View>
              <Text style={styles.progressText}>
                {Math.round(progress)}%
              </Text>
            </View>

            {/* Detailed Progress Steps */}
            <View style={styles.stepsContainer}>
              <View style={styles.step}>
                <View style={[
                  styles.stepIndicator,
                  progress >= 0 && styles.stepIndicatorActive,
                  progress >= 50 && styles.stepIndicatorComplete
                ]} />
                <Text style={[
                  styles.stepText,
                  progress >= 0 && styles.stepTextActive
                ]}>
                  Upload started
                </Text>
              </View>

              <View style={styles.step}>
                <View style={[
                  styles.stepIndicator,
                  progress >= 50 && styles.stepIndicatorActive,
                  progress >= 80 && styles.stepIndicatorComplete
                ]} />
                <Text style={[
                  styles.stepText,
                  progress >= 50 && styles.stepTextActive
                ]}>
                  {fileType === 'video' ? 'Processing video' : 'Optimizing image'}
                </Text>
              </View>

              <View style={styles.step}>
                <View style={[
                  styles.stepIndicator,
                  progress >= 100 && styles.stepIndicatorComplete
                ]} />
                <Text style={[
                  styles.stepText,
                  progress >= 100 && styles.stepTextActive
                ]}>
                  Upload complete
                </Text>
              </View>
            </View>

            {/* Error Message */}
            {status === 'error' && error && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Upload Speed/Time Estimate */}
            {(status === 'uploading' || status === 'processing') && progress > 0 && progress < 100 && (
              <View style={styles.estimateContainer}>
                <Text style={styles.estimateText}>
                  {status === 'uploading' ? 'Uploading...' : 'Processing...'}
                </Text>
                {fileType === 'video' && (
                  <Text style={styles.estimateSubtext}>
                    Video files may take longer to process
                  </Text>
                )}
              </View>
            )}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    width: Math.min(width - 40, 360),
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  iconContainer: {
    marginBottom: 24,
  },
  animatedIconContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  spinner: {
    position: 'absolute',
    transform: [{ scale: 1.5 }],
  },
  statusText: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 8,
  },
  fileName: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
    maxWidth: '100%',
  },
  progressContainer: {
    width: '100%',
    marginBottom: 24,
  },
  progressBarBackground: {
    width: '100%',
    height: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
    transition: 'width 0.3s ease',
  },
  progressText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    textAlign: 'center',
  },
  stepsContainer: {
    width: '100%',
    marginBottom: 16,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stepIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#E5E7EB',
    marginRight: 12,
  },
  stepIndicatorActive: {
    backgroundColor: '#3B82F6',
  },
  stepIndicatorComplete: {
    backgroundColor: '#10B981',
  },
  stepText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
  },
  stepTextActive: {
    color: '#374151',
    fontFamily: 'Inter-Medium',
  },
  errorContainer: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 16,
    width: '100%',
    marginTop: 16,
  },
  errorText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#DC2626',
    textAlign: 'center',
    lineHeight: 20,
  },
  estimateContainer: {
    alignItems: 'center',
    marginTop: 8,
  },
  estimateText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  estimateSubtext: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
    marginTop: 4,
    textAlign: 'center',
  },
});