import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { X, Search, Trophy, Plus, Minus } from 'lucide-react-native';

interface SportSelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (sports: string[]) => void;
  selectedSports?: string[];
}

const SPORTS_LIST = [
  'Archery',
  'Athletics',
  'Badminton',
  'Baseball',
  'Basketball',
  'Beach Volleyball',
  'Biathlon',
  'Bobsleigh',
  'Boxing',
  'Canoe Slalom',
  'Canoe Sprint',
  'Cricket',
  'Cycling BMX',
  'Cycling Mountain Bike',
  'Cycling Road',
  'Cycling Track',
  'Diving',
  'Equestrian',
  'Fencing',
  'Field Hockey',
  'Football (American)',
  'Football (Soccer)',
  'Golf',
  'Gymnastics Artistic',
  'Gymnastics Rhythmic',
  'Handball',
  'Ice Hockey',
  'Judo',
  'Karate',
  'Lacrosse',
  'Marathon Swimming',
  'Modern Pentathlon',
  'Netball',
  'Rowing',
  'Rugby',
  'Sailing',
  'Shooting',
  'Skateboarding',
  'Skiing Alpine',
  'Skiing Cross-Country',
  'Skiing Freestyle',
  'Snowboarding',
  'Softball',
  'Sport Climbing',
  'Surfing',
  'Swimming',
  'Table Tennis',
  'Taekwondo',
  'Tennis',
  'Trampoline',
  'Triathlon',
  'Volleyball',
  'Water Polo',
  'Weightlifting',
  'Wrestling',
];

export default function SportSelector({ visible, onClose, onSelect, selectedSports = [] }: SportSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [localSelectedSports, setLocalSelectedSports] = useState<string[]>(selectedSports);

  const filteredSports = useMemo(() => {
    if (!searchQuery) return SPORTS_LIST;
    return SPORTS_LIST.filter(sport =>
      sport.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  const groupedSports = useMemo(() => {
    const groups: { [key: string]: string[] } = {};
    filteredSports.forEach(sport => {
      const firstLetter = sport[0].toUpperCase();
      if (!groups[firstLetter]) {
        groups[firstLetter] = [];
      }
      groups[firstLetter].push(sport);
    });
    return groups;
  }, [filteredSports]);

  const handleToggleSport = (sport: string) => {
    setLocalSelectedSports(prev => {
      if (prev.includes(sport)) {
        return prev.filter(s => s !== sport);
      } else {
        return [...prev, sport];
      }
    });
  };

  const handleDone = () => {
    onSelect(localSelectedSports);
    setSearchQuery('');
    onClose();
  };

  const handleClose = () => {
    setLocalSelectedSports(selectedSports);
    setSearchQuery('');
    onClose();
  };

  const handleClearAll = () => {
    setLocalSelectedSports([]);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.headerLeft}>
              <View style={styles.iconContainer}>
                <Trophy size={24} color="#3B82F6" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Select Sports</Text>
                <Text style={styles.headerSubtitle}>
                  {localSelectedSports.length} sport{localSelectedSports.length !== 1 ? 's' : ''} selected
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Selected Sports Summary */}
        {localSelectedSports.length > 0 && (
          <View style={styles.selectedSummary}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selectedScroll}>
              {localSelectedSports.map(sport => (
                <View key={sport} style={styles.selectedSportChip}>
                  <Text style={styles.selectedSportChipText}>{sport}</Text>
                  <TouchableOpacity
                    style={styles.removeChipButton}
                    onPress={() => handleToggleSport(sport)}
                  >
                    <X size={14} color="#3B82F6" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.clearAllButton} onPress={handleClearAll}>
              <Text style={styles.clearAllText}>Clear All</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Search */}
        <View style={styles.searchContainer}>
          <View style={styles.searchWrapper}>
            <Search size={20} color="#6B7280" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search sports..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
        </View>

        {/* Sports List */}
        <ScrollView style={styles.sportsContainer} showsVerticalScrollIndicator={false}>
          {Object.keys(groupedSports)
            .sort()
            .map(letter => (
              <View key={letter} style={styles.letterGroup}>
                <View style={styles.letterHeader}>
                  <Text style={styles.letterText}>{letter}</Text>
                </View>
                {groupedSports[letter].map(sport => {
                  const isSelected = localSelectedSports.includes(sport);
                  return (
                    <TouchableOpacity
                      key={sport}
                      style={[
                        styles.sportItem,
                        isSelected && styles.selectedSportItem,
                      ]}
                      onPress={() => handleToggleSport(sport)}
                    >
                      <Text
                        style={[
                          styles.sportText,
                          isSelected && styles.selectedSportText,
                        ]}
                      >
                        {sport}
                      </Text>
                      <View style={[
                        styles.selectionButton,
                        isSelected && styles.selectedButton,
                      ]}>
                        {isSelected ? (
                          <Minus size={16} color="#FFFFFF" />
                        ) : (
                          <Plus size={16} color="#6B7280" />
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          
          {filteredSports.length === 0 && (
            <View style={styles.noResults}>
              <Text style={styles.noResultsText}>No sports found</Text>
              <Text style={styles.noResultsSubtext}>
                Try adjusting your search terms
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.doneButton} onPress={handleDone}>
            <Text style={styles.doneButtonText}>
              Done ({localSelectedSports.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const { height } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingTop: 60,
    paddingBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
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
  selectedSummary: {
    backgroundColor: '#F8FAFC',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedScroll: {
    flex: 1,
    marginRight: 12,
  },
  selectedSportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  selectedSportChipText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6', // Light blue
    marginRight: 6,
  },
  removeChipButton: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  clearAllText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#EF4444',
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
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
  sportsContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  letterGroup: {
    marginBottom: 8,
  },
  letterHeader: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  letterText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    textTransform: 'uppercase',
  },
  sportItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  selectedSportItem: {
    backgroundColor: '#EFF6FF',
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6', // Light blue
  },
  sportText: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    flex: 1,
  },
  selectedSportText: {
    color: '#3B82F6', // Light blue
    fontFamily: 'Inter-SemiBold',
  },
  selectionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedButton: {
    backgroundColor: '#3B82F6', // Light blue
    borderColor: '#3B82F6',
  },
  noResults: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  noResultsText: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 8,
  },
  noResultsSubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  doneButton: {
    backgroundColor: '#3B82F6', // Light blue
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  doneButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
});