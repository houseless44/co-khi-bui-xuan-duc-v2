import Link from 'next/link';
import { ArrowUpRight, Map, Phone } from 'lucide-react';
import { businessProfile } from '@/lib/business-profile';

/** An honest fallback until the Owner can verify a precise Maps location. */
export function LocationLookup() {
  return (
    <section className="location-lookup" aria-label="Địa chỉ và tra cứu bản đồ">
      <div className="location-copy">
        <span className="eyebrow">KẾT NỐI THUẬN TIỆN</span>
        <h2>
          Trao đổi trước.
          <br />
          Đến đúng nơi.
        </h2>
        <address>{businessProfile.address}</address>
        <p>
          Bạn có thể mô tả nhu cầu qua biểu mẫu hoặc gọi trực tiếp để làm rõ hạng mục và xác nhận
          điểm đến trước khi di chuyển.
        </p>
        <a className="location-phone" href={businessProfile.phoneHref}>
          <Phone size={20} aria-hidden="true" />
          {businessProfile.phone}
        </a>
        <div className="location-actions">
          <Link href="/contact#consultation-form" className="text-link">
            Gửi yêu cầu tư vấn <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <a href={businessProfile.facebook} target="_blank" rel="noopener noreferrer">
            Facebook · Mở tab mới ↗
          </a>
        </div>
      </div>
      <div className="location-search-panel">
        <Map size={42} strokeWidth={1.2} aria-hidden="true" />
        <span className="eyebrow">TRA CỨU ĐỊA CHỈ</span>
        <h3>Mở bản đồ khi bạn cần.</h3>
        <p>
          Liên kết tìm kiếm địa chỉ, chưa phải vị trí ghim đã xác nhận. Hãy kiểm tra kết quả trên
          Google Maps trước khi chọn Chỉ đường.
        </p>
        <a
          className="button button-navy"
          href={businessProfile.mapsSearchHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          Tìm địa chỉ & chỉ đường <ArrowUpRight size={18} aria-hidden="true" />
        </a>
        <span className="location-provider">Mở Google Maps trong tab mới</span>
      </div>
    </section>
  );
}
