import { WorkspacePage } from '@/features/workspaces/workspace-page';

type WorkspaceRouteProps = {
  params: Promise<{ workspace: string }>;
};

export default async function WorkspaceRoute({ params }: WorkspaceRouteProps) {
  const { workspace } = await params;

  return <WorkspacePage id={workspace} />;
}
