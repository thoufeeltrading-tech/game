import { useEffect, useState } from 'react';
import { X, Lock, Hash, ArrowRight } from 'lucide-react';

interface RoomModalProps {
  mode: 'create' | 'join';
  onClose: () => void;
  onSubmit: (roomId: string, password: string) => void;
  error?: string;
  initialRoomId?: string;
  lockRoomId?: boolean;
}

export function RoomModal({ mode, onClose, onSubmit, error, initialRoomId, lockRoomId }: RoomModalProps) {
  const [roomId, setRoomId] = useState(initialRoomId || '');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId.trim() || !password.trim()) return;
    
    setIsLoading(true);
    await onSubmit(roomId.trim().toUpperCase(), password.trim());
    setIsLoading(false);
  };

  const generateRoomId = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setRoomId(result);
  };

  // Auto-generate room ID when creating a room so users don't have to
  useEffect(() => {
    if (mode === 'create' && !roomId) {
      generateRoomId();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md terminal rounded-lg overflow-hidden animate-message-appear">
        {/* Header */}
        <div className="terminal-header flex justify-between items-center">
          <span className="font-pixel text-xs text-white">
            {mode === 'create' ? 'CREATE VOID' : 'ENTER VOID'}
          </span>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Room ID */}
            <div>
              <label className="block font-pixel text-xs text-void-cyan mb-2">
                ROOM ID
              </label>
              <div className="relative">
                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-void-cyan/50" />
                <input
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                  placeholder={mode === 'create' ? 'AUTO-GENERATED' : 'ENTER ROOM ID'}
                  readOnly={mode === 'create' || !!lockRoomId}
                  className="w-full pl-10 pr-4 py-3 pixel-input rounded text-sm font-mono tracking-wider"
                  maxLength={10}
                />
                {mode === 'create' && (
                  <button
                    type="button"
                    onClick={generateRoomId}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1 text-xs font-pixel bg-void-cyan/20 text-void-cyan rounded hover:bg-void-cyan/30 transition-colors"
                  >
                    GEN
                  </button>
                )}
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block font-pixel text-xs text-void-pink mb-2">
                PASSWORD
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-void-pink/50" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="ENTER PASSWORD"
                  className="w-full pl-10 pr-4 py-3 pixel-input rounded text-sm font-mono"
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="p-3 bg-void-red/20 border border-void-red/50 rounded">
                <p className="text-void-red text-xs font-mono">{error}</p>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading || !roomId.trim() || !password.trim()}
              className="w-full py-4 border-2 border-void-cyan bg-void-cyan/10 text-void-cyan font-pixel text-xs rounded-lg transition-all duration-300 hover:shadow-glow hover:bg-void-cyan/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <span className="animate-pulse">PROCESSING...</span>
              ) : (
                <>
                  {mode === 'create' ? 'CREATE VOID' : 'ENTER VOID'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Info */}
          <div className="mt-4 text-center">
            <p className="text-void-cyan/40 text-xs font-mono">
              {mode === 'create' 
                ? 'Room will be permanent. Remember your password!' 
                : 'Enter the Room ID and password to join'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
