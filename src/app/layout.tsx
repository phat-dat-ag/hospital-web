import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Hệ thống bệnh viện', template: '%s | Hệ thống bệnh viện' },
  description: 'Cổng truy cập hệ thống bệnh viện.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <a className="skip-link" href="#main-content">
          Đến nội dung chính
        </a>

        {children}
      </body>
    </html>
  );
}
