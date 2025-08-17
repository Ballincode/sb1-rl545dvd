import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  Dimensions,
  TextInput,
} from 'react-native';
import { X, Calendar, Check, Minus } from 'lucide-react-native';

interface AgeRangeSelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (ageRange: { min: number; max: number } | null) => void;
  selectedRange?: { min: number; max: number } | null;
}

export default function AgeRangeSelector({ 
  visible, 
  onClose, 
  onSelect, 
  selectedRange = null 
}: AgeRangeSelectorProps) {
  const [customMinAge, setCustomMinAge] = useState('');
  const [customMaxAge, setCustomMaxAge] = useState('');
  
  const handleSelectRange = (range: { min: number; max: number }) => {
    onSelect(range);
    onClose();
  };

  const handleClearSelection = () => {
    onSelect(null);
    onClose();
  };

  const handleCustomRangeSubmit = () => {
    const minAge = parseInt(customMinAge);
    const maxAge = parseInt(customMaxAge);
    
    // Validation
    if (isNaN(minAge) || isNaN(maxAge)) {
      return; // Don't submit if invalid numbers
    }
    
    if (minAge < 0 || maxAge < 0) {
      return; // Minimum age should be 0
    }
    
    if (minAge > 100 || maxAge > 100) {
      return; // Maximum age should be 100
    }
    
    if (minAge > maxAge) {
      return; // Min age can't be greater than max age
    }
    
    onSelect({ min: minAge, max: maxAge });
    setCustomMinAge('');
    setCustomMaxAge('');
    onClose();
  };


  const isCustomRangeValid = () => {
    const minAge = parseInt(customMinAge);
    const maxAge = parseInt(customMaxAge);
    
    return !isNaN(minAge) && !isNaN(maxAge) && 
           minAge >= 0 && maxAge >= 0 && 
           minAge <= 100 && maxAge <= 100 && 
           minAge <= maxAge;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="formSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.headerLeft}>
              <View style={styles.iconContainer}>
                <Calendar size={24} color="#3B82F6" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Select Age Range</Text>
                <Text style={styles.headerSubtitle}>
                  Filter by age to find relevant connections
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView 
          style={styles.rangesContainer} 
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="automatic"
        >
          {/* Clear Selection Option */}
          {selectedRange && (
            <TouchableOpacity
              style={styles.clearOption}
              onPress={handleClearSelection}
              activeOpacity={0.6}
            >
              <Text style={styles.clearOptionText}>Clear Age Filter</Text>
            </TouchableOpacity>
          )}

          {/* Age Range Input */}
          <View style={styles.ageRangeSection}>
            <Text style={styles.sectionTitle}>Enter Age Range</Text>
            <Text style={styles.sectionDescription}>
              Enter the minimum and maximum age range (13-100 years)
            </Text>
            
            <View style={styles.ageInputRow}>
              <View style={styles.ageInputGroup}>
                <Text style={styles.ageInputLabel}>Min Age</Text>
                <TextInput
                  style={styles.ageInput}
                  value={customMinAge}
                  onChangeText={setCustomMinAge}
                  placeholder="18"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  maxLength={3}
                />
              </View>
              
              <View style={styles.ageSeparator}>
                <Text style={styles.ageSeparatorText}>to</Text>
              </View>
              
              <View style={styles.ageInputGroup}>
                <Text style={styles.ageInputLabel}>Max Age</Text>
                <TextInput
                  style={styles.ageInput}
                  value={customMaxAge}
                  onChangeText={setCustomMaxAge}
                  placeholder="65"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  maxLength={3}
                />
              </View>
            </View>
            
            <TouchableOpacity
              style={[
                styles.submitButton,
                isCustomRangeValid() && styles.submitButtonActive
              ]}
              onPress={handleCustomRangeSubmit}
              disabled={!isCustomRangeValid()}
              activeOpacity={0.6}
            >
              <Check size={16} color={isCustomRangeValid() ? "#FFFFFF" : "#9CA3AF"} />
              <Text style={[
                styles.submitButtonText,
                isCustomRangeValid() && styles.submitButtonTextActive
              ]}>
                Apply Age Range
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.doneButton} onPress={onClose}>
            <Text style={styles.doneButtonText}>
              Done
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
  rangesContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  clearOption: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    alignItems: 'center',
  },
  clearOptionText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#EF4444',
  },
  ageRangeSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    marginBottom: 16,
    lineHeight: 20,
  },
  ageInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  ageInputGroup: {
    flex: 1,
  },
  ageInputLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    marginBottom: 8,
    textAlign: 'center',
  },
  ageInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#111827',
    textAlign: 'center',
    backgroundColor: '#F9FAFB',
  },
  ageSeparator: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  ageSeparatorText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  submitButtonActive: {
    backgroundColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  submitButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#9CA3AF',
  },
  submitButtonTextActive: {
    color: '#FFFFFF',
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  doneButton: {
    backgroundColor: '#3B82F6',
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

export default AgeRangeSelector