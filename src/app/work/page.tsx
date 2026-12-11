import { redirect } from 'next/navigation';

import { defaultDestination } from '@/features/workspaces/policy';
import { getWorkspaceAccess } from '@/server/workspace-access';

export default async function WorkPage() {
  const { access } = await getWorkspaceAccess();

  redirect(defaultDestination(access));
}
