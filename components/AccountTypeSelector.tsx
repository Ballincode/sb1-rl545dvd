import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  Dimensions,
} from 'react-native';
import { X, Building, Check } from 'lucide-react-native';

interface AccountTypeSelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (accountType: string) => void;
  selectedAccountType?: string;
}

const ACCOUNT_TYPES = [
  'Athlete',
  'Coach',
  'Club',
  'University/College',
  'School',
  'Agency',
  'Corporate',
  'Academy',
  'Retail',
  'N/A',
];

export default function AccountTypeSelector({ 
  visible, 
  onClose, 
  onSelect, 
  selectedAccountType = '' 
}: AccountTypeSelectorProps) {
  
  const handleSelectAccountType = (accountType: string) => {
    onSelect(accountType);
    onClose(); // Close after selection for single selection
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
                <Building size={24} color="#3B82F6" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Select Account Type</Text>
                <Text style={styles.headerSubtitle}>
                  Choose the type that best describes you
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView 
          style={styles.accountTypesContainer} 
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="automatic"
        >
          {ACCOUNT_TYPES.map((accountType) => {
            const isSelected = selectedAccountType === accountType;
            return (
            <TouchableOpacity
              key={accountType}
              style={[
                styles.accountTypeItem,
                isSelected && styles.selectedAccountTypeItem,
              ]}
              onPress={() => handleSelectAccountType(accountType)}
              activeOpacity={0.6}
            >
              <Text
                style={[
                  styles.accountTypeText,
                  isSelected && styles.selectedAccountTypeText,
                ]}
              >
                {accountType}
              </Text>
              {isSelected && (
                <View style={styles.checkIconContainer}>
                  <Check size={20} color="#FFFFFF" />
                </View>
              )}
            </TouchableOpacity>
            );
          })}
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
  accountTypesContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  accountTypeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  selectedAccountTypeItem: {
    backgroundColor: '#EFF6FF',
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  accountTypeText: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    flex: 1,
  },
  selectedAccountTypeText: {
    color: '#3B82F6',
    fontFamily: 'Inter-SemiBold',
  },
  checkIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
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