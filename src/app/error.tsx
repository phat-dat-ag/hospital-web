'use client';

import { buttonStyles, siteWidth } from '@/components/ui-styles';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main-content" className={siteWidth} tabIndex={-1}>
      <h1>Không thể tải trang</h1>

      <p role="alert">Vui lòng thử lại hoặc liên hệ bộ phận hỗ trợ.</p>

      <button className={buttonStyles.primary} onClick={reset}>
        Tải lại
      </button>
    </main>
  );
}
