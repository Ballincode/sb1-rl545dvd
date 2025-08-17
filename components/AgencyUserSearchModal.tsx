import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, Search, Users, Plus, Check, MapPin, Trophy } from 'lucide-react-native';
import { searchProfiles, getCurrentUser, Profile, supabase } from '@/lib/supabase';

interface AgencyUserSearchModalProps {
  visible: boolean;
  onClose: () => void;
  onUserAdded: (user: Profile) => void;
  currentAgencyUsers?: Profile[];
}

export default function AgencyUserSearchModal({
  visible,
  onClose,
  onUserAdded,
  currentAgencyUsers = []
}: AgencyUserSearchModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [addingUserId, setAddingUserId] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      loadCurrentUser();
      // Load all users when modal opens
      setTimeout(() => {
        if (searchQuery.length === 0) {
          loadAllUsers();
        }
      }, 100);
    }
  }, [visible]);

  useEffect(() => {
    if (searchQuery.trim().length >= 1) {
      performSearch();
    } else {
      // Load all users when no search query
      loadAllUsers();
    }
  }, [searchQuery, currentUser, currentAgencyUsers]);

  const loadAllUsers = async () => {
    try {
      setLoading(true);
      setError(null);

      // Check if Supabase is configured
      if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
        console.warn('Supabase not configured - cannot load users');
        setError('Database not configured. Please check your Supabase connection.');
        setLoading(false);
        return;
      }

      // Get suggested profiles (all users) with timeout
      const profilesPromise = supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
        
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Database request timeout')), 10000)
      );
      
      const { data, error } = await Promise.race([
        profilesPromise,
        timeoutPromise
      ]) as any;

      if (error) {
        console.error('Database error loading users:', error);
        // Handle network errors gracefully
        if (error.message?.includes('Failed to fetch') || 
            error.message?.includes('Network request failed') ||
            error.message?.includes('TypeError: Failed to fetch') ||
            error.message?.includes('Database request timeout')) {
          setError('Connection failed. Please check your internet connection and Supabase configuration.');
        } else {
          setError('Failed to load users. Please check your database connection.');
        }
        setLoading(false);
        return;
      }

      if (!data) {
        console.warn('No data returned from database');
        setSearchResults([]);
        setLoading(false);
        return;
      }

      // Filter out current user and already added users
      const filteredResults = data.filter(user => {
        const isCurrentUser = currentUser && user.id === currentUser.id;
        const isAlreadyAdded = currentAgencyUsers.some(agencyUser => agencyUser.id === user.id);
        return !isCurrentUser && !isAlreadyAdded;
      });

      setSearchResults(filteredResults);
    } catch (err) {
      console.error('Error loading all users:', err);
      
      // Handle network/connection errors gracefully
      if (err instanceof Error) {
        if (err.message.includes('Failed to fetch') || 
            err.message.includes('Network request failed') ||
            err.message.includes('TypeError: Failed to fetch') ||
            err.name === 'TypeError') {
          setError('Connection failed. Please check your internet connection and ensure Supabase is configured by clicking "Connect to Supabase" in the top right.');
        } else {
          setError('Failed to load users. Please try again.');
        }
      } else {
        setError('Failed to load users. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const loadCurrentUser = async () => {
    try {
      const user = await getCurrentUser();
      if (user) {
        // Get the full profile
        const profiles = await searchProfiles(user.email || '', 1);
        if (profiles.length > 0) {
          setCurrentUser(profiles[0]);
        }
      }
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const performSearch = async () => {
    try {
      setLoading(true);
      setError(null);

      // Check if Supabase is configured
      if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
        console.warn('Supabase not configured - cannot search users');
        setError('Database not configured. Please check your Supabase connection.');
        setLoading(false);
        return;
      }

      // Add timeout to search request
      const searchPromise = searchProfiles(searchQuery, 20);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Search request timeout')), 8000)
      );
      
      const results = await Promise.race([
        searchPromise,
        timeoutPromise
      ]) as any;
      
      // Filter out current user and already added users
      const filteredResults = results.filter(user => {
        const isCurrentUser = currentUser && user.id === currentUser.id;
        const isAlreadyAdded = currentAgencyUsers.some(agencyUser => agencyUser.id === user.id);
        return !isCurrentUser && !isAlreadyAdded;
      });

      setSearchResults(filteredResults);
    } catch (err) {
      console.error('Search error:', err);
      
      // Handle network/connection errors gracefully
      if (err instanceof Error) {
        if (err.message.includes('Failed to fetch') || 
            err.message.includes('Network request failed') ||
            err.message.includes('TypeError: Failed to fetch') ||
            err.name === 'TypeError') {
          setError('Connection failed. Please check your internet connection and ensure Supabase is configured by clicking "Connect to Supabase" in the top right.');
        } else {
          setError('Failed to search users. Please try again.');
        }
      } else {
        setError('Failed to search users. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async (user: Profile) => {
    try {
      setAddingUserId(user.id);
      
      // Here you would typically make an API call to associate the user with the agency
      // For now, we'll just call the callback
      onUserAdded(user);
      
      // Remove the user from search results
      setSearchResults(prev => prev.filter(u => u.id !== user.id));
      
      Alert.alert(
        'User Added',
        `${user.name} has been added to your agency.`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Error adding user:', error);
      Alert.alert('Error', 'Failed to add user. Please try again.');
    } finally {
      setAddingUserId(null);
    }
  };

  const handleClose = () => {
    setSearchQuery('');
    setSearchResults([]);
    setError(null);
    onClose();
  };

  const renderUserCard = (user: Profile) => {
    const isAdding = addingUserId === user.id;
    
    return (
      <View key={user.id} style={styles.userCard}>
        <View style={styles.userInfo}>
          <View style={styles.avatarContainer}>
            <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
            {user.verified && (
              <View style={styles.verifiedBadge}>
                <Check size={12} color="#FFFFFF" />
              </View>
            )}
          </View>
          
          <View style={styles.userDetails}>
            <View style={styles.nameRow}>
              <Text style={styles.userName}>{user.name}</Text>
              {user.verified && (
                <View style={styles.verifiedIndicator}>
                  <Text style={styles.verifiedText}>✓</Text>
                </View>
              )}
            </View>
            
            <Text style={styles.userPosition}>{user.position || 'User'}</Text>
            
            {user.sports && user.sports.length > 0 && (
              <View style={styles.sportsContainer}>
                <Trophy size={12} color="#F59E0B" />
                <Text style={styles.sportsText}>
                  {user.sports.slice(0, 2).join(', ')}
                  {user.sports.length > 2 && ` +${user.sports.length - 2} more`}
                </Text>
              </View>
            )}
            
            {user.location && (
              <View style={styles.locationContainer}>
                <MapPin size={12} color="#6B7280" />
                <Text style={styles.locationText}>{user.location}</Text>
              </View>
            )}
          </View>
        </View>
        
        <TouchableOpacity
          style={[styles.addButton, isAdding && styles.addButtonDisabled]}
          onPress={() => handleAddUser(user)}
          disabled={isAdding}
        >
          {isAdding ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Plus size={16} color="#FFFFFF" />
              <Text style={styles.addButtonText}>Add</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.headerLeft}>
              <View style={styles.iconContainer}>
                <Users size={24} color="#3B82F6" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Add Ballin User</Text>
                <Text style={styles.headerSubtitle}>
                  Search and add users to your agency
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <View style={styles.searchWrapper}>
            <Search size={20} color="#6B7280" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name, username, or sport..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={18} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Search Instructions */}
        {searchQuery.length === 0 && searchResults.length === 0 && !loading && (
          <View style={styles.instructionsContainer}>
            <Users size={48} color="#D1D5DB" />
            <Text style={styles.instructionsTitle}>Browse All Users</Text>
            <Text style={styles.instructionsText}>
              All users on the platform will appear below, or use the search to find specific users
            </Text>
            <View style={styles.tipsList}>
              <Text style={styles.tipItem}>• Search by name or username</Text>
              <Text style={styles.tipItem}>• Search by sport or position</Text>
              <Text style={styles.tipItem}>• Search by location</Text>
            </View>
          </View>
        )}

        {/* Results */}
        <ScrollView style={styles.resultsContainer} showsVerticalScrollIndicator={false}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={styles.loadingText}>Searching users...</Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={performSearch}>
                <Text style={styles.retryButtonText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : searchQuery.length >= 1 || searchResults.length > 0 ? (
            <>
              <View style={styles.resultsHeader}>
                <Text style={styles.resultsCount}>
                  {searchResults.length} {searchResults.length === 1 ? 'user' : 'users'} found
                </Text>
              </View>

              {searchResults.length > 0 ? (
                searchResults.map(renderUserCard)
              ) : (
                <View style={styles.noResults}>
                  <Users size={48} color="#D1D5DB" />
                  <Text style={styles.noResultsTitle}>No users found</Text>
                  <Text style={styles.noResultsText}>
                    Try adjusting your search terms or search for different criteria
                  </Text>
                </View>
              )}
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  headerSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    marginTop: 2,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#111827',
  },
  instructionsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 60,
  },
  instructionsTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  instructionsText: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  tipsList: {
    alignItems: 'flex-start',
  },
  tipItem: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
    marginBottom: 8,
  },
  resultsContainer: {
    flex: 1,
  },
  loadingContainer: {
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
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#EF4444',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  resultsHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  resultsCount: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  userDetails: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  userName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  verifiedIndicator: {
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: 'Inter-Bold',
  },
  userPosition: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 4,
  },
  sportsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 4,
  },
  sportsText: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#F59E0B',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  addButtonDisabled: {
    backgroundColor: '#9CA3AF',
    shadowOpacity: 0,
    elevation: 0,
  },
  addButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  noResults: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  noResultsTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  noResultsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
});