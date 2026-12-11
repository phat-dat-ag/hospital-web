import Link from 'next/link';
import type { ReactNode } from 'react';

import { brand, panel, siteWidth } from './ui-styles';

export function PublicFormPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={siteWidth}>
      <header className="py-4">
        <Link className={brand} href="/">
          Hệ thống bệnh viện
        </Link>
      </header>

      <main
        id="main-content"
        className={`${panel} mx-auto my-[clamp(1rem,7vw,4rem)] w-full max-w-lg`}
        tabIndex={-1}
      >
        <h1>{title}</h1>

        {children}
      </main>
    </div>
  );
}
