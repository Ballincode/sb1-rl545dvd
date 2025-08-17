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
  Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin, Calendar, Trophy, Heart, MessageCircle, Share, MoveHorizontal as MoreHorizontal, Award, Building, User, FileText, Grid2x2 as Grid, Settings, CreditCard as Edit3, LogOut, Shield, Bell, CircleHelp as HelpCircle, X, ChartBar as BarChart3, Target, Zap, ArrowLeft, UserPlus, MessageSquare } from 'lucide-react-native';
import { Users, Plus } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import PostCard from '@/components/PostCard';
import BallinLoadingScreen from '@/components/BallinLoadingScreen';
import { 
  getProfileById, 
  getUserExperiences,
  getUserCustomStats,
  getCurrentUser,
  areUsersConnected
} from '@/lib/supabase';
import { useUserPosts } from '@/hooks/useUserPosts';
import { sendConnectionRequest, getConnectionRequestStatus, cancelConnectionRequest } from '@/lib/notifications';
import { createConversation, getConversationBetweenUsers } from '@/lib/messaging';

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

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<'about' | 'posts' | 'stats'>('about');
  const [userProfile, setUserProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [experiences, setExperiences] = useState<any[]>([]);
  const [customStats, setCustomStats] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<any>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  // Calculate age from birth_date
  const calculateAge = (birthDate: string): number | null => {
    if (!birthDate) return null;
    
    try {
      const [month, day, year] = birthDate.split('/').map(num => parseInt(num, 10));
      
      if (!month || !day || !year || month < 1 || month > 12 || day < 1 || day > 31) {
        return null;
      }
      
      const birth = new Date(year, month - 1, day);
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

  // Use the custom hook to fetch user posts with the profile ID
  const {
    posts: userPosts,
    loading: postsLoading,
    error: postsError,
    refreshing: postsRefreshing,
    likePost,
    refreshPosts,
    refresh: refreshPostsData
  } = useUserPosts(id); // Pass the profile ID from URL params

  useEffect(() => {
    if (id) {
      loadUserProfile();
      loadCurrentUser();
    }
  }, [id]);

  // Load experiences and stats when userProfile changes
  useEffect(() => {
    if (userProfile?.id) {
      if (userProfile.position === 'Athlete' || userProfile.position === 'Coach') {
        loadUserExperiences();
      }
      if (userProfile.position === 'Athlete') {
        loadUserCustomStats();
      }
      checkConnectionStatus();
    }
  }, [userProfile?.id]);

  const loadCurrentUser = async () => {
    try {
      const user = await getCurrentUser();
      setCurrentUser(user);
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const loadUserProfile = async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      setError(null);
      
      const profile = await getProfileById(id);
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
      const userExperiences = await getUserExperiences(userProfile.id);
      setExperiences(userExperiences);
    } catch (err) {
      console.error('Error loading experiences:', err);
    }
  };

  const loadUserCustomStats = async () => {
    if (!userProfile?.id) return;
    
    try {
      const userStats = await getUserCustomStats(userProfile.id);
      setCustomStats(userStats);
    } catch (err) {
      console.error('Error loading custom stats:', err);
    }
  };

  const checkConnectionStatus = async () => {
    if (!userProfile?.id || !currentUser?.id) return;
    
    try {
      const connected = await areUsersConnected(userProfile.id);
      setIsConnected(connected);
      
      if (!connected) {
        const status = await getConnectionRequestStatus(userProfile.id);
        setConnectionStatus(status);
      }
    } catch (error) {
      console.error('Error checking connection status:', error);
    }
  };

  const handleConnect = async () => {
    if (!userProfile?.id || isConnecting) return;
    
    setIsConnecting(true);
    
    try {
      if (connectionStatus?.request_exists && connectionStatus?.is_requester) {
        // Cancel existing request
        const result = await cancelConnectionRequest(userProfile.id);
        if (result.success) {
          setConnectionStatus({ request_exists: false, request_status: 'none', is_requester: false, request_id: null });
        }
      } else {
        // Send new connection request
        const result = await sendConnectionRequest(userProfile.id);
        if (result.success) {
          setConnectionStatus({ 
            request_exists: true, 
            request_status: 'pending', 
            is_requester: true, 
            request_id: result.requestId 
          });
        }
      }
    } catch (error) {
      console.error('Error handling connection:', error);
      Alert.alert('Error', 'Failed to update connection. Please try again.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleMessage = async () => {
    if (!userProfile?.id) return;
    
    try {
      // Check if conversation already exists
      const conversationId = await getConversationBetweenUsers(userProfile.id);
      
      if (conversationId) {
        router.push(`/messages/${conversationId}`);
      } else {
        // Create new conversation
        const newConversationId = await createConversation(userProfile.id);
        router.push(`/messages/${newConversationId}`);
      }
    } catch (error) {
      console.error('Error opening conversation:', error);
      Alert.alert('Error', 'Could not open conversation. Please try again.');
    }
  };

  const handleBack = () => {
    router.back();
  };

  const handleLike = async (postId: string) => {
    try {
      await likePost(postId);
    } catch (error) {
      console.error('Failed to like post:', error);
    }
  };

  const formatJoinDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long' 
    });
  };

  const getConnectionButtonText = () => {
    if (isConnected) return 'Connected';
    if (connectionStatus?.request_exists) {
      if (connectionStatus.is_requester) {
        return 'Requested';
      } else {
        return 'Respond';
      }
    }
    return 'Connect';
  };

  const getConnectionButtonStyle = () => {
    if (isConnected) return styles.connectedButton;
    if (connectionStatus?.request_exists && connectionStatus.is_requester) {
      return styles.requestedButton;
    }
    return styles.connectButton;
  };

  const renderPost = (post: any) => {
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
        likes={post.likes_count || 0}
        comments={post.comments_count || 0}
        timeAgo={formatTimeAgo(post.created_at)}
        isLiked={post.user_has_liked || false}
        onLike={() => handleLike(post.id)}
        onCommentAdded={() => {
          refreshPostsData();
        }}
        updatePostInFeed={(postId, updates) => {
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
                    // Handle opening stat URL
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
            <Text style={styles.emptyStatsTitle}>No stats available</Text>
            <Text style={styles.emptyStatsText}>
              This user hasn't added any performance statistics yet
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  const renderAboutSection = () => (
    <View style={styles.tabContent}>
      <View style={styles.aboutSection}>
        <Text style={styles.aboutTitle}>About</Text>
        
        <Text style={styles.bioText}>
          {userProfile?.bio || 'No bio available...'}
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
                  No athlete metrics available
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Experience Section */}
        {(userProfile?.position === 'Athlete' || userProfile?.position === 'Coach' || userProfile?.position === 'Academy') && (
          <View style={styles.experienceSection}>
            <Text style={styles.experienceTitle}>Experience</Text>
            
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
                <Text style={styles.emptyExperienceTitle}>No experience listed</Text>
                <Text style={styles.emptyExperienceText}>
                  This user hasn't added any professional experience yet
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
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
            This user hasn't shared any posts yet
          </Text>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <BallinLoadingScreen message="Loading profile..." />
    );
  }

  if (error || !userProfile) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <ArrowLeft size={24} color="#374151" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={styles.placeholder} />
        </View>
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
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <ArrowLeft size={24} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{userProfile.name}</Text>
        <View style={styles.placeholder} />
      </View>
      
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
            
            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              {isConnected ? (
                <TouchableOpacity style={styles.messageButton} onPress={handleMessage}>
                  <MessageSquare size={16} color="#3B82F6" />
                  <Text style={styles.messageButtonText}>Message</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity 
                  style={getConnectionButtonStyle()}
                  onPress={handleConnect}
                  disabled={isConnecting}
                >
                  {isConnecting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <UserPlus size={16} color="#FFFFFF" />
                      <Text style={styles.connectButtonText}>
                        {getConnectionButtonText()}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  placeholder: {
    width: 40,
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
  actionButtons: {
    position: 'absolute',
    top: 20,
    right: 20,
    flexDirection: 'row',
    gap: 8,
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  connectButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  connectedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  requestedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F59E0B',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  messageButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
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
  experienceSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  experienceTitle: {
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
});