import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="container not-found">
      <span className="eyebrow">404 / KHÔNG TÌM THẤY</span>
      <h1>Nội dung không còn khả dụng.</h1>
      <p>
        Trang có thể đã được thay đổi hoặc chưa được công bố.
        <br />
        Bạn vẫn có thể khám phá các dịch vụ hiện hành.
      </p>
      <Link className="button button-navy" href="/services">
        Khám phá dịch vụ
      </Link>
    </div>
  );
}
