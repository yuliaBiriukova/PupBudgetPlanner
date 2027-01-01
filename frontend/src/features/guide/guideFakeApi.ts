import type { MockRoutes } from '../../test/mockRoutes';
import { EMPTY } from '../accounts/accountsTestData';
import type { CurrentUser } from '../auth/authApi';
import { notPlannedMonth } from '../budget/budgetTestData';
import { DEFAULT_CATEGORIES } from '../categories/categoriesTestData';
import { membersFamily, OLENA_ID } from '../family/familyTestData';
import { NO_TAXES } from '../taxes/taxesTestData';
import { fakePage, fakeSummary } from '../transactions/transactionsFakeApi';

/** Someone who has just signed up: nothing added yet, and the guide not ended. */
export const NEW_PERSON: CurrentUser = {
  id: OLENA_ID,
  displayName: 'Olena',
  email: 'olena@example.com',
  isAdmin: false,
  showGuide: true,
};

/** The API for a new person, for stories. */
export function guideFakeApi({
  inFamily = false,
  isAdmin = false,
}: { inFamily?: boolean; isAdmin?: boolean } = {}): MockRoutes {
  return {
    '/api/health': { json: { status: 'Healthy' } },
    '/api/auth/me': { json: { ...NEW_PERSON, isAdmin } },
    'POST /api/me/guide/end': { status: 204 },
    '/api/family': inFamily ? { json: membersFamily() } : { status: 204 },
    '/api/accounts': { json: EMPTY },
    '/api/accounts/total': {
      json: {
        currency: 'UAH',
        total: 0,
        ratesDate: null,
        status: 'Current',
        rates: [],
        inJars: 0,
      },
    },
    '/api/budget': (_, query) => ({ json: notPlannedMonth(query.get('month') ?? '', null) }),
    '/api/categories': { json: DEFAULT_CATEGORIES },
    '/api/jars': { json: [] },
    '/api/taxes': { json: NO_TAXES },
    '/api/transactions': (_, query) => ({ json: fakePage([], query) }),
    '/api/transactions/summary': (_, query) => ({ json: fakeSummary([], query) }),
    '/api/transactions/suggestions': {
      json: { lastAccounts: [], lastTransfer: null, lastCategories: [], mostUsed: [] },
    },
  };
}
