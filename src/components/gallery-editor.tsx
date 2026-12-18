'use client';
import { useId } from 'react';
import { Illustration } from './illustration';
import { MediaUpload } from './media-upload';
import type { GalleryImage } from '@/lib/gallery';

export function GalleryEditor({
  value,
  onChange,
  enabled,
  onUploadingChange,
}: {
  value?: GalleryImage[];
  onChange: (images: GalleryImage[]) => void;
  enabled: boolean;
  onUploadingChange?: (active: boolean) => void;
}) {
  const id = useId();
  const images = value ?? [];
  if (!enabled)
    return (
      <p className="note">
        Quản lý ảnh phụ đang chờ phê duyệt cập nhật database. Ảnh bìa vẫn chỉnh sửa bình thường.
      </p>
    );
  function update(index: number, patch: Partial<GalleryImage>) {
    onChange(
      images.map((image, position) => (position === index ? { ...image, ...patch } : image)),
    );
  }
  function move(index: number, offset: number) {
    const next = [...images];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }
  return (
    <fieldset className="editorial-fields">
      <legend>Thư viện ảnh phụ ({images.length}/12)</legend>
      <p className="note">
        Lưu bản làm việc rồi xuất bản để cập nhật website. Gỡ ảnh chỉ bỏ khỏi nội dung, không xóa
        file đã lưu.
      </p>
      {value === undefined && (
        <p className="note">
          Các ảnh phụ cũ trên website chưa được nhập vào CMS. Bắt đầu quản lý sẽ thay thế thư viện
          cũ khi xuất bản.
        </p>
      )}
      {images.map((image, index) => (
        <div className="editorial-field-group" key={`${id}-${index}`}>
          <Illustration
            src={image.src}
            alt={`Ảnh phụ ${index + 1}`}
            width={600}
            height={400}
            style={{ width: '100%', height: 'auto' }}
          />
          <MediaUpload
            key={image.src}
            onUploadingChange={onUploadingChange}
            onUploaded={(src) => update(index, { src })}
          />
          <div className="field">
            <label htmlFor={`${id}-alt-${index}`}>Mô tả ảnh {index + 1}</label>
            <input
              id={`${id}-alt-${index}`}
              value={image.alt}
              maxLength={180}
              onChange={(event) => update(index, { alt: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-credit-${index}`}>Nguồn và quyền sử dụng ảnh {index + 1}</label>
            <input
              id={`${id}-credit-${index}`}
              value={image.credit}
              maxLength={240}
              onChange={(event) => update(index, { credit: event.target.value })}
            />
          </div>
          <button
            type="button"
            className="button button-outline"
            disabled={index === 0}
            onClick={() => move(index, -1)}
          >
            Đưa ảnh {index + 1} lên
          </button>{' '}
          <button
            type="button"
            className="button button-outline"
            disabled={index === images.length - 1}
            onClick={() => move(index, 1)}
          >
            Đưa ảnh {index + 1} xuống
          </button>{' '}
          <button
            type="button"
            className="button button-outline"
            onClick={() => onChange(images.filter((_, position) => position !== index))}
          >
            Gỡ ảnh {index + 1}
          </button>
        </div>
      ))}
      {images.length < 12 && (
        <MediaUpload
          onUploadingChange={onUploadingChange}
          key={`add-${images.length}`}
          onUploaded={(src) => {
            if (!images.some((image) => image.src === src))
              onChange([...images, { src, alt: '', credit: '' }]);
          }}
        />
      )}
      {value === undefined && (
        <button type="button" className="button button-outline" onClick={() => onChange([])}>
          Bắt đầu quản lý thư viện
        </button>
      )}
    </fieldset>
  );
}
