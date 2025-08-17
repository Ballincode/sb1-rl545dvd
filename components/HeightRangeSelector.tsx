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

interface HeightRangeSelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (heightRange: { min: number; max: number } | null) => void;
  selectedRange?: { min: number; max: number } | null;
}

export default function HeightRangeSelector({ 
  visible, 
  onClose, 
  onSelect, 
  selectedRange = null 
}: HeightRangeSelectorProps) {
  const [customMinHeight, setCustomMinHeight] = useState('');
  const [customMaxHeight, setCustomMaxHeight] = useState('');
  
  const handleSelectRange = (range: { min: number; max: number }) => {
    onSelect(range);
    onClose();
  };

  const handleClearSelection = () => {
    onSelect(null);
    onClose();
  };

  const handleCustomRangeSubmit = () => {
    const minHeight = parseInt(customMinHeight);
    const maxHeight = parseInt(customMaxHeight);
    
    // Validation
    if (isNaN(minHeight) || isNaN(maxHeight)) {
      return; // Don't submit if invalid numbers
    }
    
    if (minHeight < 0 || maxHeight < 0) {
      return; // Minimum height should be 0
    }
    
    if (minHeight > 300 || maxHeight > 300) {
      return; // Maximum height should be 300cm
    }
    
    if (minHeight > maxHeight) {
      return; // Min height can't be greater than max height
    }
    
    onSelect({ min: minHeight, max: maxHeight });
    setCustomMinHeight('');
    setCustomMaxHeight('');
    onClose();
  };

  const isCustomRangeValid = () => {
    const minHeight = parseInt(customMinHeight);
    const maxHeight = parseInt(customMaxHeight);
    
    return !isNaN(minHeight) && !isNaN(maxHeight) && 
           minHeight >= 0 && maxHeight >= 0 && 
           minHeight <= 300 && maxHeight <= 300 && 
           minHeight <= maxHeight;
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
                <Text style={styles.headerTitle}>Select Height Range</Text>
                <Text style={styles.headerSubtitle}>
                  Filter by height to find relevant connections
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
              <Text style={styles.clearOptionText}>Clear Height Filter</Text>
            </TouchableOpacity>
          )}

          {/* Height Range Input */}
          <View style={styles.heightRangeSection}>
            <Text style={styles.sectionTitle}>Enter Height Range (cm)</Text>
            <Text style={styles.sectionDescription}>
              Enter the minimum and maximum height range (0-300 cm)
            </Text>
            
            <View style={styles.heightInputRow}>
              <View style={styles.heightInputGroup}>
                <Text style={styles.heightInputLabel}>Min Height (cm)</Text>
                <TextInput
                  style={styles.heightInput}
                  value={customMinHeight}
                  onChangeText={setCustomMinHeight}
                  placeholder="150"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  maxLength={3}
                />
              </View>
              
              <View style={styles.heightSeparator}>
                <Text style={styles.heightSeparatorText}>to</Text>
              </View>
              
              <View style={styles.heightInputGroup}>
                <Text style={styles.heightInputLabel}>Max Height (cm)</Text>
                <TextInput
                  style={styles.heightInput}
                  value={customMaxHeight}
                  onChangeText={setCustomMaxHeight}
                  placeholder="200"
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
                Apply Height Range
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
  heightRangeSection: {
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
  heightInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  heightInputGroup: {
    flex: 1,
  },
  heightInputLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
    marginBottom: 8,
    textAlign: 'center',
  },
  heightInput: {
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
  heightSeparator: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  heightSeparatorText: {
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

export default HeightRangeSelector;