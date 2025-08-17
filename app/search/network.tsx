import React, { useState, useMemo } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  StyleSheet, 
  Image 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Search, MapPin, Users, Filter, Building } from 'lucide-react-native';

const mockNetworkData = [
  {
    id: '1',
    name: 'Alex Rivera',
    sport: 'Professional Baseball',
    position: 'Pitcher',
    avatar: 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=400',
    mutualConnections: 12,
    location: 'Los Angeles, CA',
    verified: true,
  },
  {
    id: '2',
    name: 'Sophia Martinez',
    sport: 'Track & Field',
    position: 'Sprinter',
    avatar: 'https://images.pexels.com/photos/1181686/pexels-photo-1181686.jpeg?auto=compress&cs=tinysrgb&w=400',
    mutualConnections: 8,
    location: 'Miami, FL',
    verified: false,
  },
  {
    id: '3',
    name: 'David Kim',
    sport: 'Professional Golf',
    position: 'PGA Tour',
    avatar: 'https://images.pexels.com/photos/1043474/pexels-photo-1043474.jpeg?auto=compress&cs=tinysrgb&w=400',
    mutualConnections: 15,
    location: 'Phoenix, AZ',
    verified: true,
  },
  {
    id: '4',
    name: 'Jessica Brown',
    sport: 'Professional Hockey',
    position: 'Forward',
    avatar: 'https://images.pexels.com/photos/1181424/pexels-photo-1181424.jpeg?auto=compress&cs=tinysrgb&w=400',
    mutualConnections: 6,
    location: 'Toronto, ON',
    verified: false,
  },
  {
    id: '5',
    name: 'Ryan Taylor',
    sport: 'Mixed Martial Arts',
    position: 'Lightweight',
    avatar: 'https://images.pexels.com/photos/1300402/pexels-photo-1300402.jpeg?auto=compress&cs=tinysrgb&w=400',
    mutualConnections: 23,
    location: 'Las Vegas, NV',
    verified: true,
  },
  {
    id: '6',
    name: 'Amanda Wilson',
    sport: 'Professional Cycling',
    position: 'Road Cyclist',
    avatar: 'https://images.pexels.com/photos/1181690/pexels-photo-1181690.jpeg?auto=compress&cs=tinysrgb&w=400',
    mutualConnections: 11,
    location: 'Boulder, CO',
    verified: false,
  },
];

const sportFilters = [
  'All Sports',
  'Baseball',
  'Basketball',
  'Soccer',
  'Tennis',
  'Swimming',
  'Track & Field',
  'Golf',
  'Hockey',
  'MMA',
  'Cycling',
];

export default function NetworkSearchScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSport, setSelectedSport] = useState('All Sports');
  const [showFilters, setShowFilters] = useState(false);

  const filteredResults = useMemo(() => {
    let results = mockNetworkData;

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      results = results.filter(person => 
        person.name.toLowerCase().includes(query) ||
        person.sport.toLowerCase().includes(query) ||
        person.position.toLowerCase().includes(query) ||
        person.location.toLowerCase().includes(query)
      );
    }

    // Filter by sport
    if (selectedSport !== 'All Sports') {
      results = results.filter(person => 
        person.sport.toLowerCase().includes(selectedSport.toLowerCase())
      );
    }

    return results;
  }, [searchQuery, selectedSport]);

  const handleBack = () => {
    router.back();
  };

  const handleConnect = (personId: string) => {
    console.log('Connect with person:', personId);
  };

  const renderPersonCard = (person: any) => (
    <View key={person.id} style={styles.personCard}>
      <Image source={{ uri: person.avatar }} style={styles.avatar} />
      
      <View style={styles.personInfo}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{person.name}</Text>
          {person.verified && (
            <View style={styles.verifiedBadge}>
              <Text style={styles.verifiedText}>✓</Text>
            </View>
          )}
        </View>
        <Text style={styles.sport}>{person.sport} • {person.position}</Text>
        
        <View style={styles.locationRow}>
          <MapPin size={14} color="#6B7280" />
          <Text style={styles.location}>{person.location}</Text>
        </View>
        
        <View style={styles.mutualRow}>
          <Users size={14} color="#6B7280" />
          <Text style={styles.mutual}>{person.mutualConnections} mutual connections</Text>
        </View>
      </View>
      
      <TouchableOpacity 
        style={styles.connectButton}
        onPress={() => handleConnect(person.id)}
      >
        <Text style={styles.connectButtonText}>Connect</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <ArrowLeft size={24} color="#374151" />
        </TouchableOpacity>
        <View style={styles.searchContainer}>
          <Search size={20} color="#6B7280" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search people..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
            returnKeyType="search"
          />
        </View>
        <TouchableOpacity 
          style={styles.filterButton}
          onPress={() => setShowFilters(!showFilters)}
        >
          <Filter size={20} color="#6B7280" />
        </TouchableOpacity>
      </View>

      {/* Sport Filters */}
      {showFilters && (
        <View style={styles.filtersContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersScroll}>
            {sportFilters.map((sport) => (
              <TouchableOpacity
                key={sport}
                style={[
                  styles.sportFilter,
                  selectedSport === sport && styles.activeSportFilter
                ]}
                onPress={() => setSelectedSport(sport)}
              >
                <Text style={[
                  styles.sportFilterText,
                  selectedSport === sport && styles.activeSportFilterText
                ]}>
                  {sport}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Results */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsCount}>
            {filteredResults.length} {filteredResults.length === 1 ? 'person' : 'people'} found
          </Text>
        </View>

        {filteredResults.length > 0 ? (
          filteredResults.map(renderPersonCard)
        ) : (
          <View style={styles.noResults}>
            <Users size={48} color="#D1D5DB" />
            <Text style={styles.noResultsTitle}>No people found</Text>
            <Text style={styles.noResultsText}>
              Try adjusting your search terms or filters
            </Text>
          </View>
        )}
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
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#111827',
  },
  filterButton: {
    padding: 8,
    marginLeft: 8,
  },
  filtersContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  filtersScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sportFilter: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  activeSportFilter: {
    backgroundColor: '#1E40AF',
  },
  sportFilterText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  activeSportFilterText: {
    color: '#FFFFFF',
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
  personCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginRight: 12,
  },
  personInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginRight: 6,
  },
  verifiedBadge: {
    backgroundColor: '#1E40AF',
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
  sport: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#1E40AF',
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 4,
  },
  location: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  mutualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mutual: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  connectButton: {
    backgroundColor: '#1E40AF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  connectButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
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
});