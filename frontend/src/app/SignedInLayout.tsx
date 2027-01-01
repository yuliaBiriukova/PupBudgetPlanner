import { useQuery } from '@tanstack/react-query';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { currentUserQuery, useSignOut, type AuthLocationState } from '../features/auth/authApi';
import type { AccountsLocationState } from '../features/accounts/AccountsPage';
import { familyQuery } from '../features/family/familyApi';
import { Guide } from '../features/guide/Guide';
import { useEndGuide } from '../features/guide/guideApi';
import { afterPopupsClose } from '../shared/ui/popupHistory';
import { AppLayout } from './shell/AppLayout';
import type { ShellUser } from './shell/sections';
import { StartupScreen } from './StartupScreen';

/**
 * The app for a signed-in person. While the API says who that is (at night it may be waking up) a start-up
 * screen shows; nobody signed in goes to the sign-in page and comes back here afterwards. A new person gets the
 * onboarding guide over the app, once (F-041).
 */
export function SignedInLayout() {
  const { data: user, isPending, isError, refetch } = useQuery(currentUserQuery);
  const location = useLocation();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const endGuide = useEndGuide();
  const showGuide = Boolean(user?.showGuide) && endGuide.isIdle;
  // The guide has one more page for someone in a family, so it waits for the answer
  const family = useQuery({ ...familyQuery, enabled: showGuide });

  if (isPending || (showGuide && family.isPending)) return <StartupScreen />;
  if (isError) {
    return (
      <StartupScreen
        failed
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (!user) {
    const state: AuthLocationState = { from: `${location.pathname}${location.search}` };
    return <Navigate to="/sign-in" replace state={state} />;
  }

  const shellUser: ShellUser = {
    name: user.displayName,
    email: user.email,
    isAdmin: user.isAdmin,
  };
  const addAccount: AccountsLocationState = { addAccount: true };

  return (
    <>
      <AppLayout
        user={shellUser}
        inert={showGuide}
        onSignOut={() => {
          signOut.mutate();
        }}
      />
      {showGuide && (
        <Guide
          user={shellUser}
          inFamily={Boolean(family.data)}
          onEnd={() => {
            endGuide.mutate();
          }}
          onAddAccount={() => {
            // Once the guide's own history step is gone, so Back from Accounts goes to the page before it
            afterPopupsClose(() => {
              void navigate('/accounts', { state: addAccount });
            });
            endGuide.mutate();
          }}
        />
      )}
    </>
  );
}
