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
import { ArrowLeft, Search, MessageCircle, Users, Clock } from 'lucide-react-native';

const mockMessagesData = [
  {
    id: '1',
    name: 'Coach Martinez',
    avatar: 'https://images.pexels.com/photos/1300402/pexels-photo-1300402.jpeg?auto=compress&cs=tinysrgb&w=400',
    lastMessage: 'Great job at practice today! Your form on the new drill is really improving. Keep up the excellent work.',
    time: '2m',
    unread: true,
    online: true,
    type: 'individual',
  },
  {
    id: '2',
    name: 'Team GroupChat',
    avatar: 'https://images.pexels.com/photos/1552106/pexels-photo-1552106.jpeg?auto=compress&cs=tinysrgb&w=400',
    lastMessage: 'Sarah: Don\'t forget about team dinner tomorrow at 7pm!',
    time: '15m',
    unread: true,
    online: false,
    type: 'group',
    memberCount: 12,
  },
  {
    id: '3',
    name: 'Alex Rivera',
    avatar: 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=400',
    lastMessage: 'Thanks for the training tips! Really helped my performance today.',
    time: '1h',
    unread: false,
    online: true,
    type: 'individual',
  },
  {
    id: '4',
    name: 'Dr. Thompson',
    avatar: 'https://images.pexels.com/photos/614810/pexels-photo-614810.jpeg?auto=compress&cs=tinysrgb&w=400',
    lastMessage: 'Your recovery plan is working well. Let\'s schedule a follow-up next week.',
    time: '3h',
    unread: false,
    online: false,
    type: 'individual',
  },
  {
    id: '5',
    name: 'Jessica Brown',
    avatar: 'https://images.pexels.com/photos/1181424/pexels-photo-1181424.jpeg?auto=compress&cs=tinysrgb&w=400',
    lastMessage: 'Would love to connect about that sponsorship opportunity you mentioned!',
    time: '1d',
    unread: false,
    online: true,
    type: 'individual',
  },
  {
    id: '6',
    name: 'Sports Nutritionist',
    avatar: 'https://images.pexels.com/photos/1181690/pexels-photo-1181690.jpeg?auto=compress&cs=tinysrgb&w=400',
    lastMessage: 'Here\'s your customized meal plan for the upcoming competition season.',
    time: '2d',
    unread: false,
    online: false,
    type: 'individual',
  },
  {
    id: '7',
    name: 'Training Partners',
    avatar: 'https://images.pexels.com/photos/1043474/pexels-photo-1043474.jpeg?auto=compress&cs=tinysrgb&w=400',
    lastMessage: 'Ryan: Looking forward to our training session this weekend!',
    time: '3d',
    unread: false,
    online: false,
    type: 'group',
    memberCount: 5,
  },
];

const messageFilters = ['All', 'Unread', 'Groups', 'Individual'];

export default function MessagesSearchScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');

  const filteredResults = useMemo(() => {
    let results = mockMessagesData;

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      results = results.filter(conversation => 
        conversation.name.toLowerCase().includes(query) ||
        conversation.lastMessage.toLowerCase().includes(query)
      );
    }

    // Filter by type
    switch (selectedFilter) {
      case 'Unread':
        results = results.filter(conversation => conversation.unread);
        break;
      case 'Groups':
        results = results.filter(conversation => conversation.type === 'group');
        break;
      case 'Individual':
        results = results.filter(conversation => conversation.type === 'individual');
        break;
      default:
        break;
    }

    return results;
  }, [searchQuery, selectedFilter]);

  const handleBack = () => {
    router.back();
  };

  const handleConversationPress = (conversationId: string) => {
    router.push(`/messages/${conversationId}`);
  };

  const renderConversationItem = (conversation: any) => (
    <TouchableOpacity
      key={conversation.id}
      style={styles.conversationItem}
      onPress={() => handleConversationPress(conversation.id)}
    >
      <View style={styles.avatarContainer}>
        <Image source={{ uri: conversation.avatar }} style={styles.avatar} />
        {conversation.online && <View style={styles.onlineIndicator} />}
        {conversation.type === 'group' && (
          <View style={styles.groupBadge}>
            <Users size={12} color="#FFFFFF" />
          </View>
        )}
      </View>
      
      <View style={styles.conversationInfo}>
        <View style={styles.conversationHeader}>
          <Text style={[
            styles.conversationName,
            conversation.unread && styles.unreadName
          ]}>
            {conversation.name}
          </Text>
          <Text style={styles.conversationTime}>{conversation.time}</Text>
        </View>
        
        <Text 
          style={[
            styles.lastMessage,
            conversation.unread && styles.unreadMessage
          ]} 
          numberOfLines={2}
        >
          {conversation.lastMessage}
        </Text>
        
        {conversation.type === 'group' && (
          <Text style={styles.memberCount}>
            {conversation.memberCount} members
          </Text>
        )}
      </View>
      
      {conversation.unread && <View style={styles.unreadDot} />}
    </TouchableOpacity>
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
            placeholder="Search conversations..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
            returnKeyType="search"
          />
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersScroll}>
          {messageFilters.map((filter) => (
            <TouchableOpacity
              key={filter}
              style={[
                styles.filterChip,
                selectedFilter === filter && styles.activeFilterChip
              ]}
              onPress={() => setSelectedFilter(filter)}
            >
              <Text style={[
                styles.filterText,
                selectedFilter === filter && styles.activeFilterText
              ]}>
                {filter}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Results */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsCount}>
            {filteredResults.length} {filteredResults.length === 1 ? 'conversation' : 'conversations'} found
          </Text>
        </View>

        {filteredResults.length > 0 ? (
          <View style={styles.conversationsList}>
            {filteredResults.map(renderConversationItem)}
          </View>
        ) : (
          <View style={styles.noResults}>
            <MessageCircle size={48} color="#D1D5DB" />
            <Text style={styles.noResultsTitle}>No conversations found</Text>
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
  filtersContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  filtersScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  filterChip: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  activeFilterChip: {
    backgroundColor: '#1E40AF',
  },
  filterText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#6B7280',
  },
  activeFilterText: {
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
  conversationsList: {
    backgroundColor: '#FFFFFF',
  },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  groupBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#1E40AF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  conversationInfo: {
    flex: 1,
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  conversationName: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#111827',
  },
  unreadName: {
    fontFamily: 'Inter-SemiBold',
  },
  conversationTime: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  lastMessage: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    lineHeight: 18,
    marginBottom: 4,
  },
  unreadMessage: {
    color: '#374151',
    fontFamily: 'Inter-Medium',
  },
  memberCount: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1E40AF',
    marginLeft: 8,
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