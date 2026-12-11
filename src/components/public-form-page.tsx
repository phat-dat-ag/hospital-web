import Link from 'next/link';
import type { ReactNode } from 'react';

export function PublicFormPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="site-width">
      <header className="public-header">
        <Link className="brand" href="/">
          Hệ thống bệnh viện
        </Link>
      </header>

      <main id="main-content" className="panel auth-panel" tabIndex={-1}>
        <h1>{title}</h1>

        {children}
      </main>
    </div>
  );
}
