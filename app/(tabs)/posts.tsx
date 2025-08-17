import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  StyleSheet, 
  Alert,
  Modal,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Camera, Image as ImageIcon, MapPin, Users, Trophy, Calendar, X, Send, Zap, Target, Video, CircleCheck as CheckCircle, ChevronDown } from 'lucide-react-native';
import { FileText } from 'lucide-react-native';
import Header from '@/components/Header';
import MediaPicker from '@/components/MediaPicker';
import VideoPlayer from '@/components/VideoPlayer';
import UploadProgressModal from '@/components/UploadProgressModal';
import SportSelector from '@/components/SportSelector';
import LocationSelector from '@/components/LocationSelector';
import { usePosts } from '@/hooks/usePosts';
import { useUpload } from '@/hooks/useUpload';
import { getCurrentProfile } from '@/lib/supabase';

interface PostTemplate {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  template: string;
  color: string;
  postType: 'training' | 'achievement' | 'motivation' | 'event' | 'general';
  contextText: string;
}

interface MediaItem {
  uri: string;
  type: 'image' | 'video';
  fileName?: string;
  mimeType?: string;
}

interface PostType {
  id: 'training' | 'achievement' | 'opportunity' | 'event';
  title: string;
  icon: React.ReactNode;
  color: string;
  description: string;
}

const POST_TYPES: PostType[] = [
  {
    id: 'training',
    title: 'Training',
    icon: <Trophy size={16} color="#D97706" />,
    color: '#FEF3C7',
    description: ''
  },
  {
    id: 'achievement',
    title: 'Achievement',
    icon: <Target size={16} color="#CA8A04" />,
    color: '#FEF9C3',
    description: ''
  },
  {
    id: 'opportunity',
    title: 'Opportunity',
    icon: <Zap size={16} color="#059669" />,
    color: '#D1FAE5',
    description: ''
  },
  {
    id: 'event',
    title: 'Event',
    icon: <Calendar size={16} color="#7C3AED" />,
    color: '#E9D5FF',
    description: ''
  }
];

const postTemplates: PostTemplate[] = [
  {
    id: 'training',
    title: 'Training',
    description: 'Share workout',
    icon: <Trophy size={14} color="#D97706" />,
    template: 'Just finished an incredible training session! ',
    color: '#FEFCF9',
    postType: 'training',
    contextText: 'posted a new training update'
  },
  {
    id: 'achievement',
    title: 'Achievement',
    description: 'Celebrate win',
    icon: <Target size={14} color="#CA8A04" />,
    template: 'Excited to share that I just achieved ',
    color: '#FEFDF8',
    postType: 'achievement',
    contextText: 'shared an achievement'
  },
  {
    id: 'opportunity',
    title: 'Opportunity',
    description: 'Share opportunity',
    icon: <Zap size={14} color="#059669" />,
    template: 'Exciting opportunity available! ',
    color: '#F9FDF9',
    postType: 'opportunity',
    contextText: 'shared an opportunity'
  },
  {
    id: 'event',
    title: 'Event',
    description: 'Share news',
    icon: <Calendar size={14} color="#7C3AED" />,
    template: 'Join us for an exciting event! ',
    color: '#FDFAFF',
    postType: 'event',
    contextText: 'announced an event'
  },
  {
    id: 'general',
    title: 'General',
    description: 'Share thoughts',
    icon: <FileText size={14} color="#6B7280" />,
    template: '',
    color: '#F9FAFB',
    postType: 'general',
    contextText: 'shared a post'
  }
];


export default function PostsScreen() {
  const [postContent, setPostContent] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [selectedPostType, setSelectedPostType] = useState<PostType | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [showSportSelector, setShowSportSelector] = useState(false);
  const [showLocationSelector, setShowLocationSelector] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const { createNewPost } = usePosts();
  const { uploadState, uploadToSupabase, resetUpload } = useUpload();

  // Load user profile on component mount
  React.useEffect(() => {
    const loadProfile = async () => {
      try {
        const profile = await getCurrentProfile();
        setUserProfile(profile);
        // Set default post type to training
        setSelectedPostType(POST_TYPES[0]);
        // Set user's primary sport as default
        if (profile?.sports && profile.sports.length > 0) {
          setSelectedSports([profile.sports[0]]);
        }
      } catch (error) {
        console.error('Error loading profile:', error);
      }
    };
    loadProfile();
  }, []);

  const handlePostTypeSelect = (postType: PostType) => {
    setSelectedPostType(postType);
  };

  const handleClearPostType = () => {
    setSelectedPostType(null);
  };

  const handleSportsSelect = (sports: string[]) => {
    setSelectedSports(sports);
  };

  const handleLocationSelect = (location: string) => {
    setSelectedLocation(location);
  };

  const getSportsDisplayText = () => {
    if (selectedSports.length === 0) return 'Select sports for this post';
    if (selectedSports.length === 1) return selectedSports[0];
    if (selectedSports.length === 2) return `${selectedSports[0]} & ${selectedSports[1]}`;
    return `${selectedSports[0]} & ${selectedSports.length - 1} more`;
  };

  const handlePost = async () => {
    if (!postContent.trim()) {
      Alert.alert('Error', 'Please write something to share!');
      return;
    }

    if (!userProfile) {
      Alert.alert('Error', 'Please complete your profile first');
      return;
    }

    setIsPosting(true);
    
    try {
      let mediaUrls: { url: string; type: 'image' | 'video' }[] = [];

      // Upload media if selected
      if (selectedMedia) {
        try {
          console.log('Uploading media:', selectedMedia);
          const uploadedUrl = await uploadToSupabase(selectedMedia, selectedMedia.fileName);
          console.log('Media uploaded successfully:', uploadedUrl);
          
          mediaUrls.push({
            url: uploadedUrl,
            type: selectedMedia.type
          });
        } catch (uploadError) {
          console.error('Media upload failed:', uploadError);
          
          // Provide specific error message for Supabase configuration
          let errorMessage = 'Failed to upload media. Please try again.';
          if (uploadError instanceof Error) {
            if (uploadError.message.includes('Database not configured')) {
              errorMessage = 'Database not configured. Please click "Connect to Supabase" in the top right to set up your database connection.';
            } else if (uploadError.message.includes('Failed to fetch')) {
              errorMessage = 'Database connection failed. Please connect to Supabase by clicking "Connect to Supabase" in the top right.';
            } else {
              errorMessage = uploadError.message;
            }
          }
          
          Alert.alert('Upload Failed', errorMessage);
          setIsPosting(false);
          return;
        }
      }

      const postData = {
        content: postContent.trim(),
        post_type: (selectedPostType?.id || 'training') as 'training' | 'achievement' | 'opportunity' | 'event',
        location: selectedLocation || undefined,
        sports: selectedSports,
        media: mediaUrls.length > 0 ? mediaUrls : undefined,
      };

      console.log('Creating post with data:', postData);
      await createNewPost(postData);

      const postTypeText = selectedPostType ? selectedPostType.title.toLowerCase() : 'training';
      const mediaText = selectedMedia ? ` with ${selectedMedia.type}` : '';
      
      // Set success message and show success modal
      setSuccessMessage(`Your ${postTypeText}${mediaText} has been shared with your network!`);
      setShowSuccessModal(true);

      // Clear form
      setPostContent('');
      setSelectedLocation('');
      setSelectedSports(userProfile?.sports && userProfile.sports.length > 0 ? [userProfile.sports[0]] : []);
      setSelectedPostType(POST_TYPES[0]); // Default to 'training'
      setSelectedMedia(null);
      resetUpload();

    } catch (error) {
      console.error('Error creating post:', error);
      Alert.alert('Error', 'Failed to create post. Please try again.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleViewOnFeed = () => {
    setShowSuccessModal(false);
    // Navigate to the home feed tab to show the new post
    router.push('/(tabs)');
  };

  const handleCreateAnother = () => {
    setShowSuccessModal(false);
    // Stay on the current screen to create another post
  };

  const handleMediaSelected = (media: MediaItem) => {
    console.log('Media selected in posts screen:', media);
    setSelectedMedia(media);
  };

  const handleRemoveMedia = () => {
    setSelectedMedia(null);
    resetUpload();
  };

  const handleAddMedia = () => {
    console.log('Opening media picker...');
    setShowMediaPicker(true);
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Create Post" />
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Post Type Selection */}
        <View style={styles.postTypeSection}>
          <Text style={styles.sectionTitle}>What type of post is this?</Text>
          <View style={styles.postTypeGrid}>
            {POST_TYPES.map((postType) => (
              <TouchableOpacity
                key={postType.id}
                style={[
                  styles.postTypeCard,
                  { backgroundColor: postType.color },
                  selectedPostType?.id === postType.id && styles.selectedPostTypeCard
                ]}
                onPress={() => handlePostTypeSelect(postType)}
              >
                <View style={styles.postTypeIcon}>
                  {postType.icon}
                </View>
                <Text style={[
                  styles.postTypeTitle,
                  selectedPostType?.id === postType.id && styles.selectedPostTypeTitle
                ]}>
                  {postType.title}
                </Text>
                {selectedPostType?.id === postType.id && (
                  <View style={styles.selectedIndicator}>
                    <CheckCircle size={16} color="#3B82F6" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
          
          {selectedPostType && (
            <TouchableOpacity 
              style={styles.clearPostTypeButton}
              onPress={handleClearPostType}
            >
              <X size={16} color="#6B7280" />
              <Text style={styles.clearPostTypeText}>Clear selection</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Post Content */}
        <View style={styles.postSection}>
          <Text style={styles.sectionTitle}>What's on your mind?</Text>
          <TextInput
            style={styles.postInput}
            placeholder={
              selectedPostType 
                ? `Share your ${selectedPostType.title.toLowerCase()}...`
                : "Share your thoughts, achievements, or inspire your network..."
            }
            placeholderTextColor="#9CA3AF"
            value={postContent}
            onChangeText={setPostContent}
            multiline
            textAlignVertical="top"
            maxLength={2000}
            editable={!isPosting && uploadState.status !== 'uploading' && uploadState.status !== 'processing'}
          />
          <Text style={styles.characterCount}>
            {postContent.length}/2000 characters
          </Text>
        </View>

        {/* Quick Options */}
        <View style={styles.quickOptionsSection}>
          <Text style={styles.sectionTitle}>Add to your post</Text>
          
          <View style={styles.quickOptions}>
            <TouchableOpacity 
              style={[
                styles.quickOption,
                (uploadState.status === 'uploading' || uploadState.status === 'processing') && styles.quickOptionDisabled
              ]} 
              onPress={handleAddMedia}
              disabled={uploadState.status === 'uploading' || uploadState.status === 'processing'}
            >
              <ImageIcon size={20} color="#3B82F6" />
              <Text style={styles.quickOptionText}>Photo/Video</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.quickOption}
              onPress={() => setShowSportSelector(true)}
            >
              <Trophy size={20} color="#F59E0B" />
              <Text style={styles.quickOptionText}>
                {selectedSports.length > 0 ? `${selectedSports.length} Sport${selectedSports.length > 1 ? 's' : ''}` : 'Sports'}
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[
                styles.quickOption,
                (uploadState.status === 'uploading' || uploadState.status === 'processing') && styles.quickOptionDisabled
              ]}
              onPress={() => setShowLocationSelector(true)}
              disabled={uploadState.status === 'uploading' || uploadState.status === 'processing'}
            >
              <MapPin size={20} color="#10B981" />
              <Text style={styles.quickOptionText}>Location</Text>
            </TouchableOpacity>
          </View>
          
          {/* Selected Sports Display */}
          {selectedSports.length > 0 && (
            <View style={styles.selectedSportsContainer}>
              <Text style={styles.selectedSportsLabel}>Sports:</Text>
              <View style={styles.selectedSportsRow}>
                {selectedSports.map((sport) => (
                  <TouchableOpacity 
                    key={sport} 
                    style={styles.selectedSportChip}
                    onPress={() => {
                      setSelectedSports(prev => prev.filter(s => s !== sport));
                    }}
                  >
                    <Text style={styles.selectedSportChipText}>{sport}</Text>
                    <X size={14} color="#3B82F6" />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Media Section */}
        {selectedMedia && (
          <View style={styles.mediaSection}>
            <View style={styles.mediaHeader}>
              <Text style={styles.sectionTitle}>Media</Text>
              <TouchableOpacity 
                style={styles.removeMediaButton} 
                onPress={handleRemoveMedia}
                disabled={uploadState.status === 'uploading' || uploadState.status === 'processing'}
              >
                <X size={20} color="#EF4444" />
                <Text style={styles.removeMediaText}>Remove</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.mediaPreview}>
              {selectedMedia.type === 'image' ? (
                <Image source={{ uri: selectedMedia.uri }} style={styles.previewImage} />
              ) : (
                <View style={styles.previewVideo}>
                  <Image 
                    source={{ uri: selectedMedia.uri }} 
                    style={styles.previewImage}
                  />
                  <View style={styles.videoOverlay}>
                    <View style={styles.playIcon}>
                      <Video size={32} color="#FFFFFF" />
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* Upload Status Indicator */}
            {uploadState.status !== 'idle' && uploadState.status !== 'success' && (
              <View style={styles.uploadStatusContainer}>
                <View style={styles.uploadProgressBar}>
                  <View 
                    style={[
                      styles.uploadProgressFill,
                      { width: `${uploadState.progress}%` }
                    ]} 
                  />
                </View>
                <Text style={styles.uploadStatusText}>
                  {uploadState.status === 'uploading' ? 'Uploading...' : 'Processing...'} {Math.round(uploadState.progress)}%
                </Text>
              </View>
            )}

          </View>
        )}

        {/* Location */}
        {selectedLocation && (
          <View style={styles.locationSection}>
            <Text style={styles.sectionTitle}>Location</Text>
            <View style={styles.locationTag}>
              <MapPin size={16} color="#3B82F6" />
              <Text style={styles.locationText}>{selectedLocation}</Text>
              <TouchableOpacity 
                style={styles.removeLocationButton}
                onPress={() => setSelectedLocation('')}
              >
                <X size={16} color="#6B7280" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Post Button */}
        <View style={styles.postButtonSection}>
          <TouchableOpacity
            style={[
              styles.postButton,
              (!postContent.trim() || isPosting || uploadState.status === 'uploading' || uploadState.status === 'processing') && styles.postButtonDisabled
            ]}
            onPress={handlePost}
            disabled={!postContent.trim() || isPosting || uploadState.status === 'uploading' || uploadState.status === 'processing'}
          >
            <Send size={20} color="#FFFFFF" />
            <Text style={styles.postButtonText}>
              {isPosting 
                ? 'Sharing post...' 
                : uploadState.status === 'uploading' || uploadState.status === 'processing'
                ? 'Processing media...'
                : 'Share Post'
              }
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Media Picker Modal */}
      <MediaPicker
        visible={showMediaPicker}
        onClose={() => setShowMediaPicker(false)}
        onMediaSelected={handleMediaSelected}
      />

      {/* Sport Selector Modal */}
      <SportSelector
        visible={showSportSelector}
        onClose={() => setShowSportSelector(false)}
        onSelect={handleSportsSelect}
        selectedSports={selectedSports}
      />

      {/* Location Selector Modal */}
      <LocationSelector
        visible={showLocationSelector}
        onClose={() => setShowLocationSelector(false)}
        onSelect={handleLocationSelect}
        selectedLocation={selectedLocation}
      />

      {/* Upload Progress Modal */}
      <UploadProgressModal
        visible={uploadState.status === 'uploading' || uploadState.status === 'processing'}
        progress={uploadState.progress}
        status={uploadState.status}
        fileName={uploadState.fileName}
        fileType={uploadState.fileType}
        error={uploadState.error}
      />

      {/* Success Modal */}
      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={handleViewOnFeed}
      >
        <View style={styles.successOverlay}>
          <View style={styles.successModal}>
            <View style={styles.successIconContainer}>
              <CheckCircle size={64} color="#10B981" />
            </View>
            
            <Text style={styles.successTitle}>Post Shared!</Text>
            <Text style={styles.successMessage}>{successMessage}</Text>
            
            <View style={styles.successActions}>
              <TouchableOpacity 
                style={styles.viewPostButton}
                onPress={handleViewOnFeed}
              >
                <Text style={styles.viewPostButtonText}>View on Feed</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.createAnotherButton}
                onPress={handleCreateAnother}
              >
                <Text style={styles.createAnotherButtonText}>Create Another</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  content: {
    flex: 1,
  },
  postTypeSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginTop: 8,
  },
  postTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  postTypeCard: {
    width: '48%',
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    position: 'relative',
    minHeight: 60,
  },
  selectedPostTypeCard: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  postTypeIcon: {
    marginBottom: 6,
  },
  postTypeTitle: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 0,
  },
  selectedPostTypeTitle: {
    color: '#3B82F6',
  },
  selectedIndicator: {
    position: 'absolute',
    top: 6,
    right: 6,
  },
  clearPostTypeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    alignSelf: 'center',
    gap: 4,
  },
  clearPostTypeText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  userSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 4,
  },
  userTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  postContext: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginTop: 8,
  },
  quickOptionsSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  quickOptions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  quickOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    gap: 6,
  },
  quickOptionDisabled: {
    opacity: 0.5,
    backgroundColor: '#F3F4F6',
  },
  quickOptionText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#374151',
  },
  selectedSportsContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  selectedSportsLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    marginBottom: 8,
  },
  selectedSportsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  selectedSportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 4,
  },
  selectedSportChipText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  postSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginTop: 8,
  },
  postInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 20,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#111827',
    minHeight: 140,
    backgroundColor: '#F9FAFB',
  },
  characterCount: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
    textAlign: 'right',
    marginTop: 8,
  },
  mediaSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginTop: 8,
  },
  mediaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  removeMediaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
  },
  removeMediaText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#EF4444',
  },
  mediaPreview: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: 240,
    borderRadius: 16,
  },
  previewVideo: {
    width: '100%',
    height: 240,
    position: 'relative',
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },
  playIcon: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 30,
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadStatusContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  uploadProgressBar: {
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    marginBottom: 8,
    overflow: 'hidden',
  },
  uploadProgressFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 2,
  },
  uploadStatusText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    textAlign: 'center',
  },
  locationSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginTop: 8,
  },
  locationTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: 'flex-start',
    gap: 6,
  },
  locationText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
  },
  removeLocationButton: {
    padding: 2,
  },
  postButtonSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  postButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 18,
    borderRadius: 16,
    gap: 8,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  postButtonDisabled: {
    backgroundColor: '#9CA3AF',
    shadowOpacity: 0,
    elevation: 0,
  },
  postButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  // Success Modal Styles
  successOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  successModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    maxWidth: 360,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  successIconContainer: {
    marginBottom: 24,
    padding: 16,
    backgroundColor: '#F0FDF4',
    borderRadius: 50,
  },
  successTitle: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#111827',
    marginBottom: 12,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  successActions: {
    width: '100%',
    gap: 12,
  },
  viewPostButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  viewPostButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  createAnotherButton: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  createAnotherButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
  },
});