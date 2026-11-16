# Media provenance — local development assets

All photos and video are illustrations. They are not evidence of actual Bùi Xuân Đức staff, equipment, facilities or completed projects. No brand affiliation is implied.

Downloaded 2026-11-09. Pexels asset pages list these assets as free. Usage follows the [Pexels License](https://www.pexels.com/license/); attribution is included here even where not mandatory. Recheck rights and portrayal before publication. No purchased assets.

| Local asset | Source |
|---|---|
| `images/workshop.jpg`, `service-steel.jpg`, `project-metal.jpg` | [Man in Protective Clothing Welding Metal, photo 26864252](https://www.pexels.com/photo/man-in-protective-clothing-welding-metal-26864252/) |
| `video/workshop.mp4` | [Slow Motion of Welding in Factory, video 11887094](https://www.pexels.com/video/slow-motion-of-welding-in-factory-11887094/) |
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
