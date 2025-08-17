import React, { useEffect } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl, Text, ActivityIndicator, Modal } from 'react-native';
import { TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Filter, X, Trophy, Target, Zap, Calendar, Check, Users, MapPin } from 'lucide-react-native';
import Header from '@/components/Header';
import PostCard from '@/components/PostCard';
import BallinLoadingScreen from '@/components/BallinLoadingScreen';
import SportSelector from '@/components/SportSelector';
import LocationSelector from '@/components/LocationSelector';
import { usePosts } from '@/hooks/usePosts';

export default function HomeScreen() {
  const { posts, loading, error, refreshing, refresh, likePost, getLatestPosts, updatePostInFeed } = usePosts();
  
  // Filter states
  const [showFilterModal, setShowFilterModal] = React.useState(false);
  const [selectedPostTypes, setSelectedPostTypes] = React.useState<string[]>([]);
  const [selectedSports, setSelectedSports] = React.useState<string[]>([]);
  const [selectedLocation, setSelectedLocation] = React.useState('');
  const [showSportSelector, setShowSportSelector] = React.useState(false);
  const [showLocationSelector, setShowLocationSelector] = React.useState(false);
  
  // Filter options
  const POST_TYPE_FILTERS = [
    { id: 'training', title: 'Training', icon: <Trophy size={16} color="#FFFFFF" />, color: '#F97316', bgColor: '#FED7AA' },
    { id: 'achievement', title: 'Achievement', icon: <Target size={16} color="#FFFFFF" />, color: '#EAB308', bgColor: '#FEF08A' },
    { id: 'opportunity', title: 'Opportunity', icon: <Zap size={16} color="#FFFFFF" />, color: '#059669', bgColor: '#BBF7D0' },
    { id: 'event', title: 'Event', icon: <Calendar size={16} color="#FFFFFF" />, color: '#7C3AED', bgColor: '#DDD6FE' },
  ];
  
  // Filter posts based on selected filters
  const filteredPosts = React.useMemo(() => {
    let filtered = [...posts];
    
    // Filter by post type
    if (selectedPostTypes.length > 0) {
      filtered = filtered.filter(post => 
        selectedPostTypes.includes(post.post_type)
      );
    }
    
    // Filter by sports
    if (selectedSports.length > 0) {
      filtered = filtered.filter(post => {
        const postSports = post.sports || [];
        return selectedSports.some(selectedSport => 
          postSports.some(postSport => 
            postSport.toLowerCase().includes(selectedSport.toLowerCase())
          )
        );
      });
    }
    
    // Filter by location
    if (selectedLocation) {
      filtered = filtered.filter(post => 
        post.location?.toLowerCase().includes(selectedLocation.toLowerCase())
      );
    }
    
    return filtered;
  }, [posts, selectedPostTypes, selectedSports, selectedLocation]);
  
  // Get active filter count
  const activeFilterCount = selectedPostTypes.length + selectedSports.length + (selectedLocation ? 1 : 0);
  
  // Clear all filters
  const clearAllFilters = () => {
    setSelectedPostTypes([]);
    setSelectedSports([]);
    setSelectedLocation('');
  };
  
  // Handle post type filter toggle
  const togglePostType = (postType: string) => {
    setSelectedPostTypes(prev => 
      prev.includes(postType) 
        ? prev.filter(type => type !== postType)
        : [...prev, postType]
    );
  };

  // Refresh posts when screen comes into focus (e.g., after posting)
  useFocusEffect(
    React.useCallback(() => {
      // Only refresh if we're not already loading
      if (!loading && !refreshing) {
        getLatestPosts();
      }
    }, [loading, refreshing])
  );

  const handleLike = async (postId: string) => {
    try {
      await likePost(postId);
    } catch (error) {
      console.error('Failed to like post:', error);
    }
  };

  const handleCommentAdded = () => {
    // Don't need to refresh entire feed, PostCard handles local updates
    // getLatestPosts(); // Removed to prevent unnecessary API calls
  };

  if (loading && !refreshing) {
    return (
      <BallinLoadingScreen message="Loading your feed..." />
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Header title="Ball⚡n" showSearch showNotifications />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>
            {error.includes('Supabase not configured') || error.includes('Database not configured') 
              ? 'Database Not Connected' 
              : 'Connection Issue'
            }
          </Text>
          <Text style={styles.errorSubtext}>{error}</Text>
          {(error.includes('Supabase') || error.includes('Database not configured')) && (
            <Text style={styles.supabaseHint}>
              Click "Connect to Supabase" in the top right to set up your database connection.
            </Text>
          )}
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={() => refresh()}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title="Ball⚡n" showSearch showNotifications />
      
      {/* Filter Section */}
      <View style={styles.filterSection}>
        <TouchableOpacity 
          style={[
            styles.filterButton,
            activeFilterCount > 0 && styles.filterButtonActive
          ]}
          onPress={() => setShowFilterModal(true)}
        >
          <Filter size={20} color={activeFilterCount > 0 ? "#FFFFFF" : "#6B7280"} />
          <Text style={[
            styles.filterButtonText,
            activeFilterCount > 0 && styles.filterButtonTextActive
          ]}>
            Filter
          </Text>
          {activeFilterCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
            </View>
          )}
        </TouchableOpacity>
        
        {activeFilterCount > 0 && (
          <TouchableOpacity style={styles.clearButton} onPress={clearAllFilters}>
            <X size={16} color="#EF4444" />
            <Text style={styles.clearButtonText}>Clear All</Text>
          </TouchableOpacity>
        )}
        
        <View style={styles.resultsCount}>
          <Text style={styles.resultsCountText}>
            {filteredPosts.length} {filteredPosts.length === 1 ? 'post' : 'posts'}
          </Text>
        </View>
      </View>

      <ScrollView 
        style={styles.feed} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={['#3B82F6']}
            tintColor="#3B82F6"
          />
        }
      >
        {filteredPosts.length > 0 ? (
          filteredPosts.map((post) => (
            <PostCard 
              key={post.id}
              postId={post.id}
              author={{
                id: post.profiles?.id || '',
                name: post.profiles?.name || 'Unknown User',
                username: post.profiles?.username,
                sport: post.profiles?.position || '',
                position: post.profiles?.position || '',
                avatar: post.profiles?.avatar_url || 'https://images.pexels.com/photos/220453/pexels-photo-220453.jpeg?auto=compress&cs=tinysrgb&w=400',
                verified: post.profiles?.verified || false,
              }}
              content={post.content}
              location={post.location}
              sports={post.sports || []}
              postType={post.post_type}
              image={post.post_media?.find(media => media.media_type === 'image')?.media_url}
              video={post.post_media?.find(media => media.media_type === 'video')?.media_url}
              likes={Number(post.likes_count) || 0}
              comments={Number(post.comments_count) || 0}
              timeAgo={formatTimeAgo(post.created_at)}
              isLiked={post.user_has_liked || false}
              onLike={() => handleLike(post.id)}
              onCommentAdded={handleCommentAdded}
              updatePostInFeed={updatePostInFeed}
            />
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              {activeFilterCount > 0 ? 'No posts match your filters' : 'No posts yet'}
            </Text>
            <Text style={styles.emptySubtext}>
              {activeFilterCount > 0 ? 'Try adjusting your filters to see more posts' : 'Be the first to share something!'}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Filter Modal */}
      <Modal
        visible={showFilterModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowFilterModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Filter Posts</Text>
            <TouchableOpacity 
              style={styles.modalCloseButton}
              onPress={() => setShowFilterModal(false)}
            >
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.filterOptions}>
            {/* Post Type Filters */}
            <View style={styles.filterSectionContainer}>
              <Text style={styles.filterSectionTitle}>Post Types</Text>
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                style={styles.postTypeScrollView}
                contentContainerStyle={styles.postTypeScrollContent}
              >
                {POST_TYPE_FILTERS.map((postType) => (
                  <TouchableOpacity
                    key={postType.id}
                    style={[
                      styles.postTypeCard,
                      { backgroundColor: postType.bgColor },
                      selectedPostTypes.includes(postType.id) && styles.selectedPostTypeCard
                    ]}
                    onPress={() => togglePostType(postType.id)}
                  >
                    <View style={[styles.postTypeIcon, { backgroundColor: postType.color }]}>
                      {postType.icon}
                    </View>
                    <Text style={[
                      styles.postTypeTitle,
                      selectedPostTypes.includes(postType.id) && styles.selectedPostTypeTitle
                    ]}>
                      {postType.title}
                    </Text>
                    {selectedPostTypes.includes(postType.id) && (
                      <View style={styles.selectedIndicator}>
                        <Check size={16} color="#3B82F6" />
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Sports Filter */}
            <TouchableOpacity
              style={styles.filterOption}
              onPress={() => {
                setShowFilterModal(false);
                setShowSportSelector(true);
              }}
            >
              <View style={styles.filterOptionLeft}>
                <View style={styles.filterOptionIcon}>
                  <Trophy size={24} color="#F59E0B" />
                </View>
                <View style={styles.filterOptionContent}>
                  <Text style={styles.filterOptionText}>Sports</Text>
                  {selectedSports.length > 0 && (
                    <Text style={styles.filterOptionValue}>
                      {selectedSports.length === 1 ? selectedSports[0] : `${selectedSports.length} sports selected`}
                    </Text>
                  )}
                </View>
              </View>
              {selectedSports.length > 0 && (
                <View style={styles.filterActiveIndicator}>
                  <Check size={16} color="#FFFFFF" />
                </View>
              )}
            </TouchableOpacity>

            {/* Location Filter */}
            <TouchableOpacity
              style={styles.filterOption}
              onPress={() => {
                setShowFilterModal(false);
                setShowLocationSelector(true);
              }}
            >
              <View style={styles.filterOptionLeft}>
                <View style={styles.filterOptionIcon}>
                  <MapPin size={24} color="#10B981" />
                </View>
                <View style={styles.filterOptionContent}>
                  <Text style={styles.filterOptionText}>Location</Text>
                  {selectedLocation && (
                    <Text style={styles.filterOptionValue}>{selectedLocation}</Text>
                  )}
                </View>
              </View>
              {selectedLocation && (
                <View style={styles.filterActiveIndicator}>
                  <Check size={16} color="#FFFFFF" />
                </View>
              )}
            </TouchableOpacity>

            {/* Clear All Filters */}
            {activeFilterCount > 0 && (
              <View style={styles.clearAllSection}>
                <TouchableOpacity
                  style={styles.clearAllOption}
                  onPress={() => {
                    clearAllFilters();
                    setShowFilterModal(false);
                  }}
                >
                  <View style={styles.clearAllLeft}>
                    <View style={styles.clearAllIcon}>
                      <X size={24} color="#EF4444" />
                    </View>
                    <View>
                      <Text style={styles.clearAllText}>Clear All Filters</Text>
                      <Text style={styles.clearAllSubtext}>Remove all active filters</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Filter Selectors */}
      <SportSelector
        visible={showSportSelector}
        onClose={() => setShowSportSelector(false)}
        onSelect={setSelectedSports}
        selectedSports={selectedSports}
      />

      <LocationSelector
        visible={showLocationSelector}
        onClose={() => setShowLocationSelector(false)}
        onSelect={setSelectedLocation}
        selectedLocation={selectedLocation}
      />
    </View>
  );
}

const formatTimeAgo = (dateString: string): string => {
  const now = new Date();
  const postDate = new Date(dateString);
  const diffInSeconds = Math.floor((now.getTime() - postDate.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return 'now';
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes}m`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours}h`;
  } else {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days}d`;
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  feed: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    marginTop: 12,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  errorText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#EF4444',
    textAlign: 'center',
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
  },
  filterSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    gap: 12,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 8,
    position: 'relative',
  },
  filterButtonActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  filterButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  filterBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  filterBadgeText: {
    fontSize: 11,
    fontFamily: 'Inter-Bold',
    color: '#FFFFFF',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 4,
  },
  clearButtonText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#EF4444',
  },
  resultsCount: {
    flex: 1,
    alignItems: 'flex-end',
  },
  resultsCountText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  modalCloseButton: {
    padding: 8,
  },
  filterOptions: {
    flex: 1,
    paddingTop: 8,
  },
  filterSectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  filterSectionContainer: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 16,
  },
  postTypeScrollView: {
    flexGrow: 0,
  },
  postTypeScrollContent: {
    paddingHorizontal: 16,
    gap: 6,
  },
  postTypeCard: {
    width: 75,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    position: 'relative',
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  selectedPostTypeCard: {
    borderColor: '#3B82F6',
    borderWidth: 2,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  postTypeIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  postTypeTitle: {
    fontSize: 10,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    textAlign: 'center',
  },
  selectedPostTypeTitle: {
    color: '#3B82F6',
  },
  selectedIndicator: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 1,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  filterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  filterOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  filterOptionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterOptionContent: {
    flex: 1,
  },
  filterOptionText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 2,
  },
  filterOptionValue: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  filterActiveIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  clearAllSection: {
    paddingTop: 16,
    paddingBottom: 8,
  },
  clearAllOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 16,
    paddingVertical: 20,
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  clearAllLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  clearAllIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  clearAllText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#DC2626',
    marginBottom: 2,
  },
  clearAllSubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#EF4444',
  },
  supabaseHint: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
});