# Media provenance — local development assets

## Service cards and detail galleries — 17/12/2026

Ten additional reference photos from Pexels, used under the [Pexels License](https://www.pexels.com/license/), were downloaded and visually reviewed for this change. They are not completed projects, employees or premises of the business. Each derivative has one public placement; no fabricated dates or client claims are attached. Source JPEGs stay in ignored `.artifacts/service-photos`, while the shipped WebP files strip metadata and fit within 1200 × 800 without enlargement (quality 76; 603,942 bytes combined). No runtime hotlinking or paid assets.

| Local asset | Pexels source | Placement |
|---|---|---|
| `images/services/ceiling-card.webp` | [67388 — ceiling and skylights](https://www.pexels.com/photo/white-painted-ceiling-with-glass-roof-during-day-time-67388/) | `/services` ceiling card |
| `images/services/roof-card.webp` | [28137049 — metal-clad building](https://www.pexels.com/photo/a-building-with-a-metal-roof-and-grass-28137049/) | `/services` roof card |
| `images/services/steel-card.webp` | [8976842 — metalwork](https://www.pexels.com/photo/man-doing-metal-works-8976842/) | `/services` steel card |
| `images/services/window-card.webp` | [5691509 — window installation](https://www.pexels.com/photo/5691509/) | `/services` aluminium card |
| `images/services/gate-card.webp` | [18856161 — doors and gate](https://www.pexels.com/photo/doors-and-gate-18856161/) | `/services` gate card |
| `images/services/ceiling-detail.webp` | [12083848 — ceiling and lights](https://www.pexels.com/photo/black-and-white-photo-of-modern-ceiling-with-lights-installed-12083848/) | Ceiling detail gallery |
| `images/services/roof-detail.webp` | [9586506 — rainwater at roof edge](https://www.pexels.com/photo/water-droplets-on-a-roof-9586506/) | Roofing detail gallery |
| `images/services/steel-detail.webp` | [31349534 — workshop welding](https://www.pexels.com/photo/industrial-welder-working-in-a-workshop-31349534/) | Steel detail gallery |
| `images/services/window-detail.webp` | [1403389 — window frame and garden](https://www.pexels.com/photo/open-black-metal-framed-clear-glass-window-near-plants-1403389/) | Aluminium detail gallery, window-layout reference only; no unverified material grade |
| `images/services/gate-detail.webp` | [39743614 — decorative gate](https://www.pexels.com/photo/elegant-house-behind-a-decorative-iron-gate-39743614/) | Gate detail gallery |

The gallery juxtaposes work photos and reference images to explain visible details; it does not claim a single project or a before/during/after sequence. Existing cover eligibility remains controlled by CMS; no live records or media were changed. Owner photo P9 moved from the supplementary ceiling gallery into the main carousel, without adding a second placement.

## Home service thumbnails — 17/12/2026

Five additional Pexels photos restore visual service previews on the homepage without repeating existing images. Checked against the individual pages and [Pexels License](https://www.pexels.com/license/) on 17/12/2026. They are reference imagery, not photographs of the business or its completed projects. No endorsement or employment relationship is implied. Sources stay here; visible descriptions do not invent provenance, dates or achievements.

| Local asset (homepage service card only) | Source |
|---|---|
| `images/home/ceiling.webp` | La Miko — [Photo of White Painted Ceiling, 3615726](https://www.pexels.com/photo/photo-of-white-painted-ceiling-3615726/) |
| `images/home/roof.webp` | Arminas Raudys — [White Corrugated Board, 904177](https://www.pexels.com/photo/white-corrugated-board-904177/) |
| `images/home/steel.webp` | Hoang NC — [A Welder at Work, 15888226](https://www.pexels.com/photo/a-welder-at-work-15888226/) |
| `images/home/window.webp` | Ksenia Chernaya — [Crop man installing new window, 5768188](https://www.pexels.com/photo/crop-man-installing-new-window-5768188/) |
| `images/home/gate.webp` | [A Black Metal Gate on the Street, 14419108](https://www.pexels.com/photo/a-black-metal-gate-on-the-street-14419108/) |

Downloaded from `images.pexels.com/photos/{id}/pexels-photo-{id}.jpeg` at 1200px; derivatives rotated, cropped to 900 × 600 and encoded WebP quality 76 with metadata stripped. Combined shipped size: 130,668 bytes. Downloads stay in ignored `.artifacts/home-photos`; no remote image requests occur at runtime. A welding-gate candidate (33658802) was viewed and rejected in favour of the gate-design photo; its derivative is not shipped. Existing Owner media and original files remain unchanged.

The stock assets catalogued below are illustrations. They are not evidence of actual Bùi Xuân Đức staff, equipment, facilities or completed projects. No brand affiliation is implied. Owner-supplied work assets added on 2026-12-16 have separate provenance below.

## Owner-supplied work media — 2026-12-16

`images/owner/` and `video/owner/` contain web derivatives of work photographs and clips supplied by the Owner from `C:\Houseless44\DACS2\images`. The Owner requested reuse for the localhost website. Fifteen photographs and nine silent clips were selected after visual inspection. Personal/event photographs and a phone screenshot of a drawing remain outside public assets pending specific approval. Source files remain unchanged; derivatives strip metadata, resize without upscaling and preserve the photographed work. Clips use H.264, faststart, posters and explicit activation. The hero no longer fetches video automatically.

Later on 2026-12-16 the Owner explicitly approved photographs P1, P4 and P16 for the About page, identifying the subjects as anh Đức at an event, anh Đức with a craftsperson, and his family. These three photographs are separate from the work gallery; no award, customer or business achievement is inferred. P15/P17/P19 remain excluded. Seven work photographs were subsequently uploaded through the existing CMS into private `v2-media` and used in twelve newly published revisions under the Owner's new stage-2 authorization. Eight replaced media objects remain retained because historical revisions still reference them; no object was deleted. `src/lib/owner-cms-media.json` records the exact upload provenance used for captions; arbitrary media URLs are never assumed to be Owner photographs.

See `docs/media/owner-media-review-2026-12-16.md` for every source-to-page mapping, excluded files and trim ranges, and `docs/media/owner-media-manifest-2026-12-16.json` for hashes and output sizes. Captions describe visible work without inventing client identities, dates, dimensions, material grades, safety compliance or completion claims. These assets do not silently replace CMS publications. Supabase changes require a separately approved record diff; none were made in this pass.

Downloaded 2026-11-09. Pexels asset pages list these assets as free. Usage follows the [Pexels License](https://www.pexels.com/license/); attribution is included here even where not mandatory. Recheck rights and portrayal before publication. No purchased assets.

| Local asset | Source |
|---|---|
| `images/workshop.jpg`, `service-steel.jpg`, `project-metal.jpg` | [Man in Protective Clothing Welding Metal, photo 26864252](https://www.pexels.com/photo/man-in-protective-clothing-welding-metal-26864252/) |
| `video/workshop.mp4`, `images/workshop-video-poster.jpg` (frame at 2 seconds) | [Slow Motion of Welding in Factory, video 11887094](https://www.pexels.com/video/slow-motion-of-welding-in-factory-11887094/) |
| `images/service-roof.jpg` | [Light on Sheet Metal Roof, photo 9704349](https://www.pexels.com/photo/light-on-sheet-metal-roof-9704349/) |
| `images/project-roof.jpg` | [Shot of Metal Roof, photo 13025311](https://www.pexels.com/photo/shot-of-metal-roof-13025311/) |
| `images/service-gate.jpg` | [Grey Metal Gate, photo 1674100](https://www.pexels.com/photo/grey-metal-gate-1674100/) |
| `images/project-gate.jpg` | [Metal Wire Mesh Door, photo 18276637](https://www.pexels.com/photo/metal-wire-mesh-door-18276637/) |
| `images/service-aluminium.jpg` | [A Person Holding an Aluminum Frame, Francesca Cinel, photo 9729583](https://www.pexels.com/photo/a-person-holding-an-aluminum-frame-9729583/) |
| `images/service-ceiling.jpg` | [Low Angle View of a White Ceiling and Walls, Thiago Giardini, photo 5670765](https://www.pexels.com/photo/low-angle-view-of-a-white-ceiling-and-walls-5670765/) |
| `video/craft-detail.mp4`, `images/craft-poster.jpg` | [Man Working on Steel, 8 K, video 6046352](https://www.pexels.com/video/man-working-on-steel-6046352/) |

On 10/11/2026 the scaffolding placeholders for aluminium/ceiling were replaced with closer window-frame and interior-ceiling illustrations. The images describe material/space context; neither depicts the simulated business, its staff or its completed work. No endorsement or supplier relationship is implied.

Video is local, muted, with poster fallback and pause control. Mobile and reduced-motion users receive the poster by default; playback requires an explicit action. Desktop playback begins after a short delay. No third-party tracking requests are needed at runtime.

The hero was trimmed to 11 seconds, 1280px H.264 without audio, fast-start MP4: **1,651,169 bytes**, reduced from 6,666,569 bytes. The second licensed source was downloaded as 720p and trimmed to a **9-second, 960px H.264 clip without audio: 475,987 bytes**. Its poster was extracted from that clip's source. Inline clips load after intentional mouse hover on a fine pointer or explicit Play; reduced-motion and touch users activate playback explicitly. Native controls provide pause/seeking, mouse leave pauses, and a shared coordinator prevents simultaneous playback. Reusing the same clip URL allows browser caching instead of shipping duplicate videos. Roof/ceiling/gate photography remains photography; it is not mislabeled as footage of those jobs.

Optimization used FFmpeg 6.1.1 in ignored `.cache/media-tools`, obtained from the maintained ffmpeg-static project's [published download location](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1). No binary is shipped with the application; no install scripts, global install or runtime encoder were added. This is media processing evidence, not a security certification of the tool. Sources and licenses were checked on 10/11/2026; Pexels allows adaptation under its license. See [Pexels License](https://www.pexels.com/license/).

## Font

Be Vietnam Pro downloaded from Google Fonts and served locally. Project: https://github.com/bettergui/BeVietnamPro . Font uses SIL Open Font License 1.1; see `fonts/OFL.txt`. Font files are not edited; CSS URLs point only to local files. No Google Fonts requests occur at runtime.

## Context photography — 16/11/2026

Four additional Pexels photos were checked against their individual asset pages and the [Pexels License](https://www.pexels.com/license/) on 16/11/2026. Those pages identify the photos as free. The license permits use and modification, while prohibiting implied endorsement and offensive portrayals of identifiable people. These are illustrative stock subjects, not the business premises, employees, customers, vehicles or completed projects of Bùi Xuân Đức. No endorsement or employment relationship is implied. Visible illustrations must retain a suitable illustration label; do not use these portraits as testimonials or verified team biographies.

| Local asset | Photographer and source | Visual description | Optimized dimensions / bytes |
|---|---|---|---|
| `images/context-workshop.webp` | HONG SON — [Man Sitting and Working in Workshop, 27084603](https://www.pexels.com/photo/man-sitting-and-working-in-workshop-27084603/) | A craftsperson working with metal in a small workshop; contextual environment, not a safety instruction or certified practice example | 1200 × 800 / 68,742 |
| `images/context-workers.webp` | Javid Hashimov — [Laborers at Workshop, 18414883](https://www.pexels.com/photo/laborers-at-workshop-18414883/) | Two workers in workwear beside metal fabrication equipment; stock subjects, not an actual team photograph | 1200 × 811 / 62,608 |
| `images/context-consultation.webp` | Mikael Blomkvist — [Man and Woman Looking at the Construction Plan, 8961295](https://www.pexels.com/photo/man-and-woman-looking-at-the-construction-plan-8961295/) | Two people reviewing plans in an unfinished interior; illustrates discussing requirements, not a verified customer meeting | 1200 × 800 / 66,128 |
| `images/context-materials.webp` | Burak — [Machine on a Construction, 18966875](https://www.pexels.com/photo/machine-on-a-construction-18966875/) | Forklift and steel pipes in an industrial handling area; not equipment or transport capacity owned by the simulated business | 1200 × 800 / 71,802 |

Download URLs used the corresponding Pexels-hosted image (`https://images.pexels.com/photos/{photo-id}/pexels-photo-{photo-id}.jpeg?auto=compress&cs=tinysrgb&w=1600`). Originals remain only in ignored `.artifacts/context-media/`. The installed `sharp` package rotated according to source metadata, resized without enlargement to 1200px width, and encoded WebP at quality 75 / effort 6, without retaining source metadata. Total shipped source size is **269,280 bytes**. No paid assets, AI image generation, API key or runtime request to Pexels was used. Each final WebP was visually inspected after processing; no claim is made that the stock scenes depict verified local working conditions or safety compliance.

A fifth candidate, Marcin Jozwiak's [Aerial View of Logistics Center, 2804929](https://www.pexels.com/photo/aerial-view-of-logistics-center-2804929/), was inspected but excluded from shipped assets because the scale of the Polish logistics center could misrepresent a small workshop. That candidate remains only in ignored `.artifacts/context-media/` and is not used on the website.

SHA-256 of shipped files:

```text
847aff3faa2a4fca94598e167d0ed43c89d0a581f5729a8b5e26a4b64f0dcce1  images/context-workshop.webp
95f4951a9c66717238e0034af6f4a50b21fa6608431845321fb33dc29bb26d63  images/context-workers.webp
7f83bfaae9f9449e4752a322808ded0fdf1eccedae3bc355788f1e12ee680c76  images/context-consultation.webp
e214e70f77e030364961f1407f388efcdfbd6927067529401681394d7722a619  images/context-materials.webp
```

## Editorial and finished-product update - 2026-12-17

All assets below are licensed reference photos under the [Pexels License](https://www.pexels.com/license/). They do not document the workshop's products or manufacturing capacity. Visible captions describe the pictured object, not an unverified alloy, load rating or welding method. Downloaded from the official images.pexels.com photo URL, resized inside 1200 x 800 without enlargement, WebP quality 76, metadata stripped. No runtime hotlinks. Input JPEGs and visual review sheets remain in ignored .artifacts/editorial-products.

| Asset | Source | Bytes |
|---|---|---|
| `images/products/steel-home.webp` | [Pexels 11112746](https://www.pexels.com/photo/11112746/) | 22810 |
| `images/products/steel-card.webp` | [Pexels 35066503](https://www.pexels.com/photo/35066503/) | 64922 |
| `images/product-steel-cover.webp` | [Pexels 9280298](https://www.pexels.com/photo/9280298/) | 64764 |
| `images/products/steel-detail.webp` | [Pexels 17923016](https://www.pexels.com/photo/17923016/) | 29716 |
| `images/products/aluminium-home.webp` | [Pexels 8205054](https://www.pexels.com/photo/8205054/) | 17214 |
| `images/products/aluminium-card.webp` | [Pexels 5641826](https://www.pexels.com/photo/5641826/) | 16002 |
| `images/product-aluminium-cover.webp` | [Pexels 9729583](https://www.pexels.com/photo/9729583/) | 30714 |
| `images/news-welding-cover.webp` | [Pexels 8531038](https://www.pexels.com/photo/8531038/) | 27390 |
| `images/news/welding-card.webp` | [Pexels 9754810](https://www.pexels.com/photo/9754810/) | 20200 |
| `images/news/roofing-card.webp` | [Pexels 21545281](https://www.pexels.com/photo/21545281/) | 43510 |
| `images/news/leak-card.webp` | [Pexels 10875363](https://www.pexels.com/photo/10875363/) | 44846 |
| `images/news/ceiling-card.webp` | [Pexels 1928739](https://www.pexels.com/photo/1928739/) | 38704 |
| `images/news/gate-card.webp` | [Pexels 16796473](https://www.pexels.com/photo/16796473/) | 65596 |
| `images/news/preparation-card.webp` | [Pexels 4792501](https://www.pexels.com/photo/4792501/) | 90498 |
| `images/news/welding-body.webp` | [Pexels 19541291](https://www.pexels.com/photo/19541291/) | 39142 |
| `images/news/roofing-body.webp` | [Pexels 19888863](https://www.pexels.com/photo/19888863/) | 12496 |
| `images/news/leak-body.webp` | [Pexels 33948856](https://www.pexels.com/photo/33948856/) | 85184 |
| `images/news/ceiling-body.webp` | [Pexels 10376533](https://www.pexels.com/photo/10376533/) | 31844 |
| `images/news/gate-body.webp` | [Pexels 35547753](https://www.pexels.com/photo/35547753/) | 51466 |
| `images/news/preparation-body.webp` | [Pexels 30413398](https://www.pexels.com/photo/30413398/) | 44974 |

The original process-worker illustrations remain on disk but are no longer used as welding service product images. The workshop hero video remains as previously requested by Owner. Three rejected candidate photos (17086453, 15370366, 7587855) are retained only in ignored artifacts; storefront branding or unclear product suitability made them inappropriate. Photo 9729583 replaces its former derivative at the same logical placement; both derivatives are never rendered together. References on Home, Services and News each use separate photos. Related/latest text previews stay separate from the main News index allocation.
# Cập nhật CMS — 17/12/2026

Owner cho phép ảnh xuất hiện lại giữa các trang. Thẻ dịch vụ/bài viết tại Trang chủ, Dịch vụ và Tin tức dùng ảnh bìa + gallery đã công bố trong CMS thay cho phân bổ tĩnh theo slug. 17 ảnh đã upload theo manifest được duyệt; file nguồn và hồ sơ quyền vẫn giữ nguyên. Ánh xạ hiện tại: `docs/media/cms-gallery-live-mapping-2026-12-17.md`, receipt và nguồn từng ảnh: `docs/media/cms-gallery-live-result-2026-12-17.json`. Những bảng phân bổ tĩnh bên dưới thể hiện lịch sử chuẩn bị, không còn là điều kiện mỗi ảnh chỉ dùng một lần.
