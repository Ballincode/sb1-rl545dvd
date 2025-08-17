import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, Save, Plus, Trash2, CreditCard as Edit3, User, AtSign, MapPin, FileText, Trophy, Building, Calendar, Ruler, Weight } from 'lucide-react-native';
import { Camera } from 'lucide-react-native';
import SportSelector from './SportSelector';
import LocationSelector from './LocationSelector';
import AccountTypeSelector from './AccountTypeSelector';
import ProfileImageUploader from './ProfileImageUploader';
import { getUserExperiences, deleteUserExperience, updateUserExperience, addUserExperience, getUserCustomStats } from '@/lib/supabase';

export interface ProfileData {
  name: string;
  username: string;
  bio: string;
  location: string;
  website: string;
  coach: string;
  sports: string[];
  position: string;
  height: string;
  weight: string;
  birth_date: string;
  avatar_url?: string;
  cover_image_url?: string;
  experiences?: Experience[];
  customStats?: CustomStat[];
}

interface CustomStat {
  id?: string;
  name: string;
  url: string;
}

interface Experience {
  id?: string;
  organization: string;
  role: string;
  sport: string;
  timeFrom: string;
  timeTo: string;
}

interface EditProfileModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (profileData: ProfileData) => Promise<void>;
  currentProfile: any;
}

export default function EditProfileModal({
  visible,
  onClose,
  onSave,
  currentProfile,
}: EditProfileModalProps) {
  const [formData, setFormData] = useState<ProfileData>({
    name: '',
    username: '',
    bio: '',
    location: '',
    website: '',
    coach: '',
    sports: [],
    position: '',
    height: '',
    weight: '',
    birth_date: '',
    avatar_url: '',
    cover_image_url: '',
    experiences: [],
  });

  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [customStats, setCustomStats] = useState<CustomStat[]>([]);
  const [showSportSelector, setShowSportSelector] = useState(false);
  const [showLocationSelector, setShowLocationSelector] = useState(false);
  const [showAccountTypeSelector, setShowAccountTypeSelector] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'basic' | 'details' | 'experience'>('basic');

  // Load current profile data and experiences when modal opens
  useEffect(() => {
    if (visible && currentProfile) {
      console.log('Loading profile data:', currentProfile);
      
      setFormData({
        name: currentProfile.name || '',
        username: currentProfile.username || '',
        bio: currentProfile.bio || '',
        location: currentProfile.location || '',
        website: currentProfile.website || '',
        coach: currentProfile.coach || '',
        sports: currentProfile.sports || [],
        position: currentProfile.position || '',
        height: currentProfile.height || '',
        weight: currentProfile.weight || '',
        birth_date: currentProfile.birth_date || '',
        avatar_url: currentProfile.avatar_url || '',
        cover_image_url: currentProfile.cover_image_url || '',
      });


      // Load experiences from database
      if (currentProfile.position === 'Athlete' || currentProfile.position === 'Coach') {
        loadExperiences();
      }
      // Load custom stats from database
      if (currentProfile.position === 'Athlete') {
        loadCustomStats();
      }
    }
  }, [visible, currentProfile]);

  const loadCustomStats = async () => {
    if (!currentProfile?.id) return;
    
    try {
      console.log('Loading custom stats for user:', currentProfile.id);
      const userStats = await getUserCustomStats(currentProfile.id);
      console.log('Loaded custom stats:', userStats);
      
      // Transform database stats to component format
      const transformedStats = userStats.map(stat => ({
        id: stat.id,
        name: stat.name,
        url: stat.url,
      }));
      
      setCustomStats(transformedStats);
    } catch (error) {
      console.error('Error loading custom stats:', error);
    }
  };
  const loadExperiences = async () => {
    if (!currentProfile?.id) return;
    
    try {
      console.log('Loading experiences for user:', currentProfile.id);
      const userExperiences = await getUserExperiences(currentProfile.id);
      console.log('Loaded experiences:', userExperiences);
      
      // Transform database experiences to component format
      const transformedExperiences = userExperiences.map(exp => ({
        id: exp.id,
        organization: exp.organization,
        role: exp.role,
        sport: exp.sport,
        timeFrom: exp.time_from,
        timeTo: exp.time_to,
      }));
      
      setExperiences(transformedExperiences);
    } catch (error) {
      console.error('Error loading experiences:', error);
    }
  };

  const handleInputChange = (field: keyof ProfileData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSportsSelect = (sports: string[]) => {
    handleInputChange('sports', sports);
  };

  const handleLocationSelect = (location: string) => {
    handleInputChange('location', location);
  };

  const handleAccountTypeSelect = (accountType: string) => {
    handleInputChange('position', accountType);
    
    // Reset to basic tab if switching away from Athlete/Coach and currently on experience tab
    if (activeTab === 'experience' && accountType !== 'Athlete' && accountType !== 'Coach') {
      setActiveTab('basic');
    }
  };

  const handleImageUpdated = (field: 'avatar_url' | 'cover_image_url', newUrl: string) => {
    handleInputChange(field, newUrl);
  };

  const handleAddExperience = () => {
    const newExperience: Experience = {
      organization: '',
      role: '',
      sport: '',
      timeFrom: '',
      timeTo: '',
    };
    setExperiences(prev => [...prev, newExperience]);
  };

  const handleUpdateExperience = (index: number, field: keyof Experience, value: string) => {
    setExperiences(prev => 
      prev.map((exp, i) => 
        i === index ? { ...exp, [field]: value } : exp
      )
    );
  };

  const handleDeleteExperience = (index: number) => {
    const experience = experiences[index];
    
    const deleteExperience = async () => {
      try {
        // If the experience has an ID, delete it from the database
        if (experience.id) {
          await deleteUserExperience(experience.id);
        }
        
        // Remove from local state
        setExperiences(prev => prev.filter((_, i) => i !== index));
        
      } catch (error) {
        console.error('Error deleting experience:', error);
        Alert.alert('Error', 'Failed to delete experience. Please try again.');
      }
    };
    
    deleteExperience();
  };

  const handleAddCustomStat = () => {
    const newStat: CustomStat = {
      name: '',
      url: '',
    };
    setCustomStats(prev => [...prev, newStat]);
  };

  const handleUpdateCustomStat = (index: number, field: keyof CustomStat, value: string) => {
    setCustomStats(prev => 
      prev.map((stat, i) => 
        i === index ? { ...stat, [field]: value } : stat
      )
    );
  };

  const handleDeleteCustomStat = (index: number) => {
    setCustomStats(prev => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);

      // Validate required fields
      if (!formData.name.trim()) {
        Alert.alert('Error', 'Name is required');
        return;
      }

      if (!formData.username.trim()) {
        Alert.alert('Error', 'Username is required');
        return;
      }

      // Filter out empty experiences
      const validExperiences = experiences.filter(exp => 
        exp.organization.trim() && 
        exp.role.trim() && 
        exp.sport.trim() && 
        exp.timeFrom.trim() && 
        exp.timeTo.trim()
      );

      // Filter out empty custom stats
      const validCustomStats = customStats.filter(stat => 
        stat.name.trim() && 
        stat.url.trim()
      );

      const profileDataToSave = {
        ...formData,
        experiences: validExperiences,
        customStats: validCustomStats,
      };

      console.log('Saving profile data with experiences:', profileDataToSave);
      await onSave(profileDataToSave);
      onClose();
    } catch (error) {
      console.error('Error saving profile:', error);
      // Don't show alert here as the parent component handles it
    } finally {
      setIsSaving(false);
    }
  };

  const getSportsDisplayText = () => {
    if (formData.sports.length === 0) return 'Select your sports';
    if (formData.sports.length === 1) return formData.sports[0];
    if (formData.sports.length === 2) return `${formData.sports[0]} & ${formData.sports[1]}`;
    return `${formData.sports[0]} & ${formData.sports.length - 1} more`;
  };

  const renderBasicTab = () => (
    <View style={styles.tabContent}>
      {/* Profile Images */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Profile Images</Text>
        
        <ProfileImageUploader
          type="avatar"
          currentImageUrl={formData.avatar_url}
          onImageUploaded={(url) => handleImageUpdated('avatar_url', url)}
          disabled={isSaving}
        />
        
        <ProfileImageUploader
          type="cover"
          currentImageUrl={formData.cover_image_url}
          onImageUploaded={(url) => handleImageUpdated('cover_image_url', url)}
          disabled={isSaving}
        />
      </View>

      {/* Basic Information */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Basic Information</Text>
        
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Full Name *</Text>
          <View style={styles.inputWrapper}>
            <User size={20} color="#6B7280" style={styles.inputIcon} />
            <TextInput
              style={styles.textInput}
              placeholder="Enter your full name"
              placeholderTextColor="#9CA3AF"
              value={formData.name}
              onChangeText={(value) => handleInputChange('name', value)}
              editable={!isSaving}
            />
          </View>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Username *</Text>
          <View style={styles.inputWrapper}>
            <AtSign size={20} color="#6B7280" style={styles.inputIcon} />
            <TextInput
              style={styles.textInput}
              placeholder="Enter your username"
              placeholderTextColor="#9CA3AF"
              value={formData.username}
              onChangeText={(value) => handleInputChange('username', value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
              autoCapitalize="none"
              editable={!isSaving}
            />
          </View>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Bio</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Tell us about yourself..."
            placeholderTextColor="#9CA3AF"
            value={formData.bio}
            onChangeText={(value) => handleInputChange('bio', value)}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            maxLength={500}
            editable={!isSaving}
          />
          <Text style={styles.characterCount}>{formData.bio.length}/500</Text>
        </View>
      </View>

      {/* Location & Contact */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Location & Contact</Text>
        
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Location</Text>
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={() => setShowLocationSelector(true)}
            disabled={isSaving}
          >
            <MapPin size={20} color="#6B7280" style={styles.inputIcon} />
            <Text style={[
              styles.textInput,
              !formData.location && styles.placeholderText,
              { paddingVertical: 16 }
            ]}>
              {formData.location || 'Select your location'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Account Type</Text>
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={() => setShowAccountTypeSelector(true)}
            disabled={isSaving}
          >
            <Building size={20} color="#6B7280" style={styles.inputIcon} />
            <Text style={[
              styles.textInput,
              !formData.position && styles.placeholderText,
              { paddingVertical: 16 }
            ]}>
              {formData.position || 'Select your account type'}
            </Text>
          </TouchableOpacity>
        </View>

      </View>
    </View>
  );

  const renderDetailsTab = () => (
    <View style={styles.tabContent}>
      {/* Sports & Position */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Sports & Position</Text>
        
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Sports</Text>
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={() => setShowSportSelector(true)}
            disabled={isSaving}
          >
            <Trophy size={20} color="#6B7280" style={styles.inputIcon} />
            <Text style={[
              styles.textInput,
              formData.sports.length === 0 && styles.placeholderText,
              { paddingVertical: 16 }
            ]}>
              {getSportsDisplayText()}
            </Text>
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
        </View>

      </View>

      {/* Athlete Metrics Section - Only for Athletes */}
      {formData.position === 'Athlete' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Athlete Metrics</Text>
          
          <View style={styles.inputRow}>
            <View style={[styles.inputContainer, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Height</Text>
              <View style={styles.inputWrapper}>
                <Ruler size={20} color="#6B7280" style={styles.inputIcon} />
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g., 180"
                  placeholderTextColor="#9CA3AF"
                  value={formData.height}
                  onChangeText={(value) => {
                    // Remove any existing "cm" and non-numeric characters except decimal point
                    const numericValue = value.replace(/[^\d.]/g, '');
                    // Add "cm" automatically if there's a value
                    const formattedValue = numericValue ? `${numericValue} cm` : '';
                    handleInputChange('height', formattedValue);
                  }}
                  editable={!isSaving}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View style={[styles.inputContainer, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Weight</Text>
              <View style={styles.inputWrapper}>
                <Weight size={20} color="#6B7280" style={styles.inputIcon} />
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g., 75"
                  placeholderTextColor="#9CA3AF"
                  value={formData.weight}
                  onChangeText={(value) => {
                    // Remove any existing "kg" and non-numeric characters except decimal point
                    const numericValue = value.replace(/[^\d.]/g, '');
                    // Add "kg" automatically if there's a value
                    const formattedValue = numericValue ? `${numericValue} kg` : '';
                    handleInputChange('weight', formattedValue);
                  }}
                  editable={!isSaving}
                  keyboardType="numeric"
                />
              </View>
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Birth Date</Text>
            <View style={styles.inputWrapper}>
              <Calendar size={20} color="#6B7280" style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="MM/DD/YYYY"
                placeholderTextColor="#9CA3AF"
                value={formData.birth_date}
                onChangeText={(value) => handleInputChange('birth_date', value)}
                editable={!isSaving}
              />
            </View>
          </View>
        </View>
      )}

      {/* Custom Stats Section - Only for Athletes */}
      {formData.position === 'Athlete' && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Custom Statistics</Text>
            <TouchableOpacity
              style={styles.addButton}
              onPress={handleAddCustomStat}
              disabled={isSaving}
            >
              <Plus size={16} color="#FFFFFF" />
              <Text style={styles.addButtonText}>Add Stat</Text>
            </TouchableOpacity>
          </View>

          {customStats.length === 0 ? (
            <View style={styles.emptyStatsContainer}>
              <Trophy size={32} color="#D1D5DB" />
              <Text style={styles.emptyStatsTitle}>No stats added yet</Text>
              <Text style={styles.emptyStatsText}>
                Add links to your performance statistics and achievements
              </Text>
            </View>
          ) : (
            <View style={styles.statsList}>
              {customStats.map((stat, index) => (
                <View key={index} style={styles.statCard}>
                  <View style={styles.statHeader}>
                    <Text style={styles.statNumber}>Stat {index + 1}</Text>
                    <TouchableOpacity
                      style={styles.deleteStatButton}
                      onPress={() => handleDeleteCustomStat(index)}
                      disabled={isSaving}
                    >
                      <Trash2 size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.statForm}>
                    <View style={styles.inputContainer}>
                      <Text style={styles.inputLabel}>Stat Name *</Text>
                      <View style={styles.inputWrapper}>
                        <Trophy size={20} color="#6B7280" style={styles.inputIcon} />
                        <TextInput
                          style={styles.textInput}
                          placeholder="e.g., Season Goals, Career Points"
                          placeholderTextColor="#9CA3AF"
                          value={stat.name}
                          onChangeText={(value) => handleUpdateCustomStat(index, 'name', value)}
                          editable={!isSaving}
                        />
                      </View>
                    </View>

                    <View style={styles.inputContainer}>
                      <Text style={styles.inputLabel}>Stats URL *</Text>
                      <View style={styles.inputWrapper}>
                        <FileText size={20} color="#6B7280" style={styles.inputIcon} />
                        <TextInput
                          style={styles.textInput}
                          placeholder="https://example.com/my-stats"
                          placeholderTextColor="#9CA3AF"
                          value={stat.url}
                          onChangeText={(value) => handleUpdateCustomStat(index, 'url', value)}
                          editable={!isSaving}
                          autoCapitalize="none"
                          keyboardType="url"
                        />
                      </View>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );

  const renderExperienceTab = () => (
    <View style={styles.tabContent}>
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Professional Experience</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={handleAddExperience}
            disabled={isSaving}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addButtonText}>Add Experience</Text>
          </TouchableOpacity>
        </View>

        {experiences.length === 0 ? (
          <View style={styles.emptyExperienceContainer}>
            <Building size={32} color="#D1D5DB" />
            <Text style={styles.emptyExperienceTitle}>No experience added yet</Text>
            <Text style={styles.emptyExperienceText}>
              Add your professional experience to showcase your background
            </Text>
          </View>
        ) : (
          <View style={styles.experiencesList}>
            {experiences.map((experience, index) => (
              <View key={index} style={styles.experienceCard}>
                <View style={styles.experienceHeader}>
                  <Text style={styles.experienceNumber}>Experience {index + 1}</Text>
                  <TouchableOpacity
                    style={styles.deleteExperienceButton}
                    onPress={() => handleDeleteExperience(index)}
                    disabled={isSaving}
                  >
                    <Trash2 size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>

                <View style={styles.experienceForm}>
                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>Organization *</Text>
                    <View style={styles.inputWrapper}>
                      <Building size={20} color="#6B7280" style={styles.inputIcon} />
                      <TextInput
                        style={styles.textInput}
                        placeholder="e.g., Manchester United FC"
                        placeholderTextColor="#9CA3AF"
                        value={experience.organization}
                        onChangeText={(value) => handleUpdateExperience(index, 'organization', value)}
                        editable={!isSaving}
                      />
                    </View>
                  </View>

                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>Role *</Text>
                    <View style={styles.inputWrapper}>
                      <User size={20} color="#6B7280" style={styles.inputIcon} />
                      <TextInput
                        style={styles.textInput}
                        placeholder="e.g., Professional Player"
                        placeholderTextColor="#9CA3AF"
                        value={experience.role}
                        onChangeText={(value) => handleUpdateExperience(index, 'role', value)}
                        editable={!isSaving}
                      />
                    </View>
                  </View>

                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>Sport *</Text>
                    <View style={styles.inputWrapper}>
                      <Trophy size={20} color="#6B7280" style={styles.inputIcon} />
                      <TextInput
                        style={styles.textInput}
                        placeholder="e.g., Football"
                        placeholderTextColor="#9CA3AF"
                        value={experience.sport}
                        onChangeText={(value) => handleUpdateExperience(index, 'sport', value)}
                        editable={!isSaving}
                      />
                    </View>
                  </View>

                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>From *</Text>
                    <View style={styles.inputWrapper}>
                      <Calendar size={20} color="#6B7280" style={styles.inputIcon} />
                      <TextInput
                        style={styles.textInput}
                        placeholder="MM/DD/YY"
                        placeholderTextColor="#9CA3AF"
                        value={experience.timeFrom}
                        onChangeText={(value) => handleUpdateExperience(index, 'timeFrom', value)}
                        editable={!isSaving}
                      />
                    </View>
                  </View>

                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>To *</Text>
                    <View style={styles.inputWrapper}>
                      <Calendar size={20} color="#6B7280" style={styles.inputIcon} />
                      <TextInput
                        style={styles.textInput}
                        placeholder="MM/DD/YY"
                        placeholderTextColor="#9CA3AF"
                        value={experience.timeTo}
                        onChangeText={(value) => handleUpdateExperience(index, 'timeTo', value)}
                        editable={!isSaving}
                      />
                    </View>
                  </View>
                  
                  <TouchableOpacity
                    style={[
                      styles.presentButton,
                      experience.timeTo.toLowerCase() === 'present' && styles.presentButtonActive
                    ]}
                    onPress={() => handleUpdateExperience(index, 'timeTo', experience.timeTo.toLowerCase() === 'present' ? '' : 'Present')}
                    disabled={isSaving}
                  >
                    <Text style={[
                      styles.presentButtonText,
                      experience.timeTo.toLowerCase() === 'present' && styles.presentButtonTextActive
                    ]}>
                      Present
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity style={styles.closeButton} onPress={onClose} disabled={isSaving}>
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Edit Profile</Text>
          </View>
          <TouchableOpacity
            style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Save size={16} color="#FFFFFF" />
                <Text style={styles.saveButtonText}>Save</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Tab Navigation */}
        <View style={styles.tabNavigation}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'basic' && styles.activeTabButton]}
            onPress={() => setActiveTab('basic')}
            disabled={isSaving}
          >
            <Text style={[styles.tabButtonText, activeTab === 'basic' && styles.activeTabButtonText]}>
              Basic
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'details' && styles.activeTabButton]}
            onPress={() => setActiveTab('details')}
            disabled={isSaving}
          >
            <Text style={[styles.tabButtonText, activeTab === 'details' && styles.activeTabButtonText]}>
              Details
            </Text>
          </TouchableOpacity>
          
          {(formData.position === 'Athlete' || formData.position === 'Coach') && (
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'experience' && styles.activeTabButton]}
              onPress={() => setActiveTab('experience')}
              disabled={isSaving}
            >
              <Text style={[styles.tabButtonText, activeTab === 'experience' && styles.activeTabButtonText]}>
                Experience
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Tab Content */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {activeTab === 'basic' && renderBasicTab()}
          {activeTab === 'details' && renderDetailsTab()}
          {activeTab === 'experience' && (formData.position === 'Athlete' || formData.position === 'Coach') && renderExperienceTab()}
        </ScrollView>

        {/* Modals */}
        <SportSelector
          visible={showSportSelector}
          onClose={() => setShowSportSelector(false)}
          onSelect={handleSportsSelect}
          selectedSports={formData.sports}
        />

        <LocationSelector
          visible={showLocationSelector}
          onClose={() => setShowLocationSelector(false)}
          onSelect={handleLocationSelect}
          selectedLocation={formData.location}
        />

        <AccountTypeSelector
          visible={showAccountTypeSelector}
          onClose={() => setShowAccountTypeSelector(false)}
          onSelect={handleAccountTypeSelect}
          selectedAccountType={formData.position}
        />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  closeButton: {
    padding: 8,
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  saveButton: {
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
  saveButtonDisabled: {
    backgroundColor: '#9CA3AF',
    shadowOpacity: 0,
    elevation: 0,
  },
  saveButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  tabNavigation: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabButton: {
    borderBottomColor: '#3B82F6',
  },
  tabButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  activeTabButtonText: {
    color: '#3B82F6',
    fontFamily: 'Inter-SemiBold',
  },
  content: {
    flex: 1,
  },
  tabContent: {
    paddingBottom: 40,
  },
  section: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
    marginBottom: 20,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  addButtonText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
  },
  presentButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  presentButtonActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  presentButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  presentButtonTextActive: {
    color: '#FFFFFF',
  },
  inputLabel: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#374151',
    marginBottom: 8,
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
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#111827',
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#111827',
    backgroundColor: '#F9FAFB',
    minHeight: 100,
    textAlignVertical: 'top',
  },
  characterCount: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
    textAlign: 'right',
    marginTop: 4,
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
  emptyExperienceContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyExperienceTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 12,
    marginBottom: 8,
  },
  emptyExperienceText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  experiencesList: {
    gap: 16,
  },
  experienceCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  experienceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  experienceNumber: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  deleteExperienceButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  experienceForm: {
    gap: 16,
  },
  emptyStatsContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyStatsTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginTop: 12,
    marginBottom: 8,
  },
  emptyStatsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  statsList: {
    gap: 16,
  },
  statCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statNumber: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#3B82F6',
  },
  deleteStatButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  statForm: {
    gap: 16,
  },
});