import { describe, expect, it } from 'vitest';
import {
  ownerPhotos,
  ownerVideos,
  mediaForService,
  mediaPhoto,
  photoForGuide,
} from '../../src/lib/owner-media';

describe('curated owner media', () => {
  it('uses provenance to describe owner photos without relabeling stock', () => {
    expect(mediaPhoto('/images/owner/p2.webp')?.id).toBe('P2');
    expect(mediaPhoto('/images/service-gate.jpg')).toBeUndefined();
    expect(mediaPhoto('/api/media/00000000-0000-4000-8000-000000000000')).toBeUndefined();
    expect(photoForGuide('chuan-bi-thong-tin-han')?.id).toBe('P2');
    expect(photoForGuide('constructor')).toBeUndefined();
  });
  it('keeps personal events and phone screenshots out of the public catalog', () => {
    expect(ownerPhotos).toHaveLength(15);
    expect(ownerVideos).toHaveLength(9);
    for (const id of ['P1', 'P4', 'P15', 'P16', 'P17', 'P19'])
      expect(ownerPhotos.some((photo) => photo.id === id)).toBe(false);
  });
  it('never assigns roof or ceiling footage to unrelated welding services', () => {
    expect(mediaForService('mai-ton').photos).toEqual([]);
    expect(mediaForService('tran-la-phong').photos.map((p) => p.id)).toEqual(['P9']);
    expect(mediaForService('tran-la-phong').videos).toEqual([]);
    expect(mediaForService('han-nhom').photos).toEqual([]);
    expect(mediaForService('unknown').photos).toEqual([]);
    expect(mediaForService('unknown').videos).toEqual([]);
    expect(mediaForService('constructor').photos).toEqual([]);
  });
});
