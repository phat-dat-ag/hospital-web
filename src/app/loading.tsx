import { siteWidth } from '@/components/ui-styles';

export default function Loading() {
  return (
    <main id="main-content" className={siteWidth} role="status">
      Đang tải…
    </main>
  );
}
