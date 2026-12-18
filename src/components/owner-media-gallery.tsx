import { Illustration } from './illustration';
import { IllustrationVideo } from './illustration-video';
import { ownerVideos, type OwnerPhoto, type OwnerVideo } from '@/lib/owner-media';
import './owner-media-gallery.css';

const groups: { key: OwnerPhoto['group']; title: string; description: string }[] = [
  {
    key: 'workshop',
    title: 'Khung và góc xưởng',
    description: 'Các khung và thanh kim loại được sắp xếp trước khi gia công hoặc lắp đặt.',
  },
  {
    key: 'shutters',
    title: 'Cửa cuốn và mặt tiền',
    description: 'Hai góc chụp cho thấy nan cửa, ray bên và mái che phía trước.',
  },
  {
    key: 'ceilings',
    title: 'Bề mặt và công đoạn làm trần',
    description:
      'Các mẫu trần ở những không gian khác nhau: màu sáng, vân gỗ và ô hoa văn. Video ghi lại một công đoạn lắp trần riêng.',
  },
  {
    key: 'roofing',
    title: 'Vật tư, khung và mái lợp',
    description:
      'Quan sát vật tư tập kết, hệ khung đang dựng và các bề mặt mái. Tư liệu gồm nhiều hạng mục; không ghép thành tiến độ của một công trình.',
  },
];

export function OwnerMediaGallery({
  photos = [],
  videos = ownerVideos.filter((v) => !['V4', 'V7', 'V8'].includes(v.id)),
  title = 'Thư viện hình ảnh & video',
  id = 'owner-media',
}: {
  photos?: OwnerPhoto[];
  videos?: OwnerVideo[];
  title?: string;
  id?: string;
}) {
  if (!photos.length && !videos.length) return null;
  return (
    <section className="section owner-media" id={id} aria-labelledby={`${id}-title`}>
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">TƯ LIỆU CƠ SỞ CUNG CẤP</span>
            <h2 id={`${id}-title`}>{title}</h2>
          </div>
          <p>
            Khung, vật liệu và thao tác qua các góc chụp thực tế. Chọn video để xem công đoạn; video
            chỉ tải khi bạn chủ động phát.
          </p>
        </div>
        {groups.map((group) => {
          const images = photos.filter((item) => item.group === group.key);
          const clips = videos.filter((item) => item.group === group.key);
          if (!images.length && !clips.length) return null;
          return (
            <section
              className="owner-media-group"
              key={group.key}
              aria-labelledby={`${id}-${group.key}`}
            >
              <h3 id={`${id}-${group.key}`}>{group.title}</h3>
              <p className="owner-media-description">{group.description}</p>
              <div className="owner-photo-grid">
                {images.map((item) => (
                  <figure key={item.id}>
                    <a
                      href={item.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Mở ảnh lớn: ${item.caption} (tab mới)`}
                    >
                      <Illustration
                        src={item.src}
                        alt={item.caption}
                        width={900}
                        height={1200}
                        loading="lazy"
                      />
                    </a>
                    <figcaption>{item.caption}</figcaption>
                  </figure>
                ))}
              </div>
              {clips.length > 0 && (
                <div className="owner-video-grid">
                  {clips.map((item) => (
                    <IllustrationVideo
                      key={item.id}
                      src={item.src}
                      poster={item.poster}
                      title={item.title}
                      caption={item.caption}
                      activation="click"
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
