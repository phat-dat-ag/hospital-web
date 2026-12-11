import 'server-only';

import { authorizedRead } from '@/features/outpatient/access';
import { adminRoutes, gateway } from '@/server/gateway';

import { accountPage, type AccountSearch } from './contracts';

export const initialSearch: AccountSearch = {
  isActivated: false,
  field: 'usernamePattern',
  text: '',
  page: 0,
};

export function accountList(bearer: string, search: AccountSearch) {
  const query = new URLSearchParams({
    isActivated: String(search.isActivated),
    page: String(search.page),
    size: '10',
    [search.field]: search.text,
  });

  return gateway(adminRoutes.accounts, accountPage, { bearer, query });
}

export function initialAccounts() {
  return authorizedRead('accounts', (bearer) =>
    accountList(bearer, initialSearch),
  );
}
