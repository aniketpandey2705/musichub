import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

export function ProfileButton({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);

  const initial = user?.name?.charAt(0) || user?.username?.charAt(0) || user?.email?.charAt(0)?.toUpperCase() || 'U';
  const avatarUrl = user?.avatar_url;

  return (
    <div className={`relative z-40 ${className}`} style={{ WebkitAppRegion: 'no-drag' } as any}>
      <button 
        onClick={() => navigate('/settings')}
        className="group relative w-10 h-10 rounded-full bg-gradient-to-br from-accent to-[#ff7e95] text-white flex items-center justify-center text-[15px] font-bold uppercase shadow-sm border border-glass-border hover:border-glass-border-strong hover:scale-105 hover:shadow-md transition-all duration-300 btn-press overflow-hidden"
        title="Profile & Settings"
      >
        {avatarUrl ? (
          <img 
            src={avatarUrl} 
            alt={user?.name || user?.username || 'Profile'} 
            className="w-full h-full object-cover" 
          />
        ) : (
          <span>{initial}</span>
        )}
      </button>
    </div>
  );
}
