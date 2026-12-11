import Link from 'next/link';
import type { ReactNode } from 'react';

import { signOut } from '@/features/auth/actions';
import {
  workspacePath,
  workspaces,
  type WorkspaceId,
} from '@/features/workspaces/policy';

type Section = { id: string; title: string };

type WorkspaceShellProps = {
  title: string;
  currentPage: 'account' | 'access-denied' | 'workspace';
  activeWorkspaceId?: WorkspaceId;
  allowed: WorkspaceId[];
  sections?: Section[];
  children: ReactNode;
};

export function WorkspaceShell({
  title,
  currentPage,
  activeWorkspaceId,
  allowed,
  sections = [],
  children,
}: WorkspaceShellProps) {
  return (
    <>
      <header className="top-bar">
        <div className="site-width top-bar-inner">
          <Link className="brand" href="/">
            Hệ thống bệnh viện
          </Link>

          <div className="account-nav">
            <a
              href="/account"
              aria-current={currentPage === 'account' ? 'page' : undefined}
            >
              Tài khoản
            </a>

            <form action={signOut}>
              <button className="secondary">Đăng xuất</button>
            </form>
          </div>
        </div>
      </header>

      <div className="site-width shell">
        {(allowed.length > 0 || sections.length > 0) && (
          <aside className="sidebar">
            {allowed.length > 0 && (
              <nav aria-label="Không gian làm việc">
                <h2>Không gian làm việc</h2>

                <ul>
                  {allowed.map((id) => (
                    <li key={id}>
                      <a
                        href={workspacePath(id)}
                        aria-current={
                          id === activeWorkspaceId ? 'page' : undefined
                        }
                      >
                        {workspaces[id].title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            {sections.length > 0 && (
              <nav aria-label="Trong không gian này">
                <h2>Trong không gian này</h2>

                <ul>
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a href={'#' + section.id}>{section.title}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </aside>
        )}

        <main id="main-content" className="workspace-content" tabIndex={-1}>
          <h1>{title}</h1>

          {children}
        </main>
      </div>
    </>
  );
}
