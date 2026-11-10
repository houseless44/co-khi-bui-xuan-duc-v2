import Link from 'next/link';
export function PageIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="page-intro">
      <div className="container">
        <nav className="breadcrumb" aria-label="Đường dẫn trang">
          <Link href="/">Trang chủ</Link>
          <span>/</span>
          <span>{title}</span>
        </nav>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </section>
  );
}
