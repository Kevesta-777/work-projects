import { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import {
  subscribeToUserChatRooms,
  subscribeToMessages,
  sendMessage,
  markMessagesAsRead,
  getOrCreateChatRoom,
  type Message,
  type ChatRoom,
} from '@/services/chatService';
import { apiClient } from '@/lib/api';
import { initializeFirebaseAuth } from '@/lib/firebase';
import { containsObjectionableContent } from '@/lib/contentModeration';

export default function MessagesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ roomId?: string }>();
  const { user, isAuthenticated } = useAuth();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<ScrollView>(null);
  
  // Mobile: Show chat view when room is selected
  const [showChatView, setShowChatView] = useState(false);
  const [supportAdminId, setSupportAdminId] = useState<string | null>(null);
  const [startingSupportChat, setStartingSupportChat] = useState(false);
  const hasMarkedAsReadRef = useRef<string | null>(null); // Track which room has been marked as read

  useEffect(() => {
    if (!isAuthenticated || !user) {
      router.replace('/auth/login');
      return;
    }

    // Fetch support admin ID
    const fetchSupportAdmin = async () => {
      try {
        const response = await apiClient.get<{ adminId: string }>('/admin/support');
        if (response.success && response.data?.adminId) {
          setSupportAdminId(response.data.adminId);
        }
      } catch (error) {
        console.error('Failed to fetch support admin:', error);
        // Fallback: use a default support ID if API fails
        setSupportAdminId('support-admin');
      }
    };

    if (isAuthenticated) {
      fetchSupportAdmin();
    }

    // Subscribe to user's chat rooms (include both buyer-seller and support)
    const unsubscribeRooms = subscribeToUserChatRooms(user.id, (updatedRooms) => {
      // Show all conversations (both buyer-seller and support)
      setRooms(updatedRooms);
      setLoading(false);

      // If roomId is in params, select that room and show chat view
      if (params.roomId && !selectedRoom) {
        const room = updatedRooms.find((r) => r.id === params.roomId);
        if (room) {
          setSelectedRoom(room);
          setShowChatView(true);
        }
      }
    });

    return () => {
      unsubscribeRooms();
    };
  }, [isAuthenticated, user, params.roomId]);

  // Handle room selection - show chat view
  const handleSelectRoom = (room: ChatRoom) => {
    setSelectedRoom(room);
    setShowChatView(true);
    // Reset the marked-as-read ref when selecting a new room
    hasMarkedAsReadRef.current = null;
  };

  // Handle back to conversations list
  const handleBackToList = () => {
    setShowChatView(false);
    setSelectedRoom(null);
    setMessages([]);
  };

  // Handle start support chat
  const handleStartSupportChat = async () => {
    if (!user || !supportAdminId || startingSupportChat) return;

    setStartingSupportChat(true);
    try {
      await initializeFirebaseAuth();

      const chatRoomId = await getOrCreateChatRoom(
        user.id,
        supportAdminId,
        user.username || 'User',
        'Support Team',
        user.role,
        'admin',
        'support'
      );

      // Find the room in the list or wait for it to appear
      const room = rooms.find((r) => r.id === chatRoomId);
      if (room) {
        setSelectedRoom(room);
        setShowChatView(true);
      } else {
        // Room will appear in subscription, wait a bit
        setTimeout(() => {
          const updatedRoom = rooms.find((r) => r.id === chatRoomId);
          if (updatedRoom) {
            setSelectedRoom(updatedRoom);
            setShowChatView(true);
          }
        }, 500);
      }
    } catch (error: any) {
      console.error('Failed to start support chat:', error);
      Alert.alert('Error', error.message || 'Failed to start support chat. Please try again.');
    } finally {
      setStartingSupportChat(false);
    }
  };

  const handleReportMessage = async (message: Message) => {
    if (!user) return;
    try {
      const response = await apiClient.post('/content/report', {
        reportedUserId: message.senderId,
        contentType: 'message',
        contentId: message.id,
        contentSnapshot: message.text,
        reason: 'Reported from mobile app',
      });

      if (!response.success) {
        Alert.alert('Report failed', response.message || 'Unable to submit report right now.');
      } else {
        Alert.alert('Thank you', 'We will review this message and take action within 24 hours.');
      }
    } catch (err: any) {
      console.error('Failed to report message:', err);
      Alert.alert('Report failed', err?.message || 'Unable to submit report right now.');
    }
  };

  const handleBlockUser = async (blockedUserId: string) => {
    if (!user || blockedUserId === user.id) return;
    try {
      const response = await apiClient.post(`/users/${blockedUserId}/block`, {
        reason: 'Blocked from chat (mobile app)',
      });
      if (!response.success) {
        Alert.alert('Block failed', response.message || 'Unable to block this user right now.');
        return;
      }

      // Optimistically remove their messages from the current conversation
      setMessages((prev) => prev.filter((m) => m.senderId !== blockedUserId));
      Alert.alert(
        'User blocked',
        'This user has been blocked. Their future messages will no longer appear in your chat.'
      );
    } catch (err: any) {
      console.error('Failed to block user:', err);
      Alert.alert('Block failed', err?.message || 'Unable to block this user right now.');
    }
  };

  const handleMessageOptions = (message: Message) => {
    if (!user || message.senderId === user.id) return;
    Alert.alert(
      'Message options',
      'How would you like to handle this message?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Report message',
          onPress: () => handleReportMessage(message),
        },
        {
          text: 'Block user',
          style: 'destructive',
          onPress: () => handleBlockUser(message.senderId),
        },
      ],
      { cancelable: true }
    );
  };

  // Subscribe to messages when a room is selected
  useEffect(() => {
    if (!selectedRoom || !user) {
      setMessages([]);
      return;
    }

    // Get the other user's ID and info
    const otherUserId = Object.keys(selectedRoom.participantNames).find(
      (id) => id !== user.id
    );
    const otherUserName = otherUserId
      ? selectedRoom.participantNames[otherUserId] || 'Unknown'
      : 'Unknown';
    const otherUserRole = otherUserId
      ? (selectedRoom.participantRoles[otherUserId] as 'customer' | 'business' | 'admin')
      : 'customer';

    // Subscribe to messages
    const unsubscribeMessages = subscribeToMessages(selectedRoom.id, (updatedMessages) => {
      setMessages(updatedMessages);
    });

    return () => {
      unsubscribeMessages();
    };
  }, [selectedRoom, user]);

  useEffect(() => {
    if (messagesEndRef.current && messages.length > 0) {
      // Scroll to bottom when new messages arrive
      setTimeout(() => {
        messagesEndRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  // Mark messages as read when they are actually loaded and displayed
  // Only mark once per room when messages are first loaded
  useEffect(() => {
    if (!selectedRoom || !user || messages.length === 0) return;
    
    // Reset the ref when room changes
    if (hasMarkedAsReadRef.current !== selectedRoom.id) {
      hasMarkedAsReadRef.current = null;
    }

    // Only mark as read once when messages are first loaded for this room
    if (hasMarkedAsReadRef.current === selectedRoom.id) return;

    // Mark messages as read after a short delay to ensure they're visible
    // This only happens when messages are actually displayed, not just when room is selected
    const markAsReadTimer = setTimeout(() => {
      markMessagesAsRead(selectedRoom.id, user.id)
        .then(() => {
          hasMarkedAsReadRef.current = selectedRoom.id;
        })
        .catch((err) => {
          console.error('Failed to mark messages as read:', err);
        });
    }, 500); // Small delay to ensure messages are rendered

    return () => clearTimeout(markAsReadTimer);
  }, [selectedRoom?.id, user, messages.length]);

  const handleSendMessage = async () => {
    if (!messageText.trim() || !selectedRoom || !user || sending) return;

    if (containsObjectionableContent(messageText)) {
      Alert.alert(
        'Message blocked',
        'Your message appears to contain language that violates our content guidelines. Please edit it and try again.'
      );
      return;
    }

    // Get the other user's app user ID (must match backend user_push_tokens.user_id)
    const participantIds = selectedRoom.appUserIds?.length === 2
      ? selectedRoom.appUserIds
      : Object.keys(selectedRoom.participantNames || {});
    const otherUserId = participantIds.find((id: string) => id !== user.id);
    if (!otherUserId) {
      Alert.alert('Error', 'Could not find recipient');
      return;
    }

    const otherUserName = selectedRoom.participantNames[otherUserId] || 'Unknown';
    // For buyer-seller rooms, derive recipient role from sender so push works even if participantRoles is missing
    const otherUserRoleRaw = selectedRoom.participantRoles?.[otherUserId];
    const otherUserRole =
      (otherUserRoleRaw === 'admin' ? 'business' : otherUserRoleRaw) as 'customer' | 'business' | 'admin' ||
      (selectedRoom.type === 'buyer-seller'
        ? (user.role === 'business' ? 'customer' : 'business')
        : 'customer');

    setSending(true);
    try {
      await sendMessage(
        selectedRoom.id,
        user.id,
        user.username || 'User',
        (user.role === 'business' ? 'business' : user.role) as 'customer' | 'business' | 'admin',
        otherUserId,
        otherUserName,
        messageText.trim(),
        selectedRoom.type
      );
      setMessageText('');

      // Notify recipient via app notification (backend sends in-app + push)
      const recipientRole = (otherUserRole === 'admin' ? 'business' : otherUserRole) as 'customer' | 'business';
      try {
        const notifRes = await apiClient.post('/notifications/on-new-message', {
          recipientUserId: otherUserId,
          recipientRole,
          roomId: selectedRoom.id,
          senderName: user.username || 'User',
        });
        if (!notifRes.success) {
          console.warn('[Messages] Notification on new message failed:', notifRes.message);
        }
      } catch (err: any) {
        console.warn('[Messages] Notification on new message request failed:', err?.message || err);
      }

      // Mark messages as read when user sends a message (they're clearly viewing the conversation)
      markMessagesAsRead(selectedRoom.id, user.id).catch((err) => {
        console.error('Failed to mark messages as read:', err);
      });
    } catch (error: any) {
      console.error('Failed to send message:', error);
      Alert.alert('Error', error.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="chatbubbles-outline" size={64} color={Colors.mutedForeground} />
        <Text style={styles.emptyTitle}>Sign in to view messages</Text>
        <TouchableOpacity
          style={styles.signInButton}
          onPress={() => router.push('/auth/login')}
        >
          <Text style={styles.signInButtonText}>Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  // Show chat view (mobile style)
  if (showChatView && selectedRoom) {
    const isSupportChat = selectedRoom.type === 'support';
    const otherUserId = Object.keys(selectedRoom.participantNames).find(
      (id) => id !== user?.id
    );
    const otherUserName = isSupportChat
      ? 'Support Team'
      : otherUserId
        ? selectedRoom.participantNames[otherUserId] || 'Unknown'
        : 'Unknown';

    return (
      <View style={styles.chatContainer}>
        {/* Chat Header */}
        <View style={styles.chatHeader}>
          <TouchableOpacity onPress={handleBackToList} style={styles.backButton}>
            <Ionicons name="chevron-back-outline" size={24} color={Colors.foreground} />
          </TouchableOpacity>
          <View style={styles.chatHeaderInfo}>
            <View
              style={[
                styles.chatHeaderAvatar,
                isSupportChat && styles.chatHeaderAvatarSupport,
              ]}
            >
              {isSupportChat ? (
                <Ionicons name="chatbubble-ellipses-outline" size={24} color={Colors.primaryForeground} />
              ) : (
                <Text style={styles.chatHeaderAvatarText}>
                  {otherUserName.substring(0, 2).toUpperCase()}
                </Text>
              )}
            </View>
            <View style={styles.chatHeaderText}>
              <Text style={styles.chatHeaderTitle}>{otherUserName}</Text>
              <Text style={styles.chatHeaderSubtitle}>
                {isSupportChat ? 'We typically reply within a few minutes' : 'Online'}
              </Text>
            </View>
          </View>
        </View>

        {/* Messages List */}
        <ScrollView
          ref={messagesEndRef}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyMessages}>
              <Ionicons name="chatbubbles-outline" size={64} color={Colors.mutedForeground} />
              <Text style={styles.emptyMessagesText}>No messages yet</Text>
              <Text style={styles.emptyMessagesSubtext}>Start the conversation!</Text>
            </View>
          ) : (
            messages.map((message, index) => {
              const isOwn = message.senderId === user?.id;
              const prevMessage = index > 0 ? messages[index - 1] : null;
              const showDateSeparator =
                !prevMessage ||
                new Date(message.timestamp).toDateString() !==
                  new Date(prevMessage.timestamp).toDateString();
              const showTime =
                !prevMessage ||
                prevMessage.senderId !== message.senderId ||
                new Date(message.timestamp).getTime() -
                  new Date(prevMessage.timestamp).getTime() >
                  300000; // 5 minutes

              return (
                <View key={message.id}>
                  {showDateSeparator && (
                    <View style={styles.dateSeparator}>
                      <Text style={styles.dateSeparatorText}>
                        {new Date(message.timestamp).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </Text>
                    </View>
                  )}
                  <View
                    style={[
                      styles.messageWrapper,
                      isOwn ? styles.messageWrapperOwn : styles.messageWrapperOther,
                    ]}
                  >
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onLongPress={!isOwn ? () => handleMessageOptions(message) : undefined}
                    >
                      <View
                        style={[
                          styles.messageBubble,
                          isOwn ? styles.messageBubbleOwn : styles.messageBubbleOther,
                        ]}
                      >
                        {!isOwn && (
                          <Text style={styles.messageSenderName}>{message.senderName}</Text>
                        )}
                        <Text
                          style={[
                            styles.messageText,
                            isOwn ? styles.messageTextOwn : styles.messageTextOther,
                          ]}
                        >
                          {message.text}
                        </Text>
                        {showTime && (
                          <Text
                            style={[
                              styles.messageTime,
                              isOwn ? styles.messageTimeOwn : styles.messageTimeOther,
                            ]}
                          >
                            {new Date(message.timestamp).toLocaleTimeString('en-US', {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Message Input */}
        <View style={styles.messageInputContainer}>
          <View style={styles.messageInputWrapper}>
            <TextInput
              style={styles.messageInput}
              placeholder="Type a message..."
              placeholderTextColor={Colors.mutedForeground}
              value={messageText}
              onChangeText={setMessageText}
              multiline
              maxLength={500}
            />
            <TouchableOpacity
              style={[styles.sendButton, !messageText.trim() && styles.sendButtonDisabled]}
              onPress={handleSendMessage}
              disabled={!messageText.trim() || sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color={Colors.primaryForeground} />
              ) : (
                <Ionicons
                  name={messageText.trim() ? 'send' : 'mic'}
                  size={20}
                  color={Colors.primaryForeground}
                />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // Show conversations list (default view)
  const hasSupportChat = rooms.some((room) => room.type === 'support');

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Messages</Text>
        {supportAdminId && (
          <TouchableOpacity
            style={styles.supportChatButton}
            onPress={handleStartSupportChat}
            disabled={startingSupportChat || hasSupportChat}
          >
            {startingSupportChat ? (
              <ActivityIndicator size="small" color={Colors.primaryForeground} />
            ) : (
              <>
                <Ionicons name="chatbubble-ellipses" size={18} color={Colors.primaryForeground} />
                <Text style={styles.supportChatButtonText}>
                  {hasSupportChat ? 'Support' : 'Support Chat'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : rooms.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="chatbubbles-outline" size={80} color={Colors.mutedForeground} />
          <Text style={styles.emptyTitle}>No conversations yet</Text>
          <Text style={styles.emptyText}>
            Start a conversation by messaging a seller from a product page.
          </Text>
          {supportAdminId && (
            <TouchableOpacity
              style={styles.startSupportButton}
              onPress={handleStartSupportChat}
              disabled={startingSupportChat}
            >
              {startingSupportChat ? (
                <ActivityIndicator size="small" color={Colors.primaryForeground} />
              ) : (
                <>
                  <Ionicons name="chatbubble-ellipses" size={20} color={Colors.primaryForeground} />
                  <Text style={styles.startSupportButtonText}>Start Support Chat</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <ScrollView style={styles.conversationsList} showsVerticalScrollIndicator={false}>
          {rooms.map((room) => {
            const otherUserId = Object.keys(room.participantNames).find(
              (id) => id !== user?.id
            );
            const otherUserName = otherUserId
              ? room.participantNames[otherUserId] || 'Unknown'
              : 'Unknown';
            const unreadCount = user ? room.unreadCount[user.id] || 0 : 0;
            const lastMessageTime = room.lastMessageTime
              ? new Date(room.lastMessageTime)
              : null;
            const isSupportChat = room.type === 'support';

            return (
              <TouchableOpacity
                key={room.id}
                style={styles.conversationItem}
                onPress={() => handleSelectRoom(room)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.conversationAvatar,
                    isSupportChat && styles.conversationAvatarSupport,
                  ]}
                >
                  {isSupportChat ? (
                    <Ionicons name="chatbubble-ellipses-outline" size={24} color={Colors.primaryForeground} />
                  ) : (
                    <Text style={styles.conversationAvatarText}>
                      {otherUserName.substring(0, 2).toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={styles.conversationContent}>
                  <View style={styles.conversationHeader}>
                    <View style={styles.conversationNameRow}>
                      <Text style={styles.conversationName} numberOfLines={1}>
                        {isSupportChat ? 'Support Team' : otherUserName}
                      </Text>
                      {isSupportChat && (
                        <View style={styles.supportBadge}>
                          <Text style={styles.supportBadgeText}>Support</Text>
                        </View>
                      )}
                    </View>
                    {lastMessageTime && (
                      <Text style={styles.conversationTime}>
                        {lastMessageTime.toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </Text>
                    )}
                  </View>
                  <View style={styles.conversationFooter}>
                    <Text
                      style={[
                        styles.conversationLastMessage,
                        unreadCount > 0 && styles.conversationLastMessageUnread,
                      ]}
                      numberOfLines={1}
                    >
                      {room.lastMessage || 'No messages yet'}
                    </Text>
                    {unreadCount > 0 ? (
                      <View style={styles.conversationUnreadBadge}>
                        <Text style={styles.conversationUnreadBadgeText}>{unreadCount}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  emptyTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  signInButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  signInButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  header: {
    padding: Spacing.md,
    paddingTop: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  supportChatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  supportChatButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  startSupportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  startSupportButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  // Conversations List Styles
  conversationsList: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  conversationItem: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
  },
  conversationAvatar: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  conversationAvatarSupport: {
    backgroundColor: Colors.primary,
  },
  conversationAvatarText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
  },
  conversationNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flex: 1,
  },
  supportBadge: {
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  supportBadgeText: {
    color: Colors.primary,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
  conversationContent: {
    flex: 1,
    justifyContent: 'center',
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  conversationName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    flex: 1,
  },
  conversationTime: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginLeft: Spacing.sm,
  },
  conversationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  conversationLastMessage: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    flex: 1,
  },
  conversationLastMessageUnread: {
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  conversationUnreadBadge: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.full,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xs,
    marginLeft: Spacing.sm,
  },
  conversationUnreadBadgeText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
  // Chat View Styles
  chatContainer: {
    flex: 1,
    backgroundColor: '#ECE5DD', // WhatsApp-like background
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    paddingTop: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  backButton: {
    marginRight: Spacing.md,
    padding: Spacing.xs,
  },
  chatHeaderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  chatHeaderAvatar: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  chatHeaderAvatarSupport: {
    backgroundColor: Colors.primary,
  },
  chatHeaderAvatarText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  chatHeaderText: {
    flex: 1,
  },
  chatHeaderTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  chatHeaderSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: 2,
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    padding: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  emptyMessages: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  emptyMessagesText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    marginTop: Spacing.md,
    fontWeight: Typography.weights.semibold,
  },
  emptyMessagesSubtext: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
  },
  // Date Separator
  dateSeparator: {
    alignItems: 'center',
    marginVertical: Spacing.md,
  },
  dateSeparatorText: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
  },
  // Message Styles
  messageWrapper: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
    alignItems: 'flex-end',
  },
  messageWrapperOwn: {
    justifyContent: 'flex-end',
  },
  messageWrapperOther: {
    justifyContent: 'flex-start',
  },
  messageAvatar: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.muted,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  messageAvatarText: {
    fontSize: Typography.sizes.xs,
    color: Colors.foreground,
    fontWeight: Typography.weights.semibold,
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    borderBottomLeftRadius: 4,
  },
  messageBubbleOwn: {
    backgroundColor: '#DCF8C6', // WhatsApp-like sent message color
    borderBottomRightRadius: 4,
    borderBottomLeftRadius: BorderRadius.lg,
  },
  messageBubbleOther: {
    backgroundColor: Colors.card,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: BorderRadius.lg,
  },
  messageSenderName: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  messageText: {
    fontSize: Typography.sizes.base,
    lineHeight: 20,
  },
  messageTextOwn: {
    color: Colors.foreground,
  },
  messageTextOther: {
    color: Colors.foreground,
  },
  messageTime: {
    fontSize: Typography.sizes.xs,
    marginTop: Spacing.xs,
    alignSelf: 'flex-end',
  },
  messageTimeOwn: {
    color: 'rgba(0, 0, 0, 0.5)',
  },
  messageTimeOther: {
    color: Colors.mutedForeground,
  },
  // Input Styles
  messageInputContainer: {
    backgroundColor: Colors.card,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  messageInputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  messageInput: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    maxHeight: 100,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  sendButton: {
    backgroundColor: Colors.primary,
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: Spacing.xs,
  },
  sendButtonDisabled: {
    backgroundColor: Colors.muted,
  },
});

