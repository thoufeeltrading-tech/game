import { useState, useRef, useEffect } from 'react';
import { 
  Send, Image, LogOut, Users, Clock, 
  Hammer, Bomb, Ghost, Flame, Share2
} from 'lucide-react';
import type { Message, UserIdentity, DestroyAnimation } from '@/types';
import { PIXEL_OBJECTS } from '@/types';
import { sendMessage, deleteMessage, addReaction, uploadImage, supabase } from '@/lib/supabase';

interface ChatRoomProps {
  roomId: string;
  roomCreatedAt?: string;
  userIdentity: UserIdentity;
  onLeave: () => void;
  messages: Message[];
  onMessageReceived: (message: Message) => void;
  onMessageDeleted: (messageId: string) => void;
}

export function ChatRoom({ 
  roomId, 
  roomCreatedAt,
  userIdentity, 
  onLeave, 
  messages, 
  onMessageReceived,
  onMessageDeleted 
}: ChatRoomProps) {
  const [inputValue, setInputValue] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [destroyAnimation, setDestroyAnimation] = useState<{ type: DestroyAnimation; messageId: string } | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const prevMessagesRef = useRef<Message[]>(messages);
  const destroyChannelRef = useRef<any | null>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Simple retro "beep" for notifications
  const playBeep = (frequency: number = 800, durationMs: number = 120) => {
    try {
      if (!('AudioContext' in window || 'webkitAudioContext' in window)) return;
      const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current!;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'square';
      oscillator.frequency.value = frequency;
      gain.gain.value = 0.12;
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;
      oscillator.start(now);
      oscillator.stop(now + durationMs / 1000);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
    } catch {
      // Ignore audio errors in older browsers
    }
  };

  // Play a soft beep when a new message from others arrives
  useEffect(() => {
    if (messages.length > prevMessagesRef.current.length) {
      const last = messages[messages.length - 1];
      if (last && last.sender_name !== userIdentity.name) {
        playBeep(1100, 140);
      }
    }
    prevMessagesRef.current = messages;
  }, [messages, userIdentity.name]);

  // Realtime destroy animation channel so both sides see the effect
  useEffect(() => {
    const channel = supabase
      .channel(`destroy:${roomId}`)
      .on('broadcast', { event: 'destroy' }, (payload) => {
        const body = payload.payload as { type: DestroyAnimation; messageId: string };
        setDestroyAnimation({ type: body.type, messageId: body.messageId });
        // Clear after animation duration
        setTimeout(() => {
          setDestroyAnimation((current) =>
            current && current.messageId === body.messageId ? null : current
          );
        }, 2000);
      })
      .subscribe();

    destroyChannelRef.current = channel;

    return () => {
      if (destroyChannelRef.current) {
        destroyChannelRef.current.unsubscribe();
        destroyChannelRef.current = null;
      }
    };
  }, [roomId]);

  const handleShareRoom = () => {
    try {
      const url = `${window.location.origin}${window.location.pathname}?room=${roomId}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(url);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 1800);
      }
    } catch {
      // best-effort only
    }
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const isHidden = inputValue.startsWith('/hidden ');
    const isShake = inputValue.startsWith('/shake ');
    
    let content = inputValue;
    if (isHidden) content = content.slice(8);
    if (isShake) content = content.slice(7);

    const message: Omit<Message, 'id' | 'created_at'> = {
      room_id: roomId,
      content,
      sender_name: userIdentity.name,
      sender_avatar: userIdentity.avatar,
      type: 'text',
      reactions: [],
      is_hidden: isHidden,
      is_shake: isShake
    };

    const sentMessage = await sendMessage(message);
    if (sentMessage) {
      onMessageReceived(sentMessage);
      setInputValue('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const imageUrl = await uploadImage(file, roomId);
    
    if (imageUrl) {
      const message: Omit<Message, 'id' | 'created_at'> = {
        room_id: roomId,
        content: 'Shared an image',
        sender_name: userIdentity.name,
        sender_avatar: userIdentity.avatar,
        type: 'image',
        image_url: imageUrl,
        reactions: []
      };

      const sentMessage = await sendMessage(message);
      if (sentMessage) {
        onMessageReceived(sentMessage);
      }
    }
    
    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleReaction = async (messageId: string, emoji: string) => {
    await addReaction(messageId, emoji, userIdentity.name);
  };

  const handleDestroyMessage = async (messageId: string, type: DestroyAnimation) => {
    // Play a lower-pitch "destruction" beep
    playBeep(type === 'bomb' ? 400 : type === 'monster' ? 500 : 350, 160);
    // Show animation immediately for the local user
    setDestroyAnimation({ type, messageId });
    // Broadcast destroy event so all clients see the animation
    if (destroyChannelRef.current) {
      destroyChannelRef.current.send({
        type: 'broadcast',
        event: 'destroy',
        payload: { type, messageId },
      });
    }

    // Wait for animation, then actually delete
    setTimeout(async () => {
      await deleteMessage(messageId);
      onMessageDeleted(messageId);
    }, 2000);
  };

  const sendPixelObject = async (objectType: string) => {
    const message: Omit<Message, 'id' | 'created_at'> = {
      room_id: roomId,
      content: '',
      sender_name: userIdentity.name,
      sender_avatar: userIdentity.avatar,
      type: 'object',
      object_type: objectType,
      reactions: []
    };

    const sentMessage = await sendMessage(message);
    if (sentMessage) {
      onMessageReceived(sentMessage);
    }
  };

  // Calculate time remaining for 24h timer
  const getTimeRemaining = () => {
    const baseTime = roomCreatedAt
      ? new Date(roomCreatedAt).getTime()
      : messages[0]
      ? new Date(messages[0].created_at).getTime()
      : null;

    if (!baseTime) return 100;
    
    const now = Date.now();
    const elapsed = now - baseTime;
    const total = 24 * 60 * 60 * 1000;
    const remaining = Math.max(0, total - elapsed);
    return (remaining / total) * 100;
  };

  const timeRemaining = getTimeRemaining();

  return (
    <div className="min-h-screen flex flex-col relative z-10">
      {/* Destroy Animation Overlay */}
      {destroyAnimation && (
        <DestroyAnimationOverlay 
          type={destroyAnimation.type} 
          onComplete={() => setDestroyAnimation(null)} 
        />
      )}

      {/* Header */}
      <header className="terminal border-b-0 rounded-b-none">
        <div className="terminal-header flex justify-between items-center">
          <div className="flex items-center gap-4">
            <span className="font-pixel text-xs text-white">
              ROOM: <span className="text-void-cyan">{roomId}</span>
            </span>
            <span className="font-pixel text-[10px] text-void-green flex items-center gap-1">
              <Users className="w-3 h-3" />
              LIVE
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleShareRoom}
              className="text-void-cyan hover:text-void-cyan/80 transition-colors"
              title="Copy room link"
            >
              <Share2 className="w-4 h-4" />
            </button>
            {linkCopied && (
              <span className="font-pixel text-[9px] text-void-green bg-black/70 px-2 py-1 rounded border border-void-green/60">
                LINK COPIED
              </span>
            )}
            <button
              onClick={onLeave}
              className="text-void-red hover:text-void-red/80 transition-colors"
              title="Leave room"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Memory Timer */}
        <div className="px-4 py-2 bg-void-dark/50">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="w-3 h-3 text-void-yellow" />
            <span className="font-pixel text-[10px] text-void-yellow">
              VOID MEMORY TIMER
            </span>
          </div>
          <div className="h-2 bg-void-dark rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-void-green via-void-yellow to-void-red transition-all duration-1000"
              style={{ width: `${timeRemaining}%` }}
            />
          </div>
        </div>
      </header>

      {/* Messages */}
      <div 
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-3"
      >
        {messages.length === 0 ? (
          <div className="text-center py-12">
            <p className="font-pixel text-xs text-void-cyan/40">
              THE VOID IS EMPTY...
            </p>
            <p className="text-void-cyan/30 text-sm mt-2">
              Be the first to send a message!
            </p>
          </div>
        ) : (
          messages.map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              isOwn={message.sender_name === userIdentity.name}
              onReaction={handleReaction}
              onDestroy={handleDestroyMessage}
              destroyType={
                destroyAnimation && destroyAnimation.messageId === message.id
                  ? destroyAnimation.type
                  : null
              }
            />
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="terminal border-t-0 rounded-t-none p-4">
        {/* Pixel Objects */}
        <div className="flex gap-2 mb-3">
          {Object.entries(PIXEL_OBJECTS).map(([key, emoji]) => (
            <button
              key={key}
              onClick={() => sendPixelObject(key)}
              className="p-2 border border-void-cyan/30 rounded hover:bg-void-cyan/10 transition-colors"
              title={`Send ${key}`}
            >
              <span className="text-xl pixel-emoji">{emoji}</span>
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                setIsTyping(e.target.value.length > 0);
              }}
              onKeyPress={handleKeyPress}
              placeholder="Type /hidden or /shake for effects..."
              className="w-full px-4 py-3 pixel-input rounded text-sm font-mono"
            />
          </div>
          
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
          
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="px-4 py-3 border-2 border-void-purple text-void-purple rounded hover:bg-void-purple/10 transition-colors disabled:opacity-50"
          >
            <Image className="w-5 h-5" />
          </button>
          
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim()}
            className="px-4 py-3 border-2 border-void-cyan bg-void-cyan/10 text-void-cyan rounded hover:shadow-glow hover:bg-void-cyan/20 transition-all disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>

        {/* Typing + Commands */}
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isTyping && (
              <div className="typing-indicator">
                <span />
                <span />
                <span />
              </div>
            )}
          </div>
          <div className="text-[10px] text-void-cyan/40 font-mono text-right">
            Commands: /hidden message | /shake message
          </div>
        </div>
      </div>
    </div>
  );
}

// Message Item Component
interface MessageItemProps {
  message: Message;
  isOwn: boolean;
  onReaction: (messageId: string, emoji: string) => void;
  onDestroy: (messageId: string, type: DestroyAnimation) => void;
  destroyType?: DestroyAnimation | null;
}

function MessageItem({ message, isOwn, onReaction, onDestroy, destroyType }: MessageItemProps) {
  const [revealed, setRevealed] = useState(false);
  const [showDestroyMenu, setShowDestroyMenu] = useState(false);
  const [burstEmoji, setBurstEmoji] = useState<string | null>(null);

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  const handleReactionClick = (emoji: string) => {
    setBurstEmoji(emoji);
    onReaction(message.id, emoji);
    setTimeout(() => setBurstEmoji(null), 600);
  };

  const isObjectMessage = message.type === 'object' && message.object_type;

  return (
    <div 
      className={`message group relative p-3 rounded border ${
        isObjectMessage
          ? 'border-transparent bg-transparent mx-auto'
          : isOwn 
          ? 'border-void-cyan/50 bg-black/70 ml-8' 
          : 'border-void-purple/50 bg-[#050b12] mr-8'
      } ${message.is_shake ? 'shake-message' : ''} ${
        destroyType === 'bomb'
          ? 'message-destroy-bomb'
          : destroyType === 'monster'
          ? 'message-destroy-monster'
          : destroyType === 'pig'
          ? 'message-destroy-pig'
          : ''
      }`}
    >
      {/* Header (always show username, even for emoji-only messages) */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg pixel-emoji">{message.sender_avatar}</span>
        <span className="font-pixel text-xs text-void-cyan">
          {message.sender_name}
        </span>
        <span className="text-void-cyan/40 text-xs font-mono ml-auto">
          {formatTime(message.created_at)}
        </span>
      </div>

      {/* Content */}
      <div className={`${message.is_hidden && !revealed ? 'hidden-message' : ''}`}>
        {message.type === 'image' && message.image_url ? (
          <img 
            src={message.image_url} 
            alt="Shared" 
            className="max-w-full rounded border border-void-cyan/30 pixel-icon"
          />
        ) : message.type === 'object' && message.object_type ? (
          <div className="flex items-center justify-center py-1">
            <span className="object-message-big">
              {PIXEL_OBJECTS[message.object_type as keyof typeof PIXEL_OBJECTS]}
            </span>
          </div>
        ) : (
          <p className="text-white/90 font-mono text-sm whitespace-pre-wrap emoji-beat">
            {message.content}
          </p>
        )}
      </div>

      {message.is_hidden && !revealed && (
        <div 
          className="absolute inset-0 flex items-center justify-center cursor-pointer"
          onClick={() => setRevealed(true)}
        >
          <span className="text-void-cyan/60 text-xs font-pixel">[CLICK TO REVEAL]</span>
        </div>
      )}

      {/* Reactions */}
      <div className="flex items-center gap-1 mt-2 flex-wrap">
        {message.reactions?.map((reaction) => (
          <button
            key={reaction.emoji}
            onClick={() => handleReactionClick(reaction.emoji)}
            className="px-2 py-1 bg-void-dark rounded text-xs flex items-center gap-1 hover:bg-void-dark/80 transition-colors"
          >
            <span className="pixel-emoji">{reaction.emoji}</span>
            <span className="text-void-cyan/60">{reaction.count}</span>
          </button>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
        {/* Reaction Button */}
        <div className="relative">
          <button
            className="p-1 text-void-cyan/60 hover:text-void-cyan transition-colors"
            title="Add reaction"
          >
            <Flame className="w-4 h-4" />
          </button>
          {/* Reaction Picker */}
          <div className="absolute bottom-full right-0 mb-1 hidden group-hover:block">
            <div className="flex gap-1 p-2 bg-void-dark border border-void-cyan/30 rounded">
              {['🔥', '💀', '⭐', '⚡', '👽', '🟫'].map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => handleReactionClick(emoji)}
                  className="p-1 hover:bg-void-cyan/20 rounded transition-colors"
                >
                  <span className="pixel-emoji">{emoji}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Destroy Button */}
        <div className="relative">
          <button
            onClick={() => setShowDestroyMenu(!showDestroyMenu)}
            className="p-1 text-void-red/60 hover:text-void-red transition-colors"
            title="Destroy message"
          >
            <Hammer className="w-4 h-4" />
          </button>
          
          {showDestroyMenu && (
            <div className="absolute bottom-full right-0 mb-1 z-10">
              <div className="flex gap-1 p-2 bg-void-dark border border-void-red/30 rounded">
                <button
                  onClick={() => {
                    onDestroy(message.id, 'pig');
                    setShowDestroyMenu(false);
                  }}
                  className="p-2 hover:bg-void-red/20 rounded transition-colors"
                  title="Hammer Pig"
                >
                  <Hammer className="w-4 h-4 text-void-red" />
                </button>
                <button
                  onClick={() => {
                    onDestroy(message.id, 'bomb');
                    setShowDestroyMenu(false);
                  }}
                  className="p-2 hover:bg-void-red/20 rounded transition-colors"
                  title="Bomb"
                >
                  <Bomb className="w-4 h-4 text-void-red" />
                </button>
                <button
                  onClick={() => {
                    onDestroy(message.id, 'monster');
                    setShowDestroyMenu(false);
                  }}
                  className="p-2 hover:bg-void-red/20 rounded transition-colors"
                  title="Monster"
                >
                  <Ghost className="w-4 h-4 text-void-red" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {burstEmoji && (
        <div className="reaction-burst">
          <span>{burstEmoji}</span>
        </div>
      )}
    </div>
  );
}

// Destroy Animation Overlay
interface DestroyAnimationOverlayProps {
  type: DestroyAnimation;
  onComplete: () => void;
}

function DestroyAnimationOverlay({ type, onComplete }: DestroyAnimationOverlayProps) {
  useEffect(() => {
    const timer = setTimeout(onComplete, 2000);
    return () => clearTimeout(timer);
  }, [onComplete]);

  if (type === 'pig') {
    return (
      <div className="fixed inset-0 pointer-events-none z-50 flex items-end pb-32">
        <div className="pig-runner">
          <div className="flex items-center gap-2">
            <span className="text-4xl">🐷</span>
            <Hammer className="w-8 h-8 text-void-red animate-bonk" />
          </div>
          <div className="text-void-red font-pixel text-xs mt-1">BONK!</div>
        </div>
      </div>
    );
  }

  if (type === 'bomb') {
    return (
      <div className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center">
        <div className="bomb-effect">
          <div className="text-8xl">💣</div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-32 h-32 bg-void-red/50 rounded-full animate-explode" />
          </div>
          <div className="text-void-red font-pixel text-2xl mt-4 text-center">BOOM!</div>
        </div>
      </div>
    );
  }

  if (type === 'monster') {
    return (
      <div className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-8xl monster-chomp">👾</div>
          <div className="text-void-green font-pixel text-xl mt-4">NOM NOM NOM!</div>
        </div>
      </div>
    );
  }

  return null;
}
