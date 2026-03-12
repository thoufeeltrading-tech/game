export interface Message {
  id: string;
  room_id: string;
  content: string;
  sender_name: string;
  sender_avatar: string;
  created_at: string;
  type: 'text' | 'image' | 'object';
  image_url?: string;
  object_type?: string;
  reactions: Reaction[];
  is_hidden?: boolean;
  is_shake?: boolean;
}

export interface Reaction {
  emoji: string;
  count: number;
  users: string[];
}

export interface Room {
  id: string;
  password_hash: string;
  created_at: string;
  last_activity?: string;
}

export interface UserIdentity {
  name: string;
  avatar: string;
  color: string;
}

export interface OnlineUser {
  id: string;
  name: string;
  avatar: string;
  joined_at: string;
}

export type ViewState = 'landing' | 'room';

export type DestroyAnimation = 'pig' | 'bomb' | 'monster';

export const PIXEL_NICKNAMES = [
  'PixelFox', 'VoidGhost', 'IronBot', 'StarMage', 'RetroKnight',
  'CyberWolf', 'NeonCat', 'QuantumBird', 'GlitchBoy', 'NovaGirl',
  'DarkByte', 'LightBit', 'CosmoBot', 'LunarDroid', 'SolarPix',
  'TechWiz', 'CodeNinja', 'DataMage', 'NetRunner', 'BitLord'
];

export const PIXEL_AVATARS = [
  '🦊', '👻', '🤖', '⭐', '⚔️',
  '🐺', '😺', '🐦', '👾', '🌟',
  '💀', '💎', '🚀', '🌙', '☀️',
  '🧙', '🥷', '🔮', '💻', '👑'
];

export const PIXEL_COLORS = [
  '#06b6d4', '#ec4899', '#22c55e', '#eab308', '#ef4444',
  '#8b5cf6', '#f97316', '#14b8a6', '#f43f5e', '#3b82f6'
];

export const PIXEL_REACTIONS = {
  fire: '🔥',
  skull: '💀',
  star: '⭐',
  lightning: '⚡',
  alien: '👽',
  block: '🟫'
};

export const PIXEL_OBJECTS = {
  mushroom: '🍄',
  sword: '⚔️',
  gem: '💎',
  potion: '🧪',
  wine: '🍷',
  pizza: '🍕',
  boom: '💥',
  heart: '💖',
  coffee: '☕'
};
