import { useQuery } from '@tanstack/react-query';
import { notificationApi } from '@/api';
import { useAuth } from '@/contexts/AuthContext';

export function useUnreadNotifications() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationApi.getUnreadCount().then((r) => r.data.data?.count ?? 0),
    enabled: isAuthenticated,
    refetchInterval: 30000,
  });
}
