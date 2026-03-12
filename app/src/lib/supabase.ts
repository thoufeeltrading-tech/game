import { createClient } from '@supabase/supabase-js';
import type { Message, Room } from '@/types';

// Production Supabase credentials
const supabaseUrl = 'https://axsbylegqwcyrpncenku.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF4c2J5bGVncXdjeXJwbmNlbmt1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMzMDgxNzMsImV4cCI6MjA4ODg4NDE3M30.VUYmp-JYWgqcM00Pn24qR3ISC3AA2dxUV9EKHljaA2Y';

export const supabase = createClient(supabaseUrl, supabaseKey);

// Room operations
export async function createRoom(roomId: string, passwordHash: string): Promise<Room | null> {
  const { data, error } = await supabase
    .from('rooms')
    .insert([
      {
        id: roomId,
        password_hash: passwordHash,
        created_at: new Date().toISOString(),
        last_activity: new Date().toISOString()
      }
    ])
    .select()
    .single();

  if (error) {
    console.error('Error creating room:', error);
    return null;
  }

  return data;
}

export async function getRoom(roomId: string): Promise<Room | null> {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  if (error) {
    console.error('Error getting room:', error);
    return null;
  }

  return data;
}

export async function verifyRoomPassword(roomId: string, password: string): Promise<Room | null> {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  if (error || !data) {
    return null;
  }

  if (data.password_hash !== password) {
    return null;
  }

  return data as Room;
}

// Message operations
export async function sendMessage(message: Omit<Message, 'id' | 'created_at'>): Promise<Message | null> {
  const { data, error } = await supabase
    .from('messages')
    .insert([
      {
        ...message,
        created_at: new Date().toISOString()
      }
    ])
    .select()
    .single();

  if (error) {
    console.error('Error sending message:', error);
    return null;
  }

  return data;
}

export async function getMessages(roomId: string, limit: number = 100): Promise<Message[]> {
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('room_id', roomId)
    .gte('created_at', twentyFourHoursAgo)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) {
    console.error('Error getting messages:', error);
    return [];
  }

  return data || [];
}

export async function deleteMessage(messageId: string): Promise<boolean> {
  const { error } = await supabase
    .from('messages')
    .delete()
    .eq('id', messageId);

  if (error) {
    console.error('Error deleting message:', error);
    return false;
  }

  return true;
}

export async function addReaction(messageId: string, emoji: string, userName: string): Promise<boolean> {
  const { data: message } = await supabase
    .from('messages')
    .select('reactions')
    .eq('id', messageId)
    .single();

  if (!message) return false;

  const reactions = message.reactions || [];
  const existingReaction = reactions.find((r: any) => r.emoji === emoji);

  if (existingReaction) {
    if (existingReaction.users.includes(userName)) {
      existingReaction.users = existingReaction.users.filter((u: string) => u !== userName);
      existingReaction.count = existingReaction.users.length;
      if (existingReaction.count === 0) {
        const index = reactions.indexOf(existingReaction);
        reactions.splice(index, 1);
      }
    } else {
      existingReaction.users.push(userName);
      existingReaction.count = existingReaction.users.length;
    }
  } else {
    reactions.push({
      emoji,
      count: 1,
      users: [userName]
    });
  }

  const { error } = await supabase
    .from('messages')
    .update({ reactions })
    .eq('id', messageId);

  if (error) {
    console.error('Error adding reaction:', error);
    return false;
  }

  return true;
}

// Realtime subscription (new messages + updates like reactions)
export function subscribeToMessages(roomId: string, callback: (message: Message) => void) {
  return supabase
    .channel(`room:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'messages',
        filter: `room_id=eq.${roomId}`
      },
      (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          callback(payload.new as Message);
        }
      }
    )
    .subscribe();
}

export function subscribeToDeletions(roomId: string, callback: (messageId: string) => void) {
  return supabase
    .channel(`room-deletions:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'messages'
      },
      (payload) => {
        callback(payload.old.id);
      }
    )
    .subscribe();
}

// Image upload
export async function uploadImage(file: File, roomId: string): Promise<string | null> {
  const fileExt = file.name.split('.').pop();
  const fileName = `${roomId}/${Date.now()}.${fileExt}`;

  const { error: uploadError } = await supabase
    .storage
    .from('chat-images')
    .upload(fileName, file);

  if (uploadError) {
    console.error('Error uploading image:', uploadError);
    return null;
  }

  const { data } = supabase
    .storage
    .from('chat-images')
    .getPublicUrl(fileName);

  return data.publicUrl;
}

// Cleanup old messages (kept for safety if rooms cascade is not enabled)
export async function cleanupOldMessages(): Promise<void> {
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  
  const { error } = await supabase
    .from('messages')
    .delete()
    .lt('created_at', twentyFourHoursAgo);

  if (error) {
    console.error('Error cleaning up old messages:', error);
  }
}

// Cleanup old rooms (and cascade delete their messages)
export async function cleanupOldRooms(): Promise<void> {
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { error } = await supabase
    .from('rooms')
    .delete()
    .lt('created_at', twentyFourHoursAgo);

  if (error) {
    console.error('Error cleaning up old rooms:', error);
  }
}
