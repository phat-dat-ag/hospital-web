import Link from 'next/link';

export default function Home() {
  return (
    <div className="site-width">
      <header className="public-header">
        <span className="brand">Hệ thống bệnh viện</span>
      </header>

      <main id="main-content" className="hero" tabIndex={-1}>
        <h1>Cổng truy cập bệnh viện</h1>

        <p className="lead">
          Đăng nhập để mở không gian làm việc theo quyền được cấp. Nếu mới sử
          dụng hệ thống, bạn có thể đăng ký tài khoản.
        </p>

        <div className="actions">
          <a className="button" href="/work">
            Vào hệ thống
          </a>
          <Link className="button secondary" href="/register">
            Đăng ký
          </Link>
        </div>
      </main>
    </div>
  );
}
