import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Eye, EyeOff, Mail, Lock, User, MapPin, Trophy, Building, ChevronDown, AtSign, X } from 'lucide-react-native';
import SportSelector from '@/components/SportSelector';
import AccountTypeSelector from '@/components/AccountTypeSelector';
import LocationSelector from '@/components/LocationSelector';
import { supabase, createProfile } from '@/lib/supabase';

export default function SignUpScreen() {
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    sports: [] as string[],
    accountType: '',
    location: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showSportSelector, setShowSportSelector] = useState(false);
  const [showAccountTypeSelector, setShowAccountTypeSelector] = useState(false);
  const [showLocationSelector, setShowLocationSelector] = useState(false);
  const [agreedToPolicy, setAgreedToPolicy] = useState(false);
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [agreedToAgePolicy, setAgreedToAgePolicy] = useState(false);
  const [showAgePolicyModal, setShowAgePolicyModal] = useState(false);

  // Validation state
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});

  const handleInputChange = (field: string, value: string | string[]) => {
    // Clear validation error for this field when user starts typing
    if (validationErrors[field]) {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }

    // Real-time username validation
    if (field === 'username' && typeof value === 'string') {
      // Clean the username input
      const cleanedUsername = value.toLowerCase().replace(/[^a-z0-9_]/g, '');
      setFormData(prev => ({ ...prev, [field]: cleanedUsername }));
      
      // Real-time username validation feedback
      if (cleanedUsername.length > 0 && cleanedUsername.length < 3) {
        setValidationErrors(prev => ({ ...prev, username: 'Username must be at least 3 characters' }));
      } else if (cleanedUsername.length > 30) {
        setValidationErrors(prev => ({ ...prev, username: 'Username must be 30 characters or less' }));
      }
      return;
    }
    
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Comprehensive form validation
  const validateForm = () => {
    const errors: {[key: string]: string} = {};
    
    // Name validation
    if (!formData.name?.trim()) {
      errors.name = 'Name is required';
    } else if (formData.name.length > 50) {
      errors.name = 'Name must be 50 characters or less';
    }
    
    // Username validation
    if (!formData.username?.trim()) {
      errors.username = 'Username is required';
    } else if (formData.username.length < 3) {
      errors.username = 'Username must be at least 3 characters';
    } else if (formData.username.length > 30) {
      errors.username = 'Username must be 30 characters or less';
    } else if (!/^[a-zA-Z0-9_]+$/.test(formData.username)) {
      errors.username = 'Username can only contain letters, numbers, and underscores';
    }
    
    // Email validation
    if (!formData.email?.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Please enter a valid email address';
    }
    
    // Password validation
    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }
    
    // Confirm password validation
    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    
    // Sports validation - make sports optional
    // if (!formData.sports || formData.sports.length === 0) {
    //   errors.sports = 'At least one sport is required';
    // }
    
    // Account type validation
    if (!formData.accountType) {
      errors.accountType = 'Account type is required';
    }
    
    // Location validation
    if (!formData.location) {
      errors.location = 'Location is required';
    }
    
    // Policy agreement validation
    if (!agreedToPolicy) {
      errors.policy = 'You must agree to the User Content Responsibility Policy';
    }
    
    // Age policy agreement validation
    if (!agreedToAgePolicy) {
      errors.agePolicy = 'You must agree to the Age & Guardian Account Policy';
    }
    
    return errors;
  };
  const handleSportsSelect = (sports: string[]) => {
    handleInputChange('sports', sports);
  };

  const getSportsDisplayText = () => {
    if (formData.sports.length === 0) return 'Select your sports';
    if (formData.sports.length === 1) return formData.sports[0];
    if (formData.sports.length === 2) return `${formData.sports[0]} & ${formData.sports[1]}`;
    return `${formData.sports[0]} & ${formData.sports.length - 1} more`;
  };
  
  const handleAccountTypeSelect = (accountType: string) => {
    handleInputChange('accountType', accountType);
  };
  
  const handleLocationSelect = (location: string) => {
    handleInputChange('location', location);
  };

  const handleSignUp = async () => {
    // Validate form before submission
    const errors = validateForm();
    
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      
      // Show first error in alert
      const firstError = Object.values(errors)[0];
      Alert.alert('Please fix the following errors:', firstError);
      return;
    }
    
    const { name, username, email, password, confirmPassword, sports, accountType, location } = formData;

    setIsLoading(true);
    
    try {
      // 1. Create user account with Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password: password,
        options: {
          data: {
            name: name.trim(),
          }
        }
      });

      if (authError) {
        throw authError;
      }

      if (!authData.user) {
        throw new Error('Failed to create user account');
      }

      // 2. Create user profile in the database
      const profileData = {
        name: name.trim(),
        username: formData.username.trim(),
        sports: sports.filter(sport => sport && sport.trim()), // Store all selected sports as array
        position: accountType.trim(), // Store account type in the position field
        location: location.trim(),
        bio: '',
        website: '',
        coach: '',
        avatar_url: 'https://via.placeholder.com/400x400/3B82F6/FFFFFF?text=B',
        cover_image_url: 'https://via.placeholder.com/1200x400/1E40AF/FFFFFF?text=BALLIN',
        verified: false,
      };

      console.log('Creating profile with data:', profileData);
      await createProfile(profileData);

      // Clear any validation errors on successful signup
      setValidationErrors({});

      Alert.alert(
        'Welcome to Ballin!',
        'Your account has been created successfully. You can now complete your profile and start connecting with other athletes.',
        [
          {
            text: 'Continue',
            onPress: () => {
              // Navigate to the main app (tabs) which will show the profile
              router.replace('/(tabs)/profile');
            },
          },
        ]
      );

    } catch (error: any) {
      console.error('Sign up error:', error);
      
      let errorMessage = 'Failed to create account. Please try again.';
      
      if (error.message?.includes('already registered')) {
        errorMessage = 'An account with this email already exists. Please sign in instead.';
      } else if (error.message?.includes('User already registered')) {
        errorMessage = 'An account with this email already exists. Please sign in instead.';
      } else if (error.message?.includes('Invalid email')) {
        errorMessage = 'Please enter a valid email address.';
        setValidationErrors({ email: 'Please enter a valid email address' });
      } else if (error.message?.includes('Password')) {
        errorMessage = 'Password must be at least 6 characters long.';
        setValidationErrors({ password: 'Password must be at least 6 characters long' });
      } else if (error.message?.includes('Username')) {
        errorMessage = error.message;
        setValidationErrors({ username: error.message });
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert('Sign Up Failed', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    router.back();
  };

  const handleSignIn = () => {
    router.push('/auth/signin');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <ArrowLeft size={24} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sign Up</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>Join Ballin</Text>
          <Text style={styles.welcomeSubtitle}>
            Create your professional sports profile
          </Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Full Name / Organization Name</Text>
            <View style={styles.inputWrapper}>
              <User size={20} color="#6B7280" style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Enter your name or organization"
                placeholderTextColor="#9CA3AF"
                value={formData.name}
                onChangeText={(value) => handleInputChange('name', value)}
                autoCapitalize="words"
                editable={!isLoading}
              />
            </View>
            {validationErrors.name && (
              <Text style={styles.errorText}>{validationErrors.name}</Text>
            )}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Username</Text>
            <View style={styles.inputWrapper}>
              <AtSign size={20} color="#6B7280" style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Choose a unique username"
                placeholderTextColor="#9CA3AF"
                value={formData.username}
                onChangeText={(value) => handleInputChange('username', value)}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
            </View>
            <Text style={styles.inputHelper}>
              Only letters, numbers, and underscores. 3-30 characters.
            </Text>
            {validationErrors.username && (
              <Text style={styles.errorText}>{validationErrors.username}</Text>
            )}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Email Address</Text>
            <View style={styles.inputWrapper}>
              <Mail size={20} color="#6B7280" style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Enter your email"
                placeholderTextColor="#9CA3AF"
                value={formData.email}
                onChangeText={(value) => handleInputChange('email', value)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
            </View>
            {validationErrors.email && (
              <Text style={styles.errorText}>{validationErrors.email}</Text>
            )}

          </View>

          {/* Sports Section - Only for Athletes, Academies, and Clubs */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>
              Sports (Optional) {formData.sports.length > 0 && (
                <Text style={styles.sportCount}>({formData.sports.length} selected)</Text>
              )}
            </Text>
            <TouchableOpacity
              style={styles.inputWrapper}
              onPress={() => setShowSportSelector(true)}
              disabled={isLoading}
            >
              <Trophy size={20} color="#6B7280" style={styles.inputIcon} />
              <Text style={[
                styles.textInput,
                formData.sports.length === 0 && styles.placeholderText,
                { paddingVertical: 16 }
              ]}>
                {getSportsDisplayText()}
              </Text>
              <ChevronDown size={20} color="#6B7280" />
            </TouchableOpacity>
            {formData.sports.length > 0 && (
              <View style={styles.selectedSportsPreview}>
                {formData.sports.slice(0, 3).map((sport, index) => (
                  <View key={sport} style={styles.sportChip}>
                    <Text style={styles.sportChipText}>{sport}</Text>
                  </View>
                ))}
                {formData.sports.length > 3 && (
                  <View style={styles.sportChip}>
                    <Text style={styles.sportChipText}>+{formData.sports.length - 3} more</Text>
                  </View>
                )}
              </View>
            )}
            <Text style={styles.inputHelper}>
              Select the sports you participate in or are associated with
            </Text>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Account Type</Text>
            <TouchableOpacity
              style={styles.inputWrapper}
              onPress={() => setShowAccountTypeSelector(true)}
              disabled={isLoading}
            >
              <Building size={20} color="#6B7280" style={styles.inputIcon} />
              <Text style={[
                styles.textInput,
                !formData.accountType && styles.placeholderText,
                { paddingVertical: 16 }
              ]}>
                {formData.accountType || 'Select your account type'}
              </Text>
              <ChevronDown size={20} color="#6B7280" />
            </TouchableOpacity>
            {formData.accountType && (
              <View style={styles.selectedSportsPreview}>
                <View style={styles.sportChip}>
                  <Text style={styles.sportChipText}>{formData.accountType}</Text>
                </View>
              </View>
            )}
            {validationErrors.accountType && (
              <Text style={styles.errorText}>{validationErrors.accountType}</Text>
            )}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Location *</Text>
            <TouchableOpacity
              style={styles.inputWrapper}
              onPress={() => setShowLocationSelector(true)}
              disabled={isLoading}
            >
              <MapPin size={20} color="#6B7280" style={styles.inputIcon} />
              <Text style={[
                styles.textInput,
                !formData.location && styles.placeholderText,
                { paddingVertical: 16 }
              ]}>
                {formData.location || 'Select your location'}
              </Text>
              <ChevronDown size={20} color="#6B7280" />
            </TouchableOpacity>
            {formData.location && (
              <View style={styles.selectedSportsPreview}>
                <View style={styles.sportChip}>
                  <Text style={styles.sportChipText}>{formData.location}</Text>
                </View>
              </View>
            )}
            {validationErrors.location && (
              <Text style={styles.errorText}>{validationErrors.location}</Text>
            )}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Password</Text>
            <View style={styles.inputWrapper}>
              <Lock size={20} color="#6B7280" style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Create a password"
                placeholderTextColor="#9CA3AF"
                value={formData.password}
                onChangeText={(value) => handleInputChange('password', value)}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword(!showPassword)}
                disabled={isLoading}
              >
                {showPassword ? (
                  <EyeOff size={20} color="#6B7280" />
                ) : (
                  <Eye size={20} color="#6B7280" />
                )}
              </TouchableOpacity>
            </View>
            {validationErrors.password && (
              <Text style={styles.errorText}>{validationErrors.password}</Text>
            )}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Confirm Password</Text>
            <View style={styles.inputWrapper}>
              <Lock size={20} color="#6B7280" style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Confirm your password"
                placeholderTextColor="#9CA3AF"
                value={formData.confirmPassword}
                onChangeText={(value) => handleInputChange('confirmPassword', value)}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                disabled={isLoading}
              >
                {showConfirmPassword ? (
                  <EyeOff size={20} color="#6B7280" />
                ) : (
                  <Eye size={20} color="#6B7280" />
                )}
              </TouchableOpacity>
            </View>
            {validationErrors.confirmPassword && (
              <Text style={styles.errorText}>{validationErrors.confirmPassword}</Text>
            )}
          </View>

          <View style={styles.termsSection}>
            <Text style={styles.termsText}>
              By creating an account, you agree to our{' '}
              <Text style={styles.termsLink}>Terms of Service</Text>
              {' '}and{' '}
              <Text style={styles.termsLink}>Privacy Policy</Text>
            </Text>
          </View>

          {/* Content Policy Agreement */}
          <View style={styles.policySection}>
            <TouchableOpacity
              style={styles.checkboxContainer}
              onPress={() => setAgreedToPolicy(!agreedToPolicy)}
              disabled={isLoading}
            >
              <View style={[
                styles.checkbox,
                agreedToPolicy && styles.checkboxChecked
              ]}>
                {agreedToPolicy && (
                  <Text style={styles.checkmark}>✓</Text>
                )}
              </View>
              <View style={styles.policyTextContainer}>
                <Text style={styles.policyText}>
                  I agree to the{' '}
                  <TouchableOpacity 
                    onPress={() => setShowPolicyModal(true)}
                    disabled={isLoading}
                  >
                    <Text style={styles.policyLink}>User Content Responsibility Policy</Text>
                  </TouchableOpacity>
                  <Text> and understand that I am legally liable for all content I share.</Text>
                </Text>
              </View>
            </TouchableOpacity>
            {validationErrors.policy && (
              <Text style={styles.errorText}>{validationErrors.policy}</Text>
            )}
          </View>

          {/* Age Policy Agreement */}
          <View style={styles.policySection}>
            <TouchableOpacity
              style={styles.checkboxContainer}
              onPress={() => setAgreedToAgePolicy(!agreedToAgePolicy)}
              disabled={isLoading}
            >
              <View style={[
                styles.checkbox,
                agreedToAgePolicy && styles.checkboxChecked
              ]}>
                {agreedToAgePolicy && (
                  <Text style={styles.checkmark}>✓</Text>
                )}
              </View>
              <View style={styles.policyTextContainer}>
                <Text style={styles.policyText}>
                  I agree to the{' '}
                  <TouchableOpacity 
                    onPress={() => setShowAgePolicyModal(true)}
                    disabled={isLoading}
                  >
                    <Text style={styles.policyLink}>Age & Guardian Account Policy</Text>
                  </TouchableOpacity>
                  <Text> and confirm I meet the age requirements or have proper authorization.</Text>
                </Text>
              </View>
            </TouchableOpacity>
            {validationErrors.agePolicy && (
              <Text style={styles.errorText}>{validationErrors.agePolicy}</Text>
            )}
          </View>

          <TouchableOpacity
            style={[styles.signUpButton, isLoading && styles.signUpButtonDisabled]}
            onPress={handleSignUp}
            disabled={isLoading}
          >
            <Text style={styles.signUpButtonText}>
              {isLoading ? 'Creating Account...' : 'Create Account'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={handleSignIn} disabled={isLoading}>
            <Text style={styles.footerLink}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <SportSelector
        visible={showSportSelector}
        onClose={() => setShowSportSelector(false)}
        onSelect={handleSportsSelect}
        selectedSports={formData.sports}
      />
      
      <AccountTypeSelector
        visible={showAccountTypeSelector}
        onClose={() => setShowAccountTypeSelector(false)}
        onSelect={handleAccountTypeSelect}
        selectedAccountType={formData.accountType}
      />
      
      <LocationSelector
        visible={showLocationSelector}
        onClose={() => setShowLocationSelector(false)}
        onSelect={handleLocationSelect}
        selectedLocation={formData.location}
      />
      
      {/* Content Policy Modal */}
      <Modal
        visible={showPolicyModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowPolicyModal(false)}
      >
        <SafeAreaView style={styles.policyModalContainer}>
          <View style={styles.policyModalHeader}>
            <Text style={styles.policyModalTitle}>User Content Responsibility Policy</Text>
            <TouchableOpacity 
              style={styles.policyModalCloseButton} 
              onPress={() => setShowPolicyModal(false)}
            >
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.policyModalContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.policyModalVersion}>Version 1.0</Text>
            
            <Text style={styles.policyModalIntro}>
              At Ballin, we believe in the power of sport and storytelling. To protect that space and ensure integrity across our community, users must adhere to the following responsibilities when uploading or sharing content:
            </Text>
            
            <View style={styles.policySectionContainer}>
              <Text style={styles.policySectionTitle}>📸 Ownership & Legal Accountability</Text>
              <Text style={styles.policySectionText}>
                • By posting any content (photos, videos, text, etc.), users confirm they own the rights or have appropriate permission to share it.{'\n'}
                • Users are fully liable for all content they upload. Ballin does not assume legal responsibility for any user-generated content.{'\n'}
                • This includes (but is not limited to):{'\n'}
                  - Copyright violations{'\n'}
                  - Defamation or misrepresentation{'\n'}
                  - Invasion of privacy{'\n'}
                  - False claims or endorsements
              </Text>
            </View>
            
            <View style={styles.policySectionContainer}>
              <Text style={styles.policySectionTitle}>🧠 Responsibility of Representation</Text>
              <Text style={styles.policySectionText}>
                • Users uploading media that features others (especially minors) must have consent from those depicted or their legal guardians.{'\n'}
                • Guardian-managed accounts are expected to comply with child protection laws and responsible media sharing practices.
              </Text>
            </View>
            
            <View style={styles.policySectionContainer}>
              <Text style={styles.policySectionTitle}>🚫 Prohibited Content</Text>
              <Text style={styles.policySectionText}>
                Users must not post:{'\n'}
                • Content that is violent, abusive, discriminatory, or sexually explicit.{'\n'}
                • Media that infringes on intellectual property rights.{'\n'}
                • False or misleading information about performance, affiliations, or opportunities.{'\n\n'}
                Ballin reserves the right to:{'\n'}
                • Remove or restrict content that violates this policy.{'\n'}
                • Suspend or terminate accounts for repeated or serious breaches.
              </Text>
            </View>
            
            <View style={styles.policySectionContainer}>
              <Text style={styles.policySectionTitle}>📩 Reporting & Disputes</Text>
              <Text style={styles.policySectionText}>
                If you believe content violates your rights or this policy, contact:{'\n'}
                support@ballin.app{'\n\n'}
                We investigate all reports seriously and may take legal steps where necessary.
              </Text>
            </View>
          </ScrollView>
          
          <View style={styles.policyModalFooter}>
            <TouchableOpacity 
              style={styles.policyAcceptButton}
              onPress={() => {
                setAgreedToPolicy(true);
                setShowPolicyModal(false);
              }}
            >
              <Text style={styles.policyAcceptButtonText}>I Understand and Agree</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
      
      {/* Age Policy Modal */}
      <Modal
        visible={showAgePolicyModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowAgePolicyModal(false)}
      >
        <SafeAreaView style={styles.policyModalContainer}>
          <View style={styles.policyModalHeader}>
            <Text style={styles.policyModalTitle}>Age & Guardian Account Policy</Text>
            <TouchableOpacity 
              style={styles.policyModalCloseButton} 
              onPress={() => setShowAgePolicyModal(false)}
            >
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.policyModalContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.policyModalVersion}>Version 1.0</Text>
            
            <Text style={styles.policyModalIntro}>
              Ballin is committed to creating a safe, inclusive environment for athletes of all ages. To ensure responsible use of our platform, the following policies govern account creation and use by individuals under 16:
            </Text>
            
            <View style={styles.policySectionContainer}>
              <Text style={styles.policySectionTitle}>👤 Minimum Age Requirement</Text>
              <Text style={styles.policySectionText}>
                • Users must be at least 16 years old to register an individual account and interact independently on Ballin.{'\n'}
                • Users under 16 may only participate if represented by a verified adult (parent/legal guardian or authorized representative).
              </Text>
            </View>
            
            <View style={styles.policySectionContainer}>
              <Text style={styles.policySectionTitle}>🧒 Parent/Guardian-Controlled Accounts</Text>
              <Text style={styles.policySectionText}>
                For children under 16:{'\n'}
                • Their account must be created and managed by an adult using Ballin's Guardian Account Feature.{'\n'}
                • The adult is required to:{'\n'}
                  - Provide accurate identifying information and certify their relationship to the child.{'\n'}
                  - Confirm legal responsibility for the child's account, content, and interactions.{'\n'}
                  - Monitor and approve media uploads, messages, and booking requests.{'\n'}
                • All communications must originate from the adult, though the child may appear in media (e.g., highlight videos).
              </Text>
            </View>
            
            <View style={styles.policySectionContainer}>
              <Text style={styles.policySectionTitle}>🛡️ Safety & Compliance</Text>
              <Text style={styles.policySectionText}>
                • Guardian accounts must comply with all applicable child protection laws.{'\n'}
                • Ballin reserves the right to verify guardian relationships and request documentation.{'\n'}
                • Any misrepresentation of age or guardian status will result in immediate account termination.
              </Text>
            </View>
            
            <View style={styles.policySectionContainer}>
              <Text style={styles.policySectionTitle}>📞 Contact & Support</Text>
              <Text style={styles.policySectionText}>
                For questions about age verification or guardian accounts, contact:{'\n'}
                support@ballin.app{'\n\n'}
                We are committed to maintaining a safe environment for all users.
              </Text>
            </View>
          </ScrollView>
          
          <View style={styles.policyModalFooter}>
            <TouchableOpacity 
              style={styles.policyAcceptButton}
              onPress={() => {
                setAgreedToAgePolicy(true);
                setShowAgePolicyModal(false);
              }}
            >
              <Text style={styles.policyAcceptButtonText}>I Understand and Agree</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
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
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  welcomeSection: {
    alignItems: 'center',
    marginBottom: 40,
  },
  welcomeTitle: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: '#111827',
    marginBottom: 8,
  },
  welcomeSubtitle: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
  },
  form: {
    marginBottom: 40,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#374151',
    marginBottom: 8,
  },
  sportCount: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#3B82F6',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: '#F9FAFB',
  },
  inputIcon: {
    marginRight: 12,
  },
  textInput: {
    flex: 1,
    paddingVertical: 16,
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#111827',
  },
  inputHelper: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    marginTop: 4,
    marginLeft: 4,
  },
  placeholderText: {
    color: '#9CA3AF',
  },
  selectedSportsPreview: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 6,
  },
  sportChip: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sportChipText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
  },
  eyeButton: {
    padding: 4,
  },
  termsSection: {
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  termsText: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    lineHeight: 18,
    textAlign: 'center',
  },
  termsLink: {
    color: '#3B82F6',
    fontFamily: 'Inter-Medium',
  },
  signUpButton: {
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
  signUpButtonDisabled: {
    backgroundColor: '#9CA3AF',
    shadowOpacity: 0,
    elevation: 0,
  },
  signUpButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 40,
  },
  footerText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  footerLink: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  errorText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#EF4444',
    marginTop: 4,
    marginLeft: 4,
  },
  policySection: {
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    borderRadius: 4,
    marginRight: 12,
    marginTop: 2,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxChecked: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'Inter-Bold',
  },
  policyTextContainer: {
    flex: 1,
  },
  policyText: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    lineHeight: 18,
  },
  policyLink: {
    color: '#3B82F6',
    fontFamily: 'Inter-SemiBold',
    textDecorationLine: 'underline',
  },
  // Policy Modal Styles
  policyModalContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  policyModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  policyModalTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    flex: 1,
  },
  policyModalCloseButton: {
    padding: 4,
  },
  policyModalContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  policyModalVersion: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#9CA3AF',
    marginBottom: 16,
  },
  policyModalIntro: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    lineHeight: 24,
    marginBottom: 24,
  },
  policySectionContainer: {
    marginBottom: 24,
  },
  policySectionTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 12,
  },
  policySectionText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#4B5563',
    lineHeight: 20,
  },
  policyModalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  policyAcceptButton: {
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
  policyAcceptButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
});