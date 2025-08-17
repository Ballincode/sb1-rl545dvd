import React, { useState, useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  StyleSheet, 
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Filter, X, Users, MapPin, Calendar, Award, Trophy, Check, Building } from 'lucide-react-native';
import Header from '@/components/Header';
import ConnectionCard from '@/components/ConnectionCard';
import BallinLoadingScreen from '@/components/BallinLoadingScreen';
import SportSelector from '@/components/SportSelector';
import AgeRangeSelector from '@/components/AgeRangeSelector';
import WeightRangeSelector from '@/components/WeightRangeSelector';
import HeightRangeSelector from '@/components/HeightRangeSelector';
import AccountTypeSelector from '@/components/AccountTypeSelector';
import LocationSelector from '@/components/LocationSelector';
import { getSuggestedProfiles, Profile, getCurrentUser, supabase } from '@/lib/supabase';

// Helper function to get user's connections
const getUserConnections = async () => {
  try {
    const { data, error } = await supabase
      .from('connections')
      .select('follower_id, following_id');
    
    if (error) {
      console.error('Error fetching connections:', error);
      return [];
    }
    
    return data || [];
  } catch (error) {
    console.error('Error in getUserConnections:', error);
    return [];
  }
};

interface FilterType {
  type: 'sport' | 'accountType' | 'age' | 'weight' | 'height' | 'location';
  label: string;
  value?: any;
}

const FILTER_OPTIONS: FilterType[] = [
  { type: 'sport', label: 'Sport' },
  { type: 'accountType', label: 'Account Type' },
  { type: 'age', label: 'Age' },
  { type: 'weight', label: 'Weight' },
  { type: 'height', label: 'Height' },
  { type: 'location', label: 'Location' },
];

export default function NetworkScreen() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectedUserIds, setConnectedUserIds] = useState<Set<string>>(new Set());
  
  // Filter states
  const [activeFilters, setActiveFilters] = useState<FilterType[]>([]);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showSportSelector, setShowSportSelector] = useState(false);
  const [showAgeSelector, setShowAgeSelector] = useState(false);
  const [showWeightSelector, setShowWeightSelector] = useState(false);
  const [showHeightSelector, setShowHeightSelector] = useState(false);
  const [showLocationSelector, setShowLocationSelector] = useState(false);
  const [showAccountTypeSelector, setShowAccountTypeSelector] = useState(false);
  
  // Filter values
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [selectedAccountTypes, setSelectedAccountTypes] = useState<string[]>([]);
  const [selectedAgeRange, setSelectedAgeRange] = useState<{ min: number; max: number } | null>(null);
  const [selectedWeightRange, setSelectedWeightRange] = useState<{ min: number; max: number } | null>(null);
  const [selectedHeightRange, setSelectedHeightRange] = useState<{ min: number; max: number } | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<string>('');

  useEffect(() => {
    loadProfiles();
    loadConnectedUsers();
  }, []);

  const loadConnectedUsers = async () => {
    try {
      const user = await getCurrentUser();
      if (!user) return;
      
      const connections = await getUserConnections();
      const connectedIds = new Set<string>();
      
      // Add all users that the current user is connected to
      connections.forEach(connection => {
        if (connection.follower_id === user.id) {
          connectedIds.add(connection.following_id);
        }
        if (connection.following_id === user.id) {
          connectedIds.add(connection.follower_id);
        }
      });
      
      setConnectedUserIds(connectedIds);
    } catch (error) {
      console.error('Error loading connected users:', error);
    }
  };

  const loadProfiles = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      // Get current user and data in parallel for better performance
      const user = await getCurrentUser();
      
      if (!user) {
        // If no user, just get profiles without connection filtering
        const profilesData = await getSuggestedProfiles(50);
        setProfiles(profilesData);
        setConnectedUserIds(new Set());
        return;
      }

      // Get profiles and connections in parallel for authenticated users
      const [profilesData, connectionsData] = await Promise.all([
        getSuggestedProfiles(100), // Increased to get more suggestions
        getUserConnections()
      ]);
      
      // Create set of connected user IDs
      const connectedIds = new Set<string>();
      connectionsData.forEach(connection => {
        if (connection.follower_id === user.id) {
          connectedIds.add(connection.following_id);
        }
        if (connection.following_id === user.id) {
          connectedIds.add(connection.follower_id);
        }
      });
      
      setConnectedUserIds(connectedIds);
      
      // Filter out connected users and current user
      const filteredData = profilesData.filter(profile => 
        profile.id !== user.id && !connectedIds.has(profile.id)
      );
      
      setProfiles(filteredData);
    } catch (err) {
      console.error('Error loading profiles:', err);
      setError(err instanceof Error ? err.message : 'Failed to load profiles');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Reload connected users when refreshing
  const handleRefresh = () => {
    loadProfiles(true);
  };

  // Extract numeric value from weight string (e.g., "75 kg" -> 75)
  const extractWeight = (weightStr: string): number | null => {
    if (!weightStr) return null;
    const match = weightStr.match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : null;
  };

  // Extract numeric value from height string (e.g., "180 cm" -> 180)
  const extractHeight = (heightStr: string): number | null => {
    if (!heightStr) return null;
    const match = heightStr.match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : null;
  };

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

  const filteredProfiles = useMemo(() => {
    let filtered = [...profiles];
    
    // Additional filter to ensure no connected users slip through
    filtered = filtered.filter(profile => 
      !connectedUserIds.has(profile.id)
    );

    // Apply sport filter
    if (selectedSports.length > 0) {
      filtered = filtered.filter(profile => {
        const profileSports = profile.sports || [];
        return selectedSports.some(selectedSport => 
          profileSports.some(profileSport => 
            profileSport.toLowerCase().includes(selectedSport.toLowerCase())
          )
        );
      });
    }

    // Apply account type filter
    if (selectedAccountTypes.length > 0) {
      filtered = filtered.filter(profile => 
        selectedAccountTypes.some(selectedType =>
          profile.position?.toLowerCase() === selectedType.toLowerCase()
        )
      );
    }

    // Apply age filter
    if (selectedAgeRange) {
      filtered = filtered.filter(profile => {
        const age = calculateAge(profile.birth_date || '');
        if (age === null) return false;
        return age >= selectedAgeRange.min && age <= selectedAgeRange.max;
      });
    }

    // Apply weight filter
    if (selectedWeightRange) {
      filtered = filtered.filter(profile => {
        const weight = extractWeight(profile.weight || '');
        if (weight === null) return false;
        return weight >= selectedWeightRange.min && weight <= selectedWeightRange.max;
      });
    }

    // Apply height filter
    if (selectedHeightRange) {
      filtered = filtered.filter(profile => {
        const height = extractHeight(profile.height || '');
        if (height === null) return false;
        return height >= selectedHeightRange.min && height <= selectedHeightRange.max;
      });
    }

    // Apply location filter
    if (selectedLocation) {
      filtered = filtered.filter(profile => 
        profile.location?.toLowerCase().includes(selectedLocation.toLowerCase())
      );
    }

    return filtered;
  }, [profiles, selectedSports, selectedAccountTypes, selectedAgeRange, selectedWeightRange, selectedHeightRange, selectedLocation, connectedUserIds]);

  const updateActiveFilters = () => {
    const filters: FilterType[] = [];
    
    if (selectedSports.length > 0) {
      filters.push({ 
        type: 'sport', 
        label: 'Sport', 
        value: selectedSports.length === 1 ? selectedSports[0] : `${selectedSports.length} sports` 
      });
    }
    
    if (selectedAccountTypes.length > 0) {
      filters.push({ 
        type: 'accountType', 
        label: 'Account Type', 
        value: selectedAccountTypes.length === 1 ? selectedAccountTypes[0] : `${selectedAccountTypes.length} types`
      });
    }
    
    if (selectedAgeRange) {
      filters.push({ 
        type: 'age', 
        label: 'Age', 
        value: `${selectedAgeRange.min}-${selectedAgeRange.max} years` 
      });
    }
    
    if (selectedWeightRange) {
      filters.push({ 
        type: 'weight', 
        label: 'Weight', 
        value: `${selectedWeightRange.min}-${selectedWeightRange.max} kg` 
      });
    }
    
    if (selectedHeightRange) {
      filters.push({ 
        type: 'height', 
        label: 'Height', 
        value: `${selectedHeightRange.min}-${selectedHeightRange.max} cm` 
      });
    }
    
    if (selectedLocation) {
      filters.push({ 
        type: 'location', 
        label: 'Location', 
        value: selectedLocation 
      });
    }
    
    setActiveFilters(filters);
  };

  useEffect(() => {
    updateActiveFilters();
  }, [selectedSports, selectedAccountTypes, selectedAgeRange, selectedWeightRange, selectedHeightRange, selectedLocation]);

  const clearAllFilters = () => {
    setSelectedSports([]);
    setSelectedAccountTypes([]);
    setSelectedAgeRange(null);
    setSelectedWeightRange(null);
    setSelectedHeightRange(null);
    setSelectedLocation('');
  };

  const getFilterButtonText = () => {
    if (activeFilters.length === 0) return 'Filter';
    if (activeFilters.length === 1) return activeFilters[0].value;
    if (activeFilters.length === 2) return `${activeFilters[0].value} & ${activeFilters[1].value}`;
    return `${activeFilters[0].value} & ${activeFilters.length - 1} more`;
  };

  const handleFilterSelect = (filterType: string) => {
    setShowFilterModal(false);
    
    switch (filterType) {
      case 'sport':
        setShowSportSelector(true);
        break;
      case 'accountType':
        setShowAccountTypeSelector(true);
        break;
      case 'age':
        setShowAgeSelector(true);
        break;
      case 'weight':
        setShowWeightSelector(true);
        break;
      case 'height':
        setShowHeightSelector(true);
        break;
      case 'location':
        setShowLocationSelector(true);
        break;
    }
  };

  if (loading && !refreshing) {
    return (
      <BallinLoadingScreen message="Finding your network..." />
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="My Network" showSearch />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load network</Text>
          <Text style={styles.errorSubtext}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => loadProfiles()}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header title="My Network" />
      
      {/* Filter Section */}
      <View style={styles.filterSection}>
        <TouchableOpacity 
          style={[
            styles.filterButton,
            activeFilters.length > 0 && styles.filterButtonActive
          ]}
          onPress={() => setShowFilterModal(true)}
        >
          <Filter size={20} color={activeFilters.length > 0 ? "#FFFFFF" : "#6B7280"} />
          <Text style={[
            styles.filterButtonText,
            activeFilters.length > 0 && styles.filterButtonTextActive
          ]}>
            {getFilterButtonText()}
          </Text>
          {activeFilters.length > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFilters.length}</Text>
            </View>
          )}
        </TouchableOpacity>
        
        {activeFilters.length > 0 && (
          <TouchableOpacity style={styles.clearButton} onPress={clearAllFilters}>
            <X size={16} color="#EF4444" />
            <Text style={styles.clearButtonText}>Clear All</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Results */}
      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#3B82F6']}
            tintColor="#3B82F6"
          />
        }
      >
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsCount}>
            {filteredProfiles.length} {filteredProfiles.length === 1 ? 'person' : 'people'} found
          </Text>
        </View>

        {filteredProfiles.length > 0 ? (
          filteredProfiles.map((profile) => (
            <ConnectionCard
              key={profile.id}
              user={{
                id: profile.id,
                name: profile.name,
                sport: profile.sport,
                position: profile.position || 'Athlete',
                avatar: profile.avatar_url || 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
                mutualConnections: 0,
                location: profile.location || 'Location not specified',
                verified: profile.verified || false,
              }}
            />
          ))
        ) : (
          <View style={styles.noResults}>
            <Users size={48} color="#D1D5DB" />
            <Text style={styles.noResultsTitle}>No people found</Text>
            <Text style={styles.noResultsText}>
              {activeFilters.length > 0 
                ? 'Try adjusting your filters to see more results'
                : 'No network connections available at the moment'
              }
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
            <Text style={styles.modalTitle}>Filter Network</Text>
            <TouchableOpacity 
              style={styles.modalCloseButton}
              onPress={() => setShowFilterModal(false)}
            >
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.filterOptions}>
            {FILTER_OPTIONS.map((option) => {
              const isActive = activeFilters.some(filter => filter.type === option.type);
              const activeFilter = activeFilters.find(filter => filter.type === option.type);
              
              const getFilterIcon = (type: string) => {
                switch (type) {
                  case 'sport':
                    return <Trophy size={24} color={isActive ? "#3B82F6" : "#6B7280"} />;
                  case 'accountType':
                    return <Building size={24} color={isActive ? "#3B82F6" : "#6B7280"} />;
                  case 'age':
                    return <Calendar size={24} color={isActive ? "#3B82F6" : "#6B7280"} />;
                  case 'weight':
                    return <Award size={24} color={isActive ? "#3B82F6" : "#6B7280"} />;
                  case 'height':
                    return <Award size={24} color={isActive ? "#3B82F6" : "#6B7280"} />;
                  case 'location':
                    return <MapPin size={24} color={isActive ? "#3B82F6" : "#6B7280"} />;
                  default:
                    return <Filter size={24} color={isActive ? "#3B82F6" : "#6B7280"} />;
                }
              };
              
              return (
                <TouchableOpacity
                  key={option.type}
                  style={[styles.filterOption, isActive && styles.filterOptionActive]}
                  onPress={() => handleFilterSelect(option.type)}
                  activeOpacity={0.7}
                >
                  <View style={styles.filterOptionLeft}>
                    <View style={[styles.filterOptionIcon, isActive && styles.filterOptionIconActive]}>
                      {getFilterIcon(option.type)}
                    </View>
                    <View style={styles.filterOptionContent}>
                      <Text style={[styles.filterOptionText, isActive && styles.filterOptionTextActive]}>
                        {option.label}
                      </Text>
                      {isActive && activeFilter && (
                        <Text style={styles.filterOptionValue}>{activeFilter.value}</Text>
                      )}
                    </View>
                  </View>
                  {isActive && (
                    <View style={styles.filterActiveIndicator}>
                      <Check size={16} color="#FFFFFF" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
            
            {/* Clear All Filters Option */}
            {activeFilters.length > 0 && (
              <View style={styles.clearAllSection}>
                <TouchableOpacity
                  style={styles.clearAllOption}
                  onPress={clearAllFilters}
                  activeOpacity={0.7}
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

      <AgeRangeSelector
        visible={showAgeSelector}
        onClose={() => setShowAgeSelector(false)}
        onSelect={setSelectedAgeRange}
        selectedRange={selectedAgeRange}
      />

      <WeightRangeSelector
        visible={showWeightSelector}
        onClose={() => setShowWeightSelector(false)}
        onSelect={setSelectedWeightRange}
        selectedRange={selectedWeightRange}
      />

      <HeightRangeSelector
        visible={showHeightSelector}
        onClose={() => setShowHeightSelector(false)}
        onSelect={setSelectedHeightRange}
        selectedRange={selectedHeightRange}
      />


      <LocationSelector
        visible={showLocationSelector}
        onClose={() => setShowLocationSelector(false)}
        onSelect={setSelectedLocation}
        selectedLocation={selectedLocation}
      />

      <AccountTypeSelector
        visible={showAccountTypeSelector}
        onClose={() => setShowAccountTypeSelector(false)}
        onSelect={(accountType) => {
          // Toggle selection for multiple account types
          setSelectedAccountTypes(prev => {
            if (prev.includes(accountType)) {
              return prev.filter(type => type !== accountType);
            } else {
              return [...prev, accountType];
            }
          });
        }}
        selectedAccountTypes={selectedAccountTypes}
      />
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
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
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
    flex: 1,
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
    flex: 1,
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
  content: {
    flex: 1,
  },
  resultsHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  resultsCount: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  noResults: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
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
  filterOptionActive: {
    backgroundColor: '#F0F9FF',
    borderWidth: 2,
    borderColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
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
  filterOptionIconActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  filterOptionContent: {
    flex: 1,
  },
  filterOptionText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 2,
  },
  filterOptionTextActive: {
    color: '#3B82F6',
  },
  filterOptionValue: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#3B82F6',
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
});