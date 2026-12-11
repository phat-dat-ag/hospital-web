import Link from 'next/link';
import type { ReactNode } from 'react';

import { signOut } from '@/features/auth/actions';
import {
  workspacePath,
  workspaces,
  type WorkspaceId,
} from '@/features/workspaces/policy';

import {
  brand,
  buttonStyles,
  notice,
  siteWidth,
  supportingText,
} from './ui-styles';

const navLink = 'block rounded-[0.4rem] p-[0.55rem]';

type Section = { id: string; title: string };

type WorkspaceShellProps = {
  title: string;
  currentPage: 'account' | 'access-denied' | 'workspace';
  activeWorkspaceId?: WorkspaceId;
  allowed: WorkspaceId[];
  sections?: Section[];
  permissionIssues?: string[];
  children: ReactNode;
};

export function WorkspaceShell({
  title,
  currentPage,
  activeWorkspaceId,
  allowed,
  sections = [],
  permissionIssues = [],
  children,
}: WorkspaceShellProps) {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div
          className={`${siteWidth} flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4`}
        >
          <Link className={brand} href="/">
            Hệ thống bệnh viện
          </Link>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <a
              href="/account"
              aria-current={currentPage === 'account' ? 'page' : undefined}
            >
              Tài khoản
            </a>

            <form action={signOut}>
              <button className={buttonStyles.secondary}>Đăng xuất</button>
            </form>
          </div>
        </div>
      </header>

      <div
        className={`${siteWidth} grid grid-cols-1 gap-6 pt-6 pb-12 md:has-[aside]:grid-cols-[minmax(13rem,17rem)_minmax(0,1fr)]`}
      >
        {(allowed.length > 0 || sections.length > 0) && (
          <aside className="grid content-start gap-[0.7rem] rounded-panel border border-solid border-line bg-surface p-4">
            {allowed.length > 0 && (
              <nav aria-label="Không gian làm việc">
                <h2 className="text-[1rem]">Không gian làm việc</h2>

                <ul className="m-0 list-none p-0">
                  {allowed.map((id) => (
                    <li key={id}>
                      <a
                        className={`${navLink} aria-[current=page]:bg-accent-soft aria-[current=page]:font-bold`}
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
                <h2 className="text-[1rem]">Trong không gian này</h2>

                <ul className="m-0 list-none p-0">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a className={navLink} href={'#' + section.id}>
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </aside>
        )}

        <main id="main-content" className="min-w-0" tabIndex={-1}>
          <h1>{title}</h1>

          {permissionIssues.length > 0 && (
            <p className={notice} role="status">
              Chưa thể kiểm tra đầy đủ quyền truy cập. Hãy tải lại trang sau.{' '}
              <small className={supportingText}>
                Mã hỗ trợ {permissionIssues.join(', ')}
              </small>
            </p>
          )}

          {children}
        </main>
      </div>
    </>
  );
}
