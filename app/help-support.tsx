import React from 'react';
import { 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  StyleSheet, 
  Linking, 
  Alert 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { 
  ArrowLeft, 
  Mail, 
  MessageCircle, 
  CircleHelp as HelpCircle, 
  FileText, 
  Shield, 
  Users, 
  ExternalLink 
} from 'lucide-react-native';

export default function HelpSupportScreen() {
  const supportEmail = 'support@ballin-official.com';

  const handleEmailSupport = async () => {
    try {
      const subject = 'Ballin App Support Request';
      const body = 'Hi Ballin Support Team,\n\nI need help with:\n\n[Please describe your issue here]\n\nThanks!';
      const mailtoUrl = `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      
      const canOpen = await Linking.canOpenURL(mailtoUrl);
      if (canOpen) {
        await Linking.openURL(mailtoUrl);
      } else {
        // Fallback: copy email to clipboard or show email address
        Alert.alert(
          'Email Support',
          `Please email us at: ${supportEmail}`,
          [
            { text: 'OK', style: 'default' }
          ]
        );
      }
    } catch (error) {
      console.error('Error opening email:', error);
      Alert.alert(
        'Email Support',
        `Please email us at: ${supportEmail}`,
        [
          { text: 'OK', style: 'default' }
        ]
      );
    }
  };

  const handleBack = () => {
    router.back();
  };

  const supportOptions = [
    {
      id: 'email',
      title: 'Email Support',
      description: 'Get help via email - we typically respond within 24 hours',
      icon: <Mail size={24} color="#3B82F6" />,
      action: handleEmailSupport,
    },
    {
      id: 'faq',
      title: 'Frequently Asked Questions',
      description: 'Find answers to common questions about using Ballin',
      icon: <HelpCircle size={24} color="#10B981" />,
      action: () => {
        Alert.alert('Coming Soon', 'FAQ section will be available in a future update.');
      },
    },
    {
      id: 'community',
      title: 'Community Guidelines',
      description: 'Learn about our community standards and policies',
      icon: <Users size={24} color="#8B5CF6" />,
      action: () => {
        Alert.alert('Coming Soon', 'Community guidelines will be available in a future update.');
      },
    },
    {
      id: 'privacy',
      title: 'Privacy Policy',
      description: 'Review our privacy policy and data handling practices',
      icon: <Shield size={24} color="#F59E0B" />,
      action: () => {
        Alert.alert('Coming Soon', 'Privacy policy will be available in a future update.');
      },
    },
    {
      id: 'terms',
      title: 'Terms of Service',
      description: 'Read our terms of service and user agreement',
      icon: <FileText size={24} color="#EF4444" />,
      action: () => {
        Alert.alert('Coming Soon', 'Terms of service will be available in a future update.');
      },
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <ArrowLeft size={24} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Welcome Section */}
        <View style={styles.welcomeSection}>
          <View style={styles.welcomeIcon}>
            <MessageCircle size={48} color="#3B82F6" />
          </View>
          <Text style={styles.welcomeTitle}>How can we help you?</Text>
          <Text style={styles.welcomeSubtitle}>
            We're here to help you get the most out of Ballin. Choose an option below or contact our support team directly.
          </Text>
        </View>

        {/* Quick Contact */}
        <View style={styles.quickContactSection}>
          <Text style={styles.sectionTitle}>Quick Contact</Text>
          <TouchableOpacity style={styles.emailCard} onPress={handleEmailSupport}>
            <View style={styles.emailCardLeft}>
              <View style={styles.emailIconContainer}>
                <Mail size={24} color="#FFFFFF" />
              </View>
              <View style={styles.emailInfo}>
                <Text style={styles.emailTitle}>Email Our Support Team</Text>
                <Text style={styles.emailAddress}>{supportEmail}</Text>
                <Text style={styles.emailResponse}>We typically respond within 24 hours</Text>
              </View>
            </View>
            <ExternalLink size={20} color="#3B82F6" />
          </TouchableOpacity>
        </View>

        {/* Support Options */}
        <View style={styles.supportSection}>
          <Text style={styles.sectionTitle}>Support Resources</Text>
          
          {supportOptions.slice(1).map((option) => (
            <TouchableOpacity
              key={option.id}
              style={styles.supportOption}
              onPress={option.action}
            >
              <View style={styles.supportOptionLeft}>
                <View style={styles.supportOptionIcon}>
                  {option.icon}
                </View>
                <View style={styles.supportOptionContent}>
                  <Text style={styles.supportOptionTitle}>{option.title}</Text>
                  <Text style={styles.supportOptionDescription}>{option.description}</Text>
                </View>
              </View>
              <ExternalLink size={16} color="#9CA3AF" />
            </TouchableOpacity>
          ))}
        </View>

        {/* App Info */}
        <View style={styles.appInfoSection}>
          <Text style={styles.sectionTitle}>App Information</Text>
          
          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Version</Text>
              <Text style={styles.infoValue}>1.0.0</Text>
            </View>
            
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Platform</Text>
              <Text style={styles.infoValue}>Expo</Text>
            </View>
          </View>
        </View>

        {/* Contact Info */}
        <View style={styles.contactInfoSection}>
          <Text style={styles.contactTitle}>Need immediate assistance?</Text>
          <Text style={styles.contactDescription}>
            For urgent issues or account problems, please email us directly at{' '}
            <Text style={styles.contactEmail} onPress={handleEmailSupport}>
              {supportEmail}
            </Text>
          </Text>
        </View>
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
  content: {
    flex: 1,
  },
  welcomeSection: {
    backgroundColor: '#FFFFFF',
    padding: 32,
    alignItems: 'center',
    marginBottom: 8,
  },
  welcomeIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  welcomeTitle: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#111827',
    marginBottom: 12,
    textAlign: 'center',
  },
  welcomeSubtitle: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  quickContactSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 16,
  },
  emailCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  emailCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  emailIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  emailInfo: {
    flex: 1,
  },
  emailTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 4,
  },
  emailAddress: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
    marginBottom: 4,
  },
  emailResponse: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  supportSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  supportOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  supportOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  supportOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  supportOptionContent: {
    flex: 1,
  },
  supportOptionTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 4,
  },
  supportOptionDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    lineHeight: 20,
  },
  appInfoSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  infoGrid: {
    flexDirection: 'row',
    gap: 16,
  },
  infoItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#1E293B',
  },
  contactInfoSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 20,
  },
  contactTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 12,
  },
  contactDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    lineHeight: 20,
  },
  contactEmail: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
    textDecorationLine: 'underline',
  },
});