# Hệ thống chuyển động — kiểm kê và hợp đồng thiết kế

Ngày: 10/11/2026. Phạm vi local Gói A. Kiểm kê source và hợp đồng dưới đây được đối chiếu với kết quả trình duyệt trong [bằng chứng đợt cải thiện](content-motion-refresh-2026-11-10.md).

## Trước thay đổi này

| Hiệu ứng đã tồn tại                 | Bằng chứng source                                    | Nhận xét                                                                                                       |
| ----------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Cuộn tới anchor mượt                | `html { scroll-behavior: smooth }` trong globals.css | Có fallback reduced-motion; chưa phải scroll reveal.                                                           |
| Nút nhấc nhẹ khi hover              | `.button:hover` translateY(-2px), transition 200ms   | Giữ ý tưởng, thống nhất timing và phản hồi khi nhấn.                                                           |
| Ảnh dịch vụ zoom                    | `.service-card:hover .card-image img` scale1.04      | Giảm mức zoom, thêm điều kiện con trỏ và trạng thái motion.                                                    |
| FAQ native details và dấu cộng xoay | `.faq-item[open] summary > span`                     | Hoạt động khi không JavaScript; trước đó không có nội suy chiều cao.                                           |
| Video hero, poster, nút điều khiển  | `HeroVideo`                                          | Media behavior đã có; không đồng nghĩa có chuyển động UI thống nhất. Main phụ trách phối hợp phát video riêng. |
| Carousel kéo/cuộn và nút trước/sau  | `ManualCarousel`                                     | Không autoplay; main phụ trách lựa chọn smooth scrolling và video tương ứng.                                   |
| Reduced-motion CSS                  | Media query giảm transition/animation                | Cần áp dụng cả Motion hook và các transform hover cũ.                                                          |

Chưa có trước thay đổi: thư viện Motion, viewport reveal/stagger, header có trạng thái cuộn, FAQ height transition có kiểm tra hỗ trợ. Không có page-exit animation.

## Hợp đồng mới

- Engineering Corporate: dịch chuyển tối đa 14px, reveal 480ms; stagger sibling tối đa 120ms; microinteraction 160–240ms. Không lắc, parallax, nhấp nháy, loop trang trí hoặc kéo dài điều hướng.
- HTML SSR và CSS mặc định luôn hiển thị đầy đủ nội dung. Không `initial opacity:0`, không class chờ JS để hiện nội dung. Sau khi một phần tử vào viewport, Motion mới chạy từ opacity0.96 về1 và dịch chuyển14px về0. Nội dung luôn đọc được.
- `MotionSystem` chỉ bao quanh main công khai, giữ nguyên `id=main-content`; không bao CMS. Một IntersectionObserver, mỗi phần tử chỉ chạy một lần trong lượt route hiện tại. Loại bỏ candidate có ancestor cũng là candidate để tránh transform lồng nhau.
- Cleanup khi đổi trang hoặc thay đổi reduced-motion: ngắt observer, dừng animation và khôi phục inline opacity/transform/will-change gốc. Lỗi animation trả về nội dung mặc định; thiếu IntersectionObserver thì bỏ hiệu ứng.
- Header dùng scroll listener passive + requestAnimationFrame; chỉ đổi màu viền, nền và shadow, không đổi chiều cao hoặc vị trí layout. Không tạo header co giãn gây CLS.
- FAQ giữ native details/summary. Height transition chỉ bật khi trình duyệt hỗ trợ cả `::details-content` và `interpolate-size`; trình duyệt khác giữ thao tác native. Không chặn bàn phím hoặc áp max-height cắt nội dung.
- Hover ảnh chỉ dành cho thiết bị hover/fine pointer. Reduced-motion bỏ reveal, hover translation/zoom và nội suy FAQ. Nút vẫn có màu, focus outline và ngữ nghĩa để nhận biết trạng thái.
- Không dùng template/page-exit wrapper: navigation không cần chờ animation; tránh giữ route cũ hoặc remount form làm mất dữ liệu.
- Không đổi cỡ chữ hoặc mật độ nội dung. Main vẫn kiểm tra desktop/mobile, keyboard, reduced-motion, lỗi JS và hiệu năng với bản build mới.

## Nguồn chính thức đã đọc

- [Motion useAnimate](https://motion.dev/docs/react-use-animate): scoped animation controls và cleanup khi unmount.
- [Motion useReducedMotion](https://motion.dev/docs/react-use-reduced-motion): hook phản hồi theo thiết lập hệ điều hành.
- [Motion useInView](https://motion.dev/docs/react-use-in-view): once/viewport semantics; dự án dùng một native IntersectionObserver để điều phối nhiều mục thay vì hook cho từng phần tử DOM server-rendered.
- [MDN ::details-content](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/::details-content): pseudo-element cho phần nội dung details.
- [MDN interpolate-size](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/interpolate-size): tính năng có mức hỗ trợ hạn chế, nên cần feature detection và native fallback.

## Kiểm chứng

Kết quả thực tế và giới hạn được ghi ở [bằng chứng đợt cải thiện](content-motion-refresh-2026-11-10.md). `tests/e2e/motion.spec.ts` kiểm tra reveal hoàn tất, header, reduced-motion, hover/play/pause, một video hoạt động, không JavaScript, cảm ứng, FAQ bàn phím và thiếu IntersectionObserver. Không tự coi đây là chứng minh mọi trình duyệt hoặc thiết bị vật lý.
