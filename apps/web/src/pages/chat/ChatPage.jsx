import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiClient } from '../../services/api.client';
import { useAuthStore } from '../../store/auth.store';
import { timeAgo } from '@kaamsetu/shared-utils';

export default function ChatPage() {
  const { user } = useAuthStore();
  const { data: rooms, isLoading } = useQuery({
    queryKey:['chat-rooms'],
    queryFn: async () => { const r = await apiClient.get('/users/me/chat-rooms').catch(()=>({ data:{ data:[] }})); return r.data.data; },
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-4 pt-12 pb-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">Messages</h1>
      </div>
      <div className="pb-20">
        {isLoading && Array.from({length:5}).map((_,i) => <div key={i} className="mx-4 mt-3 bg-white rounded-2xl h-16 animate-pulse" />)}
        {!isLoading && (!rooms?.length) && (
          <div className="text-center py-16 text-gray-400">
            <p className="text-5xl mb-4">💬</p>
            <p className="font-semibold">No conversations yet</p>
            <p className="text-sm mt-1">Messages with employers/workers appear here</p>
          </div>
        )}
        {rooms?.map(room => (
          <Link key={room.id} to={`/chat/${room.id}`} className="flex items-center gap-3 bg-white border-b border-gray-100 px-4 py-4 hover:bg-gray-50">
            <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center text-xl flex-shrink-0">👤</div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-900 truncate">{room.other_user_name || 'Chat'}</p>
              <p className="text-sm text-gray-500 truncate">{room.last_message || 'Start conversation'}</p>
            </div>
            <div className="text-right flex-shrink-0">
              {room.updated_at && <p className="text-xs text-gray-400">{timeAgo(room.updated_at)}</p>}
              {room.unread_count > 0 && <span className="bg-orange-500 text-white text-xs rounded-full px-1.5 py-0.5 mt-1 block text-center">{room.unread_count}</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
