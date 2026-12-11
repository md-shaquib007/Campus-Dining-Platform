import { useQuery } from '@tanstack/react-query';
import { diningHallApi } from '@/api';
import { useAuth } from '@/contexts/AuthContext';

export function useDiningHall() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['dining-hall', 'me'],
    queryFn: () => diningHallApi.getMyHall().then((r) => r.data.data),
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });
}
