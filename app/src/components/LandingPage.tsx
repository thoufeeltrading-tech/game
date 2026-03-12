import { useState } from 'react';
import { Sparkles, Plus, LogIn } from 'lucide-react';

interface LandingPageProps {
  onCreateRoom: () => void;
  onJoinRoom: () => void;
}

export function LandingPage({ onCreateRoom, onJoinRoom }: LandingPageProps) {
  const [showOptions, setShowOptions] = useState(false);
  const [buttonHovered, setButtonHovered] = useState(false);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative z-10 px-4">
      {/* Title */}
      <div className="text-center mb-12">
        <h1 className="font-pixel text-2xl sm:text-3xl md:text-4xl bg-gradient-to-r from-void-green via-void-cyan to-void-pink bg-clip-text text-transparent mb-4 text-glow">
          RETRO VOID CHAT
        </h1>
        <p className="text-void-cyan/70 text-sm font-mono tracking-wider">
          Pixel Arcade Messenger
        </p>
      </div>

      {/* Main Button */}
      {!showOptions ? (
        <button
          onClick={() => setShowOptions(true)}
          onMouseEnter={() => setButtonHovered(true)}
          onMouseLeave={() => setButtonHovered(false)}
          className="relative group"
        >
          {/* Glow effect */}
          <div className={`absolute inset-0 bg-void-cyan/20 rounded-lg blur-xl transition-all duration-500 ${
            buttonHovered ? 'scale-150 opacity-100' : 'scale-100 opacity-50'
          }`} />
          
          {/* Button */}
          <div className="relative px-12 py-6 border-2 border-void-cyan bg-gradient-to-r from-void-black via-slate-900 to-void-black backdrop-blur-sm rounded-lg transition-all duration-300 group-hover:shadow-glow group-hover:bg-void-cyan/10">
            <span className="font-pixel text-void-cyan text-sm sm:text-base flex items-center gap-3">
              <Sparkles className={`w-5 h-5 transition-all duration-300 ${
                buttonHovered ? 'animate-pulse text-glow' : ''
              }`} />
              ENTER THE VOID
              <Sparkles className={`w-5 h-5 transition-all duration-300 ${
                buttonHovered ? 'animate-pulse text-glow' : ''
              }`} />
            </span>
          </div>

          {/* Floating particles */}
          {buttonHovered && (
            <>
              <div className="absolute -top-2 -left-2 w-2 h-2 bg-void-cyan rounded-full animate-float" />
              <div className="absolute -bottom-2 -right-2 w-2 h-2 bg-void-pink rounded-full animate-float" style={{ animationDelay: '0.5s' }} />
              <div className="absolute -top-2 -right-2 w-1.5 h-1.5 bg-void-green rounded-full animate-float" style={{ animationDelay: '1s' }} />
            </>
          )}
        </button>
      ) : (
        <div className="flex flex-col sm:flex-row gap-4 animate-message-appear">
          {/* Create Room Button */}
          <button
            onClick={onCreateRoom}
            className="group relative px-8 py-4 border-2 border-void-green bg-void-black/80 backdrop-blur-sm rounded-lg transition-all duration-300 hover:shadow-glow-green hover:bg-void-green/10"
          >
            <span className="font-pixel text-void-green text-xs sm:text-sm flex items-center gap-2">
              <Plus className="w-4 h-4" />
              CREATE ROOM
            </span>
          </button>

          {/* Join Room Button */}
          <button
            onClick={onJoinRoom}
            className="group relative px-8 py-4 border-2 border-void-pink bg-void-black/80 backdrop-blur-sm rounded-lg transition-all duration-300 hover:shadow-glow-pink hover:bg-void-pink/10"
          >
            <span className="font-pixel text-void-pink text-xs sm:text-sm flex items-center gap-2">
              <LogIn className="w-4 h-4" />
              JOIN ROOM
            </span>
          </button>
        </div>
      )}

      {/* Footer info */}
      <div className="absolute bottom-8 text-center">
        <p className="text-void-cyan/40 text-xs font-mono">
          No login required • Messages vanish in 24h
        </p>
      </div>

      {/* Decorative elements */}
      <div className="absolute top-1/4 left-1/4 w-1 h-1 bg-void-cyan rounded-full animate-twinkle" />
      <div className="absolute top-1/3 right-1/3 w-1.5 h-1.5 bg-void-pink rounded-full animate-twinkle" style={{ animationDelay: '1s' }} />
      <div className="absolute bottom-1/3 left-1/3 w-1 h-1 bg-void-green rounded-full animate-twinkle" style={{ animationDelay: '2s' }} />
    </div>
  );
}
