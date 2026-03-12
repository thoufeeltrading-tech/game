import { useState, useEffect, useCallback } from 'react';
import { StarField } from '@/components/StarField';
import { LandingPage } from '@/components/LandingPage';
import { RoomModal } from '@/components/RoomModal';
import { ChatRoom } from '@/components/ChatRoom';
import type { Message, UserIdentity, ViewState } from '@/types';
import { PIXEL_NICKNAMES, PIXEL_AVATARS, PIXEL_COLORS } from '@/types';
import { 
  createRoom, 
  verifyRoomPassword, 
  getMessages, 
  subscribeToMessages,
  subscribeToDeletions,
  cleanupOldRooms 
} from '@/lib/supabase';
import './App.css';

function App() {
  const [view, setView] = useState<ViewState>('landing');
  const [showModal, setShowModal] = useState<'create' | 'join' | null>(null);
  const [roomId, setRoomId] = useState('');
  const [roomCreatedAt, setRoomCreatedAt] = useState<string | null>(null);
  const [modalError, setModalError] = useState('');
  const [userIdentity, setUserIdentity] = useState<UserIdentity | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [initialJoinRoomId, setInitialJoinRoomId] = useState<string | null>(null);

  // Generate random user identity
  const generateIdentity = useCallback((): UserIdentity => {
    const name = PIXEL_NICKNAMES[Math.floor(Math.random() * PIXEL_NICKNAMES.length)];
    const avatar = PIXEL_AVATARS[Math.floor(Math.random() * PIXEL_AVATARS.length)];
    const color = PIXEL_COLORS[Math.floor(Math.random() * PIXEL_COLORS.length)];
    return { name, avatar, color };
  }, []);

  // Initialize or restore persistent pixel identity
  useEffect(() => {
    try {
      const stored = localStorage.getItem('voidchat_user_identity');
      if (stored) {
        const parsed = JSON.parse(stored) as UserIdentity;
        if (parsed?.name && parsed?.avatar && parsed?.color) {
          setUserIdentity(parsed);
          return;
        }
      }
    } catch {
      // ignore parse errors and fall back to generating a new identity
    }

    const identity = generateIdentity();
    setUserIdentity(identity);
    localStorage.setItem('voidchat_user_identity', JSON.stringify(identity));
  }, [generateIdentity]);

  // Pre-fill room from URL (?room=XXXX) so users only type password
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const roomFromUrl = params.get('room');
      if (roomFromUrl) {
        const normalized = roomFromUrl.toUpperCase();
        setInitialJoinRoomId(normalized);
        setShowModal('join');
      }
    } catch {
      // ignore if URL parsing fails
    }
  }, []);

  // Cleanup old messages periodically
  useEffect(() => {
    const interval = setInterval(() => {
      cleanupOldRooms();
    }, 60000); // Every minute
    return () => clearInterval(interval);
  }, []);

  // Subscribe to messages when in room
  useEffect(() => {
    if (view !== 'room' || !roomId) return;

    // Load initial messages
    getMessages(roomId).then(setMessages);

    // Subscribe to new messages and updates (e.g. reactions)
    const messageSubscription = subscribeToMessages(roomId, (newMessage) => {
      setMessages((prev) => {
        const existingIndex = prev.findIndex((m) => m.id === newMessage.id);
        if (existingIndex === -1) {
          // New message
          return [...prev, newMessage];
        }
        // Updated message (e.g. reactions)
        const updated = [...prev];
        updated[existingIndex] = newMessage;
        return updated;
      });
    });

    // Subscribe to deletions
    const deletionSubscription = subscribeToDeletions(roomId, (deletedId) => {
      setMessages((prev) => prev.filter((m) => m.id !== deletedId));
    });

    return () => {
      messageSubscription.unsubscribe();
      deletionSubscription.unsubscribe();
    };
  }, [view, roomId]);

  const generateRoomId = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const handleCreateRoom = async (newRoomId: string, password: string) => {
    setModalError('');
    setIsLoading(true);

    try {
      // Generate room ID if not provided
      const finalRoomId = newRoomId || generateRoomId();
      
      const room = await createRoom(finalRoomId, password);
      
      if (room) {
        setRoomId(finalRoomId);
        setRoomCreatedAt(room.created_at);
        const identity = userIdentity ?? generateIdentity();
        setUserIdentity(identity);
        localStorage.setItem('voidchat_user_identity', JSON.stringify(identity));
        setShowModal(null);
        setView('room');
      } else {
        setModalError('Failed to create room. Try a different ID.');
      }
    } catch (error) {
      setModalError('An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinRoom = async (joinRoomId: string, password: string) => {
    setModalError('');
    setIsLoading(true);

    try {
      const room = await verifyRoomPassword(joinRoomId, password);
      
      if (room) {
        setRoomId(joinRoomId);
        setRoomCreatedAt(room.created_at);
        const identity = userIdentity ?? generateIdentity();
        setUserIdentity(identity);
        localStorage.setItem('voidchat_user_identity', JSON.stringify(identity));
        setShowModal(null);
        setView('room');
      } else {
        setModalError('Invalid Room ID or Password');
      }
    } catch (error) {
      setModalError('An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLeaveRoom = () => {
    setView('landing');
    setRoomId('');
    setRoomCreatedAt(null);
    setUserIdentity(null);
    setMessages([]);
  };

  const handleMessageReceived = useCallback((message: Message) => {
    setMessages((prev) => {
      if (prev.find((m) => m.id === message.id)) return prev;
      return [...prev, message];
    });
  }, []);

  const handleMessageDeleted = useCallback((messageId: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  }, []);

  return (
    <div className="cosmic-bg min-h-screen">
      {/* Star Field Background */}
      <StarField />

      {/* Main Content */}
      {view === 'landing' && (
        <LandingPage
          onCreateRoom={() => {
            setModalError('');
            setShowModal('create');
          }}
          onJoinRoom={() => {
            setModalError('');
            setShowModal('join');
          }}
        />
      )}

      {view === 'room' && userIdentity && (
        <ChatRoom
          roomId={roomId}
          roomCreatedAt={roomCreatedAt ?? undefined}
          userIdentity={userIdentity}
          onLeave={handleLeaveRoom}
          messages={messages}
          onMessageReceived={handleMessageReceived}
          onMessageDeleted={handleMessageDeleted}
        />
      )}

      {/* Room Modal */}
      {showModal && (
        <RoomModal
          mode={showModal}
          onClose={() => setShowModal(null)}
          onSubmit={showModal === 'create' ? handleCreateRoom : handleJoinRoom}
          error={modalError}
          initialRoomId={showModal === 'join' ? initialJoinRoomId ?? undefined : undefined}
          lockRoomId={showModal === 'join' && !!initialJoinRoomId}
        />
      )}

      {/* Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="text-center">
            <div className="text-4xl animate-bounce mb-4">🌌</div>
            <p className="font-pixel text-void-cyan text-xs animate-pulse">
              ENTERING THE VOID...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
