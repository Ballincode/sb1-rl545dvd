import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { MapPin, Calendar, Trophy } from 'lucide-react-native';

interface ProfileCardProps {
  user: {
    name: string;
    sport: string;
    position: string;
    location: string;
    avatar: string;
    coverImage: string;
    achievements: number;
    joinDate: string;
  };
}

export default function ProfileCard({ user }: ProfileCardProps) {
  return (
    <View style={styles.container}>
      <Image source={{ uri: user.coverImage }} style={styles.coverImage} />
      
      <View style={styles.profileSection}>
        <Image source={{ uri: user.avatar }} style={styles.avatar} />
        
        <View style={styles.userInfo}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.sport}>{user.sport} • {user.position}</Text>
          
          <View style={styles.details}>
            <View style={styles.detailItem}>
              <MapPin size={14} color="#6B7280" />
              <Text style={styles.detailText}>{user.location}</Text>
            </View>
            
            <View style={styles.detailItem}>
              <Calendar size={14} color="#6B7280" />
              <Text style={styles.detailText}>Joined {user.joinDate}</Text>
            </View>
            
            <View style={styles.detailItem}>
              <Trophy size={14} color="#F97316" />
              <Text style={styles.detailText}>{user.achievements} achievements</Text>
            </View>
          </View>
        </View>
        
        <TouchableOpacity style={styles.editButton}>
          <Text style={styles.editButtonText}>Edit Profile</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  coverImage: {
    width: '100%',
    height: 120,
  },
  profileSection: {
    padding: 16,
    position: 'relative',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    position: 'absolute',
    top: -40,
    left: 16,
  },
  userInfo: {
    marginTop: 48,
  },
  name: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#111827',
    marginBottom: 4,
  },
  sport: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#1E40AF',
    marginBottom: 12,
  },
  details: {
    gap: 8,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  editButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: '#1E40AF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  editButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
});