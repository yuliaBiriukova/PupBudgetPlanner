import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../shared/api/client';
import { currentUserQuery } from '../auth/authApi';

/**
 * Ends the onboarding guide for good, on every device (F-041). The guide closes at once, whatever the server says; if
 * it can't be told, the guide comes back the next time the app opens.
 */
export function useEndGuide() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      // Right after signing up the person is being asked for again, for an antiforgery token of their own
      if (queryClient.isFetching({ queryKey: currentUserQuery.queryKey }) > 0)
        await queryClient.query({ ...currentUserQuery, staleTime: 0 });
      const { response } = await apiClient.POST('/api/me/guide/end');
      if (!response.ok) throw new Error(`Ending the guide failed: ${String(response.status)}`);
    },
    retry: 2,
    onSuccess: () => {
      queryClient.setQueryData(currentUserQuery.queryKey, (user) =>
        user ? { ...user, showGuide: false } : user,
      );
    },
  });
}
