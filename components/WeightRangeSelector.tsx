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
import { X, Award, Check, Minus } from 'lucide-react-native';

interface WeightRangeSelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (weightRange: { min: number; max: number } | null) => void;
  selectedRange?: { min: number; max: number } | null;
}

export default function WeightRangeSelector({ 
  visible, 
  onClose, 
  onSelect, 
  selectedRange = null 
}: WeightRangeSelectorProps) {
  const [customMinWeight, setCustomMinWeight] = useState('');
  const [customMaxWeight, setCustomMaxWeight] = useState('');
  
  const handleSelectRange = (range: { min: number; max: number }) => {
    onSelect(range);
    onClose();
  };

  const handleClearSelection = () => {
    onSelect(null);
    onClose();
  };

  const handleCustomRangeSubmit = () => {
    const minWeight = parseInt(customMinWeight);
    const maxWeight = parseInt(customMaxWeight);
    
    // Validation
    if (isNaN(minWeight) || isNaN(maxWeight)) {
      return; // Don't submit if invalid numbers
    }
    
    if (minWeight < 0 || maxWeight < 0) {
      return; // Minimum weight should be 0
    }
    
    if (minWeight > 500 || maxWeight > 500) {
      return; // Maximum weight should be 500kg
    }
    
    if (minWeight > maxWeight) {
      return; // Min weight can't be greater than max weight
    }
    
    onSelect({ min: minWeight, max: maxWeight });
    setCustomMinWeight('');
    setCustomMaxWeight('');
    onClose();
  };

  const isCustomRangeValid = () => {
    const minWeight = parseInt(customMinWeight);
    const maxWeight = parseInt(customMaxWeight);
    
    return !isNaN(minWeight) && !isNaN(maxWeight) && 
           minWeight >= 0 && maxWeight >= 0 && 
           minWeight <= 500 && maxWeight <= 500 && 
           minWeight <= maxWeight;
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
                <Award size={24} color="#3B82F6" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Select Weight Range</Text>
                <Text style={styles.headerSubtitle}>
                  Filter by weight to find relevant connections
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
              <Text style={styles.clearOptionText}>Clear Weight Filter</Text>
            </TouchableOpacity>
          )}

          {/* Weight Range Input */}
          <View style={styles.weightRangeSection}>
            <Text style={styles.sectionTitle}>Enter Weight Range (kg)</Text>
            <Text style={styles.sectionDescription}>
              Enter the minimum and maximum weight range (0-500 kg)
            </Text>
            
            <View style={styles.weightInputRow}>
              <View style={styles.weightInputGroup}>
                <Text style={styles.weightInputLabel}>Min Weight (kg)</Text>
                <TextInput
                  style={styles.weightInput}
                  value={customMinWeight}
                  onChangeText={setCustomMinWeight}
                  placeholder="40"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  maxLength={3}
                />
              </View>
              
              <View style={styles.weightSeparator}>
                <Text style={styles.weightSeparatorText}>to</Text>
              </View>
              
              <View style={styles.weightInputGroup}>
                <Text style={styles.weightInputLabel}>Max Weight (kg)</Text>
                <TextInput
                  style={styles.weightInput}
                  value={customMaxWeight}
                  onChangeText={setCustomMaxWeight}
                  placeholder="120"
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
                Apply Weight Range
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
  weightRangeSection: {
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
  weightInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  weightInputGroup: {
    flex: 1,
  },
  weightInputLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    marginBottom: 8,
    textAlign: 'center',
  },
  weightInput: {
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
  weightSeparator: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  weightSeparatorText: {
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

export default WeightRangeSelector;