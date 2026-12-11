import Link from 'next/link';

import { brand, buttonStyles, lead, siteWidth } from '@/components/ui-styles';

export default function Home() {
  return (
    <div className={siteWidth}>
      <header className="py-4">
        <span className={brand}>Hệ thống bệnh viện</span>
      </header>

      <main
        id="main-content"
        className="max-w-[41rem] py-[clamp(2rem,8vw,6rem)]"
        tabIndex={-1}
      >
        <h1>Cổng truy cập bệnh viện</h1>

        <p className={lead}>
          Đăng nhập để mở không gian làm việc theo quyền được cấp. Nếu mới sử
          dụng hệ thống, bạn có thể đăng ký tài khoản.
        </p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <a className={buttonStyles.primary} href="/work">
            Vào hệ thống
          </a>
          <Link className={buttonStyles.secondary} href="/register">
            Đăng ký
          </Link>
        </div>
      </main>
    </div>
  );
}
