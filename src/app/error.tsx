'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="container not-found">
      <span className="eyebrow">TẠM THỜI GIÁN ĐOẠN</span>
      <h1>Chưa tải được nội dung.</h1>
      <p>Thông tin đang không khả dụng. Bạn có thể thử lại.</p>
      <button className="button button-navy" onClick={reset}>
        Tải lại nội dung
      </button>
    </div>
  );
}
