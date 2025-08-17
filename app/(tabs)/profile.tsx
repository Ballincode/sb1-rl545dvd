import React, { useState, useEffect } from 'react';
import { 
  View, 
  ScrollView, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity, 
  ActivityIndicator, 
  Alert, 
  RefreshControl,
  Modal,
  Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin, Calendar, Trophy, Heart, MessageCircle, Share, MoveHorizontal as MoreHorizontal, Award, Building, User, FileText, Grid2x2 as Grid, Settings, CreditCard as Edit3, LogOut, Shield, Bell, CircleHelp as HelpCircle, X, ChartBar as BarChart3, Target, Zap } from 'lucide-react-native';
import { Users, Plus } from 'lucide-react-native';
import { router } from 'expo-router';
import PostCard from '@/components/PostCard';
import Header from '@/components/Header';
import EditProfileModal, { ProfileData } from '@/components/EditProfileModal';
import AgencyUserSearchModal from '@/components/AgencyUserSearchModal';
import BallinLoadingScreen from '@/components/BallinLoadingScreen';
import { 
  getCurrentProfile, 
  updateProfile, 
  saveUserCustomStats, 
  saveUserExperiences,
  getUserExperiences,
  getUserCustomStats,
  supabase 
} from '@/lib/supabase';
import { useUserPosts } from '@/hooks/useUserPosts';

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

export default function ProfileScreen() {
  const [activeTab, setActiveTab] = useState<'about' | 'posts' | 'stats'>('about');
  const [userProfile, setUserProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showUserSearchModal, setShowUserSearchModal] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [experiences, setExperiences] = useState<any[]>([]);
  const [customStats, setCustomStats] = useState<any[]>([]);

  // Calculate age from birth_date
  const calculateAge = (birthDate: string): number | null => {
    if (!birthDate) return null;
    
    try {
      // Parse MM/DD/YYYY format
      const [month, day, year] = birthDate.split('/').map(num => parseInt(num, 10));
      
      if (!month || !day || !year || month < 1 || month > 12 || day < 1 || day > 31) {
        return null;
      }
      
      const birth = new Date(year, month - 1, day); // month is 0-indexed in Date constructor
      const today = new Date();
      
      let age = today.getFullYear() - birth.getFullYear();
      const monthDiff = today.getMonth() - birth.getMonth();
      
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        age--;
      }
      
      return age >= 0 ? age : null;
    } catch (error) {
      return null;
    }
  };

  // Use the custom hook to fetch user posts
  const {
    posts: userPosts,
    loading: postsLoading,
    error: postsError,
    refreshing: postsRefreshing,
    likePost,
    refreshPosts,
    refresh: refreshPostsData
  } = useUserPosts(userProfile?.id);

  useEffect(() => {
    loadUserProfile();
  }, []);

  // Load experiences when userProfile changes
  useEffect(() => {
    if (userProfile?.id) {
      console.log('UserProfile changed, loading experiences for:', userProfile.id);
      if (userProfile.position === 'Athlete' || userProfile.position === 'Coach') {
        loadUserExperiences();
      }
      if (userProfile.position === 'Athlete') {
        loadUserCustomStats();
      }
    }
  }, [userProfile?.id]);
  const loadUserProfile = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const profile = await getCurrentProfile();
      if (profile) {
        setUserProfile(profile);
      } else {
        setError('Profile not found');
      }
    } catch (err) {
      console.error('Error loading profile:', err);
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const loadUserExperiences = async () => {
    if (!userProfile?.id) return;
    
    try {
      console.log('Loading experiences for user:', userProfile.id);
      const userExperiences = await getUserExperiences(userProfile.id);
      console.log('Loaded experiences:', userExperiences);
      setExperiences(userExperiences);
    } catch (err) {
      console.error('Error loading experiences:', err);
    }
  };

  const loadUserCustomStats = async () => {
    if (!userProfile?.id) return;
    
    try {
      console.log('Loading custom stats for user:', userProfile.id);
      const userStats = await getUserCustomStats(userProfile.id);
      console.log('Loaded custom stats:', userStats);
      setCustomStats(userStats);
    } catch (err) {
      console.error('Error loading custom stats:', err);
    }
  };
  const handleSaveProfile = async (profileData: ProfileData) => {
    try {
      setIsUpdating(true);
      
      console.log('Profile screen - saving profile data:', profileData);
      
      // Save experiences separately
      if (profileData.experiences && profileData.experiences.length > 0) {
        await saveUserExperiences(profileData.experiences);
      }
      
      // Save custom stats separately
      if (profileData.customStats && profileData.customStats.length > 0) {
        await saveUserCustomStats(profileData.customStats);
      }
      
      // Update profile
      await updateProfile(profileData);
      
      // Reload profile to get updated data
      await loadUserProfile();
      // Reload experiences after saving
      await loadUserExperiences();
      // Reload custom stats after saving
      await loadUserCustomStats();
      
      Alert.alert('Success', 'Profile updated successfully!');
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.');
      throw error; // Re-throw to let the modal handle it
    } finally {
      setIsUpdating(false);
    }
  };

  const handleLike = async (postId: string) => {
    try {
      await likePost(postId);
    } catch (error) {
      console.error('Failed to like post:', error);
    }
  };

  const handleAddBallinUser = () => {
    setShowSettingsModal(false);
    setShowUserSearchModal(true);
  };

  const handleUserAdded = (user: any) => {
    console.log('User added to agency:', user);
    // Here you could update local state or refresh data if needed
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              console.log('Signing out user...');
              
              // Clear all local state
              setUserProfile(null);
              
              // Sign out from Supabase (this will trigger the auth state change listener)
              const { error } = await supabase.auth.signOut();
              
              if (error) {
                console.error('Error during sign out:', error);
                // Even if there's an error, still redirect
              }
              
              // Close settings modal
              setShowSettingsModal(false);
              
              // Navigate to landing page
              router.replace('/');
              
              console.log('User signed out successfully');
            } catch (error) {
              console.error('Unexpected error during sign out:', error);
              // Force redirect even on error
              router.replace('/');
            }
          },
        },
      ]
    );
  };

  const formatJoinDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long' 
    });
  };

  const renderPost = (post: any) => {
    const isLiked = post.user_has_liked || false;
    
    return (
      <PostCard 
        key={post.id}
        postId={post.id}
        author={{
          id: userProfile?.id || '',
          name: userProfile?.name || 'Unknown User',
          username: userProfile?.username,
          sports: userProfile?.sports || [],
          position: userProfile?.position || '',
          avatar: userProfile?.avatar_url || 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
          verified: userProfile?.verified || false,
        }}
        content={post.content}
        location={post.location}
        sports={post.sports || []}
        postType={post.post_type}
        image={post.post_media?.find(media => media.media_type === 'image')?.media_url}
        video={post.post_media?.find(media => media.media_type === 'video')?.media_url}
        video={post.post_media?.find(media => media.media_type === 'video')?.media_url}
        likes={post.likes_count || 0}
        comments={post.comments_count || 0}
        timeAgo={formatTimeAgo(post.created_at)}
        isLiked={post.user_has_liked || false}
        onLike={() => handleLike(post.id)}
        onCommentAdded={() => {
          // Refresh posts to get updated comment count
          refreshPostsData();
        }}
        updatePostInFeed={(postId, updates) => {
          // Update the specific post in the user posts list
          // This will be handled by the useUserPosts hook
        }}
      />
    );
  };

  const renderStatsSection = () => (
    <View style={styles.tabContent}>
      <View style={styles.statsSection}>
        <Text style={styles.sectionTitle}>Performance Stats</Text>
        
        {customStats.length > 0 ? (
          <View style={styles.statsList}>
            {customStats.map((stat, index) => (
              <TouchableOpacity 
                key={stat.id || index} 
                style={styles.statCard}
                onPress={() => {
                  if (stat.url) {
                    handleOpenStatUrl(stat.url);
                  }
                }}
              >
                <View style={styles.statHeader}>
                  <View style={styles.statIconContainer}>
                    <BarChart3 size={20} color="#3B82F6" />
                  </View>
                  <View style={styles.statInfo}>
                    <Text style={styles.statName}>{stat.name}</Text>
                    <Text style={styles.statUrl} numberOfLines={1}>
                      {stat.url}
                    </Text>
                  </View>
                </View>
                <View style={styles.statAction}>
                  <Text style={styles.viewStatText}>View</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.emptyStatsContainer}>
            <Trophy size={32} color="#D1D5DB" />
            <Text style={styles.emptyStatsTitle}>No stats added yet</Text>
            <Text style={styles.emptyStatsText}>
              Add your performance statistics in your profile settings
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  const handleOpenStatUrl = async (url: string) => {
    try {
      // Ensure URL has a protocol
      let formattedUrl = url;
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        formattedUrl = `https://${url}`;
      }

      const canOpen = await Linking.canOpenURL(formattedUrl);
      if (canOpen) {
        await Linking.openURL(formattedUrl);
      } else {
        Alert.alert(
          'Cannot Open Link',
          `Unable to open: ${url}`,
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error opening URL:', error);
      Alert.alert(
        'Error',
        'Failed to open the link. Please check the URL and try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const renderAboutSection = () => (
    <View style={styles.tabContent}>
      <>
        {/* Bio Section */}
        <View style={styles.aboutSection}>
          <Text style={styles.aboutTitle}>About</Text>
          
          <Text style={styles.bioText}>
            {userProfile?.bio || 'Add a bio to tell your story...'}
          </Text>
          
          <View style={styles.detailsGrid}>
            {userProfile?.coach && (
              <View style={styles.detailItem}>
                <Trophy size={16} color="#6B7280" />
                <Text style={styles.detailText}>Coach: {userProfile.coach}</Text>
              </View>
            )}
            
            {userProfile?.website && (
              <View style={styles.detailItem}>
                <Award size={16} color="#6B7280" />
                <Text style={styles.detailText}>{userProfile.website}</Text>
              </View>
            )}
          </View>

          {/* Athlete Metrics Section - Only for Athletes */}
          {userProfile?.position === 'Athlete' && (
            <View style={styles.metricsSection}>
              <Text style={styles.metricsTitle}>Athlete Metrics</Text>
              
              <View style={styles.metricsGrid}>
                {userProfile?.height && (
                  <View style={styles.metricItem}>
                    <Text style={styles.metricLabel}>Height</Text>
                    <Text style={styles.metricValue}>{userProfile.height}</Text>
                  </View>
                )}
                
                {userProfile?.weight && (
                  <View style={styles.metricItem}>
                    <Text style={styles.metricLabel}>Weight</Text>
                    <Text style={styles.metricValue}>{userProfile.weight}</Text>
                  </View>
                )}
                
                {userProfile?.birth_date && calculateAge(userProfile.birth_date) !== null && (
                  <View style={styles.metricItem}>
                    <Text style={styles.metricLabel}>Age</Text>
                    <Text style={styles.metricValue}>{calculateAge(userProfile.birth_date)} years old</Text>
                  </View>
                )}
              </View>
              
              {!userProfile?.height && !userProfile?.weight && calculateAge(userProfile?.birth_date || '') === null && (
                <View style={styles.emptyMetricsContainer}>
                  <Text style={styles.emptyMetricsText}>
                    Add your athlete metrics in profile settings
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Agency Athletes Section - Only for Agencies */}
        {(userProfile?.position === 'Athlete' || userProfile?.position === 'Coach' || userProfile?.position === 'Academy') && (
          <View style={styles.agencyAthletesSection}>
            <Text style={styles.agencyAthletesTitle}>Experience</Text>
            
            {experiences.length > 0 ? (
              <View style={styles.experiencesList}>
                {experiences.map((experience) => (
                  <View key={experience.id} style={styles.experienceItem}>
                    <View style={styles.experienceHeader}>
                      <Text style={styles.experienceOrganization}>{experience.organization}</Text>
                      <Text style={styles.experienceTime}>
                        {experience.time_from} - {experience.time_to}
                      </Text>
                    </View>
                    <Text style={styles.experienceRole}>{experience.role}</Text>
                    <Text style={styles.experienceSport}>{experience.sport}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.emptyExperienceContainer}>
                <Users size={32} color="#D1D5DB" />
                <Text style={styles.emptyExperienceTitle}>No experience added yet</Text>
                <Text style={styles.emptyExperienceText}>
                  Add your professional experience in profile settings
                </Text>
              </View>
            )}
          </View>
        )}
      </>
    </View>
  );

  const renderPostsSection = () => (
    <View style={styles.tabContent}>
      <View style={styles.postsHeader}>
        <Text style={styles.sectionTitle}>Posts</Text>
        <Text style={styles.postsCount}>{userPosts.length} posts</Text>
      </View>
      
      {postsLoading && !postsRefreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Loading posts...</Text>
        </View>
      ) : postsError ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load posts</Text>
          <Text style={styles.errorSubtext}>{postsError}</Text>
        </View>
      ) : userPosts.length > 0 ? (
        <ScrollView 
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={postsRefreshing}
              onRefresh={refreshPostsData}
              colors={['#3B82F6']}
              tintColor="#3B82F6"
            />
          }
        >
          {userPosts.map(renderPost)}
        </ScrollView>
      ) : (
        <View style={styles.noPostsContainer}>
          <Text style={styles.noPostsText}>No posts yet</Text>
          <Text style={styles.noPostsSubtext}>
            Share your first post to get started!
          </Text>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <BallinLoadingScreen message="Loading your profile..." />
    );
  }

  if (error || !userProfile) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="Profile" showSearch />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load profile</Text>
          <Text style={styles.errorSubtext}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadUserProfile}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Profile" />
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Cover and Profile Section */}
        <View style={styles.profileHeader}>
          <Image source={{ uri: userProfile.cover_image_url }} style={styles.coverImage} />
          
          <View style={styles.profileInfo}>
            <Image source={{ uri: userProfile.avatar_url }} style={styles.avatar} />
            
            <View style={styles.userDetails}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{userProfile.name}</Text>
                {userProfile.verified && (
                  <View style={styles.verifiedBadge}>
                    <Text style={styles.verifiedText}>✓</Text>
                  </View>
                )}
              </View>
            
              {/* Account Type */}
              {userProfile.position && (
                <View style={styles.accountTypeLocationRow}>
                  <Text style={styles.accountType}>{userProfile.position}</Text>
                  {/* Location */}
                  {userProfile?.location && (
                    <View style={styles.locationContainer}>
                      <MapPin size={14} color="#6B7280" />
                      <Text style={styles.locationText}>{userProfile.location}</Text>
                    </View>
                  )}
                </View>
              )}
              
              {/* Connections Count */}
              <View style={styles.connectionsContainer}>
                <Text style={styles.connectionsText}>
                  {userProfile.followers_count || 0} {(userProfile.followers_count || 0) === 1 ? 'connection' : 'connections'}
                </Text>
              </View>
              
              {/* Sports Tags */}
              {userProfile.sports && userProfile.sports.length > 0 && (
                <View style={styles.headerSportTags}>
                  {userProfile.sports.map((sport, index) => (
                    <View key={`${sport}-${index}`} style={styles.sportTag}>
                      <Text style={styles.sportTagText}>{sport}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
            
            {/* Settings Button */}
            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={styles.settingsButton} 
                onPress={() => setShowSettingsModal(true)}
              >
                <Settings size={20} color="#6B7280" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Tab Navigation */}
        <View style={styles.tabNavigation}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'about' && styles.activeTabButton]}
            onPress={() => setActiveTab('about')}
          >
            <View style={styles.tabContentContainer}>
              <User size={20} color={activeTab === 'about' ? '#3B82F6' : '#6B7280'} />
              <Text style={[styles.tabButtonText, activeTab === 'about' && styles.activeTabButtonText]}>
                About
              </Text>
            </View>
          </TouchableOpacity>
          
          {userProfile?.position === 'Athlete' && (
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'stats' && styles.activeTabButton]}
              onPress={() => setActiveTab('stats')}
            >
              <View style={styles.tabContentContainer}>
                <Trophy size={20} color={activeTab === 'stats' ? '#3B82F6' : '#6B7280'} />
                <Text style={[styles.tabButtonText, activeTab === 'stats' && styles.activeTabButtonText]}>
                  Stats
                </Text>
              </View>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'posts' && styles.activeTabButton]}
            onPress={() => setActiveTab('posts')}
          >
            <View style={styles.tabContentContainer}>
              <Grid size={20} color={activeTab === 'posts' ? '#3B82F6' : '#6B7280'} />
              <Text style={[styles.tabButtonText, activeTab === 'posts' && styles.activeTabButtonText]}>
                Posts
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        {activeTab === 'about' ? renderAboutSection() : 
         activeTab === 'posts' ? renderPostsSection() : 
         renderStatsSection()}
      </ScrollView>

      {/* Settings Modal */}
      <Modal
        visible={showSettingsModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowSettingsModal(false)}
      >
        <SafeAreaView style={styles.settingsModalContainer}>
          <View style={styles.settingsModalHeader}>
            <Text style={styles.settingsModalTitle}>Settings</Text>
            <TouchableOpacity 
              style={styles.settingsModalCloseButton}
              onPress={() => setShowSettingsModal(false)}
            >
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          {/* Sports Section */}
          <ScrollView style={styles.settingsOptions}>
            <TouchableOpacity
              style={styles.settingsOption}
              onPress={() => {
                setShowSettingsModal(false);
                setShowEditModal(true);
              }}
            >
              <View style={styles.settingsOptionLeft}>
                <View style={styles.settingsOptionIcon}>
                  <Edit3 size={24} color="#3B82F6" />
                </View>
                <View style={styles.settingsOptionContent}>
                  <Text style={styles.settingsOptionText}>Edit Profile</Text>
                  <Text style={styles.settingsOptionDescription}>
                    Update your profile information, photos, and details
                  </Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Help & Support Option */}
            <TouchableOpacity 
              style={styles.settingsOption}
              onPress={() => {
                setShowSettingsModal(false);
                router.push('/help-support');
              }}
            >
              <View style={styles.settingsOptionLeft}>
                <View style={styles.settingsOptionIcon}>
                  <HelpCircle size={24} color="#F59E0B" />
                </View>
                <View style={styles.settingsOptionContent}>
                  <Text style={styles.settingsOptionText}>Help & Support</Text>
                  <Text style={styles.settingsOptionDescription}>
                    Get help and contact support
                  </Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Sign Out Option */}
            <TouchableOpacity
              style={[styles.settingsOption, styles.signOutOption]}
              onPress={() => {
                setShowSettingsModal(false);
                handleSignOut();
              }}
            >
              <View style={styles.settingsOptionLeft}>
                <View style={[styles.settingsOptionIcon, styles.signOutIcon]}>
                  <LogOut size={24} color="#EF4444" />
                </View>
                <View style={styles.settingsOptionContent}>
                  <Text style={[styles.settingsOptionText, styles.signOutText]}>Sign Out</Text>
                  <Text style={styles.settingsOptionDescription}>
                    Sign out of your account
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Edit Profile Modal */}
      <EditProfileModal
        visible={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSave={handleSaveProfile}
        currentProfile={userProfile}
      />

      {/* Agency User Search Modal */}
      <AgencyUserSearchModal
        visible={showUserSearchModal}
        onClose={() => setShowUserSearchModal(false)}
        onUserAdded={handleUserAdded}
      />
      {/* Agency User Search Modal */}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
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
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  profileHeader: {
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  coverImage: {
    width: '100%',
    height: 140,
  },
  profileInfo: {
    padding: 20,
    position: 'relative',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    position: 'absolute',
    top: -50,
    left: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  userDetails: {
    marginTop: 60,
    marginBottom: 20,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  name: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: '#111827',
    marginRight: 8,
  },
  verifiedBadge: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'Inter-Bold',
  },
  accountType: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  accountTypeLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  locationText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  headerSportTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  sportTag: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sportTagText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  connectionsContainer: {
    marginBottom: 8,
  },
  connectionsText: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#3B82F6',
  },
  joinDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  joinDateText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  actionButtons: {
    position: 'absolute',
    top: 20,
    right: 20,
    flexDirection: 'row',
    gap: 8,
  },
  settingsButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  tabNavigation: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabButton: {
    borderBottomColor: '#3B82F6',
  },
  tabContentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  activeTabButtonText: {
    color: '#3B82F6',
    fontFamily: 'Inter-SemiBold',
  },
  tabContent: {
    paddingBottom: 20,
  },
  aboutSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  aboutTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  bioText: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    lineHeight: 24,
    marginBottom: 20,
  },
  detailsGrid: {
    gap: 12,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  metricsSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  metricsTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  metricItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    minWidth: '45%',
    flex: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metricLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#1E293B',
  },
  emptyMetricsContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  emptyMetricsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  agencyAthletesSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  agencyAthletesTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  experiencesList: {
    gap: 16,
  },
  experienceItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  experienceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  experienceOrganization: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#1E293B',
    flex: 1,
    marginRight: 12,
  },
  experienceTime: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#64748B',
  },
  experienceRole: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 4,
  },
  experienceSport: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: '#64748B',
  },
  emptyExperienceContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  emptyExperienceTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 12,
    marginBottom: 8,
  },
  emptyExperienceText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  athletesGrid: {
    gap: 12,
  },
  athleteDisplayCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
  },
  athleteDisplayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  athleteDisplayAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  athleteDisplayInfo: {
    flex: 1,
  },
  athleteDisplayNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  athleteDisplayName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  athleteDisplayVerified: {
    color: '#3B82F6',
    fontSize: 14,
    fontFamily: 'Inter-Bold',
  },
  athleteDisplaySport: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 2,
  },
  athleteDisplayLinked: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#10B981',
  },
  athleteDisplayDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    lineHeight: 18,
    marginBottom: 12,
  },
  athleteProfileLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  athleteProfileLinkText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  statsSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  emptyStatsContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 24,
  },
  emptyStatsTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 12,
    marginBottom: 8,
  },
  emptyStatsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  statsList: {
    gap: 12,
  },
  statCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statInfo: {
    flex: 1,
  },
  statName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 4,
  },
  statUrl: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  statAction: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  viewStatText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  postsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  postsCount: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  noPostsContainer: {
    backgroundColor: '#FFFFFF',
    padding: 40,
    alignItems: 'center',
  },
  noPostsText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 8,
  },
  noPostsSubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
  },
  postCard: {
    // Removed - now using PostCard component
  },
  // Settings Modal Styles
  settingsModalContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  settingsModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  settingsModalTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  settingsModalCloseButton: {
    padding: 8,
  },
  sportsSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  sportsSectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 12,
  },
  sportsTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  noSportsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    fontStyle: 'italic',
  },
  settingsOptions: {
    flex: 1,
    paddingTop: 8,
  },
  settingsOption: {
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
  signOutOption: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  settingsOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingsOptionIcon: {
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
  signOutIcon: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FECACA',
  },
  settingsOptionContent: {
    flex: 1,
  },
  settingsOptionText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 2,
  },
  signOutText: {
    color: '#DC2626',
  },
  settingsOptionDescription: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
});