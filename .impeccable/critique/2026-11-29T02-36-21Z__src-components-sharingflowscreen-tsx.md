---
target: Goc se chia web (SharingFlowScreen)
total_score: 20
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 3
target_identity: "file:/home/nyatto/Projects/mindcare/Project-cuoi-ki-_-frontend-/src/components/SharingFlowScreen.tsx"
target_fingerprint: "sha256:aa1b60774ec4247e280881031a55c214d36f7668ea8d4f90c0445c043c5f6817"
target_path: /home/nyatto/Projects/mindcare/Project-cuoi-ki-_-frontend-/src/components/SharingFlowScreen.tsx
timestamp: 2026-11-29T02-36-21Z
slug: src-components-sharingflowscreen-tsx
---
Method: dual-agent (A: 0ceb30bc-4587-4c06-8077-b8ad3ce7d388 · B: f81a9d52-7c8a-43da-988c-fc1cde85e406)

### Design Health Score (Nielsen's 10 Heuristics)

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | Bộ đếm ký tự hồi đáp bản desktop hiển thị `{replyText.length} / 500` trong khi cho phép nhập tới 2000 ký tự (`SharingFlowScreen.tsx:2008, 2014`); bài bị ẩn bởi kiểm duyệt vẫn âm thầm chuyển về `mine` kèm toast chung chung `"Đã lưu tâm sự"` (`line 551-553`). |
| 2 | Match System / Real World | 2 | Nút `"Đốt thư"` thực tế chỉ ẩn cục bộ trong `localStorage` (`line 524, 1336`); nút `"Đồng cảm"` không gửi phản hồi thật (`line 1914`); Chuông thông báo trên header lại mở một lá thư ngẫu nhiên thay vì danh sách thông báo (`line 812-835`); thuật ngữ kỹ thuật `(CW)`, `(Content Warning)`, `Cổng Chuyên Gia (HITL)` lọt vào giao diện. |
| 3 | User Control and Freedom | 2 | Toàn bộ 8 modal/popover không đóng được bằng phím `Esc` và không có focus trap; không có Undo sau khi `"Đốt thư"` hoặc ẩn thư; bấm chuông trên header tự chuyển khỏi màn hình hiện tại. |
| 4 | Consistency and Standards | 1 | Tồn tại 2 giao diện đọc thư khác nhau (`paperMailboxView='letter'` vs `route='letter-read'`); luồng bản nháp riêng bỏ hoàn toàn khung hòm thư để chuyển sang layout wireframe khác; trùng lặp nút avatar (sidebar và header); trộn `window.confirm()` gốc của trình duyệt với modal tùy chỉnh; pha trộn 4 phong cách minh họa lệch tông. |
| 5 | Error Prevention | 3 | Có lưu nháp tự động (`sessionStorage`), khóa chống gửi trùng và disable khi rỗng — nhưng `"Đốt thư"` không có xác nhận, bộ đếm `/ 500` gây hiểu nhầm, và mục `"Báo cáo cuộc trò chuyện (chưa khả dụng)"` vẫn hiện dạng nút đỏ bấm được (`line 2858`). |
| 6 | Recognition Rather Than Recall | 2 | Màn hình `reply-compose` ẩn mất lá thư gốc khi đang viết hồi đáp (`line 2002-2019`); `"Soạn bản nháp riêng"` bị giấu trong menu avatar; nút `"Xem tâm sự gốc"` trong `archive` không ghi nhận đang bấm vào thẻ nào (`line 1178, 1213, 1245`). |
| 7 | Flexibility and Efficiency | 1 | Không có phím tắt desktop (`Cmd/Ctrl+Enter`, `Esc`); không có tìm kiếm/lọc trong `"Thư của tôi"`; bỏ qua thư phải chờ animation 900ms không thể hủy. |
| 8 | Aesthetic and Minimalist Design | 2 | Bảng màu ấm áp và Mochi dễ mến, nhưng khay nút hành động đè lên tay Mochi và miệng hòm thư; GIF chạy vô hạn + `.button-glow-pulse` vô hạn + bong bóng nảy (`mochi-bubble-bounce`) gây rối mắt; bụi cây SVG góc trái bị khuất sau sidebar. |
| 9 | Error Recovery | 3 | Có banner lỗi inline kèm nút `"Tải lại hòm thư"` (`line 1441`) và toast không làm mất nội dung đang viết; thiếu thông báo validation inline và hướng dẫn khi bài bị kiểm duyệt ẩn. |
| 10 | Help and Documentation | 2 | Modal `"Cách hoạt động"` viết rõ ràng (`line 2763-2769`), nhưng bị ẩn vào menu `...` dưới 1200px và vắng mặt theo ngữ cảnh ngay trong màn viết tâm sự ẩn danh (`anonymous-compose`) nơi người dùng cần trấn an nhất. |
| **Total** | | **20/40** | **Acceptable (mức thấp — cần cải thiện đáng kể trước khi người dùng hài lòng)** |

### Design Specificity Verdict

- **LLM assessment:** Ý tưởng cốt lõi — hòm thư giấy tông kem/xanh rừng ấm áp có Mochi trông coi, nhận từng lá thư ẩn danh thay vì lướt feed vô tận — có bản sắc rất riêng cho sản phẩm chăm sóc sức khỏe tinh thần. Tuy nhiên, **bản chuyển thể lên web desktop đang nửa vời**: nó nhét các khung dọc của mobile vào một sân khấu cố định cao 560–630px với thanh pill nổi dưới đáy, ghép thêm luồng bản nháp riêng mang giao diện wireframe lạc quẻ, pha 4 phong cách đồ họa khác nhau và còn sót các tương tác giả/lỗi. Cảm giác chung giống bản prototype mobile kéo giãn ra màn hình rộng hơn là một không gian web desktop được thiết kế có chủ đích.
- **Deterministic scan:** Quét trực tiếp 3 file mục tiêu (`SharingFlowScreen.tsx`, `DesktopMailboxStage.tsx`, `LetterboxArtwork.tsx`) cho **0 lỗi**. Quét rộng toàn bộ `src/` phát hiện **4 cảnh báo advisory (`bounce-easing`)**, trong đó **1 cảnh báo thật sự thuộc luồng mục tiêu**: `.mochi-bubble-bounce` (`src/index.css:576`) được dùng trực tiếp trên bong bóng trạng thái ở `SharingFlowScreen.tsx:1450` (xác nhận độc lập nhận xét của Assessment A về sự rối mắt do chuyển động nảy/nhấp nháy chồng chéo). 3 cảnh báo còn lại (`MochiIllustrations.tsx:22`, `index.css:677`, `WeeklyRecapOverlay.css:178`) nằm ngoài phạm vi màn hình này.
- **Visual overlays:** Không khả dụng (môi trường không có binary Chromium/Chrome cho `impeccable detect` URL scan và `live-server` bị bỏ qua để không sửa file HTML dự án). Đánh giá trực quan được thực hiện qua phân tích hình học layout + tài nguyên ảnh thực tế (`mochi-mailbox-desktop.gif`, `paper-mailbox-bg.png`).

### Overall Impression

Ý tưởng "hòm thư chậm rãi từng lá một" rất ấm áp và hợp với MindCare, nhưng bản web hiện tại mắc 3 vấn đề lớn: **tương tác lỗi/giả ngay ở luồng chính**, **bố cục desktop bị ép trong khung 600px chật hẹp đè lên nhân vật Mochi**, và **kiến trúc thông tin/chrome bị phân mảnh** (trùng avatar, chuông thông báo gây hiểu nhầm, 2 kiểu màn đọc thư). Cơ hội lớn nhất là thiết kế lại bố cục desktop thoáng hai cột (trái hiển thị Mochi hoặc lá thư gốc, phải là thao tác/khung viết hồi đáp) và dọn sạch các nút giả/lỗi.

### What's Working

1. **Nhịp đọc từng lá thư một (`SharingFlowScreen.tsx:1572-1575`):** Thay feed cộng đồng vô tận bằng cơ chế bốc từng lá thư (`Nhận một lá thư` / `Chuyền đi`) giúp giảm quá tải cảm xúc và tránh tâm lý so sánh.
2. **Cổng cảnh báo nội dung tôn trọng sự đồng thuận (`ContentWarningBox`, `lines 219-260`):** Ẩn nội dung nhạy cảm sau nút mở chủ động (`"Mình sẵn sàng — Bấm để mở xem nội dung"`).
3. **Bảo toàn bản nháp & trạng thái bất đồng bộ tốt (`lines 283-302, 344-349, 1441`):** Tự lưu nháp vào `sessionStorage`, khóa chống double-submit, có shimmer skeleton và nút `"Tải lại hòm thư"` khi lỗi mạng.

### Priority Issues

1. **[P0] Lỗi xem thư gốc trong Hộp lưu trữ, nút "Đồng cảm" giả và lỗi bộ đếm `/ 500` bản desktop**
   - **What:** Trong `archive`, bấm thẻ hồi đáp không cập nhật `activeReplyId` nên nút `"Xem tâm sự gốc"` mở sai bài (`lines 1175-1246`); nút `"Đồng cảm"` không thực hiện hành động thật mà chỉ hiện toast bảo đi trả lời (`lines 1913-1920`); khung trả lời desktop hiển thị `/ 500` nhưng thực tế cho nhập 2000 ký tự (`lines 2008, 2014`); menu còn để nút đỏ `"Báo cáo cuộc trò chuyện (chưa khả dụng)"` (`lines 2849-2859`).
   - **Why it matters:** Làm vỡ niềm tin ngay ở các thao tác giàu cảm xúc nhất của người dùng.
   - **Fix:** Lưu `previewedReplyPostId` khi bấm từng thẻ archive; nối `"Đồng cảm"` với API/trạng thái thật hoặc bỏ nút đó để `"Trả lời thư"` rộng toàn phần; sửa bộ đếm dòng 2008 thành `/ 2000`; gỡ mục báo cáo chưa hoàn thiện khỏi menu.
   - **Suggested command:** `$impeccable harden`

2. **[P1] Bố cục sân khấu desktop bị khóa chiều cao cố định, đè lên Mochi và chật chội**
   - **What:** `<main>` bị khóa `md:h-[560px] lg:h-[600px] xl:h-[630px]` với `overflow-hidden` (`line 886`). Trên hub, khay nút ~180px đè lên tay Mochi và miệng hòm thư, còn 2 tia SVG `-left-8`/`-right-8` (`lines 1522-1556`) thò sát/cắt vào viền khay; các thẻ đọc/viết bị ép vào `max-h-[58vh]` có thanh cuộn nhỏ trong khi bên dưới màn hình thừa khoảng trống; bụi cây góc trái (`fixed bottom-0 left-0 z-0`, `line 2668`) bị che khuất sau sidebar; ở chiều rộng 1024px, header 5 nút bóp nghẹt tiêu đề gây cắt chữ `...` và ảnh GIF bị crop ~28% hai bên.
   - **Why it matters:** Lãng phí diện tích màn hình rộng của web desktop, che mất nhân vật chủ đạo và buộc người dùng phải cuộn trong khung chật.
   - **Fix:** Chuyển sang bố cục desktop 2 cột hoặc bố cục linh hoạt (`min-h-[600px]`, bỏ `overflow-hidden` cứng); đặt Mochi tách khỏi vùng nút bấm; ở `reply-compose` chia 2 cột desktop (trái hiển thị lá thư gốc, phải là ô viết hồi đáp) để xóa gánh nặng trí nhớ ngắn hạn; bỏ hiệu ứng nhấp nháy vô hạn `.button-glow-pulse`.
   - **Suggested command:** `$impeccable layout`

3. **[P1] Kiến trúc thông tin & khung giao diện bị phân mảnh**
   - **What:** Header của `SharingFlowScreen` lặp lại nút Avatar đã có ở `DesktopSidebar`, có nút Chuông thông báo nhưng bấm vào lại mở thư ngẫu nhiên (`line 812-835`), tồn tại 2 giao diện đọc thư khác nhau (`paperMailboxView='letter'` vs `route='letter-read'`), dùng `window.confirm()` gốc (`lines 576, 597`), và luồng `"Soạn bản nháp riêng"` (`lines 2438-2663`) chuyển sang giao diện wireframe hoàn toàn khác dù không thể gửi tin.
   - **Why it matters:** Người dùng phải học lại cách điều hướng giữa các màn hình trong cùng một tính năng và dễ bị bất ngờ khi bấm nhầm.
   - **Fix:** Bỏ nút Avatar trùng và nút Chuông gây hiểu nhầm trên header (chỉ giữ thanh chuyển `Hòm thư` / `Thư của tôi` / `Hộp lưu trữ` + `Cách hoạt động`); hợp nhất 2 màn đọc thư thành 1 component thống nhất; thay `window.confirm()` bằng modal xác nhận đúng hệ thiết kế; chuyển hoặc ẩn luồng bản nháp riêng sang mục `Người tin cậy`.
   - **Suggested command:** `$impeccable distill`

4. **[P1] Lỗi trợ năng (Accessibility) và độ tương phản màu dưới chuẩn WCAG AA**
   - **What:** Chữ tiêu đề mục 11.5px dùng `text-[var(--color-secondary)]` (`#E78A45`) trên nền trắng ở 6 màn desktop chỉ đạt tương phản ~2.6:1 (dưới chuẩn 4.5:1, dù `index.css:55` đã định nghĩa `--color-secondary-text: #A7683F`); placeholder độ mờ 55% chỉ đạt ~2.2:1; toàn bộ 8 modal/popover thiếu `role="dialog"`, `aria-modal`, phím `Esc` và focus trap; `<main>` lồng trong `<main>` của `App.tsx:387`; textarea dùng `outline-none` làm mất vòng focus bàn phím.
   - **Why it matters:** Khó đọc với người thị lực yếu và gây kẹt hoàn toàn với người dùng bàn phím/screen reader.
   - **Fix:** Đổi sang `text-[var(--color-secondary-text)]` trên nền sáng; thêm `focus-visible:ring-2`; chuẩn hóa `role="dialog"`, `Esc` đóng modal và trả focus; đổi `<main>` bên trong thành `<section>`.
   - **Suggested command:** `$impeccable audit`

5. **[P2] Ngôn từ cảm xúc chưa tinh tế và lệch phong cách minh họa**
   - **What:** Nút `"Đốt thư"` kèm icon lửa (`line 1336`) nghe nặng nề và mâu thuẫn với thực tế chỉ ẩn cục bộ; màn viết tâm sự ẩn danh (`anonymous-compose`) mở đầu bằng nhãn khô khan và thiếu 1 dòng trấn an về ẩn danh/hỗ trợ khủng hoảng; màn `post-complete` dùng `LetterboxArtwork` (sprite pixel + khung CSS) lệch hẳn so với phong cách vẽ tay mềm mại của Mochi GIF; màn cảm ơn `renderReplyComplete` (`line 2049`) là dead code không bao giờ được gọi.
   - **Why it matters:** Làm hụt trải nghiệm cảm xúc ở hai khoảnh khắc quan trọng nhất (lúc bắt đầu mở lòng và lúc gửi xong).
   - **Fix:** Đổi `"Đốt thư"` thành `"Ẩn khỏi hòm thư"` kèm toast Undo; thêm dòng trấn an ẩn danh nhẹ nhàng trong `anonymous-compose`; đồng bộ minh họa ở `post-complete`; kích hoạt lại trạng thái hoàn tất ấm áp sau khi gửi hồi đáp.
   - **Suggested command:** `$impeccable polish`

### Persona Red Flags

- **Jordan (Người mới / Sinh viên đang cần sẻ chia):** Bấm chuông thông báo bị đẩy thẳng vào thư ngẫu nhiên; bấm `"Đồng cảm"` không có tác dụng; thấy `"Đốt thư"` lo sợ xóa mất thư của người lạ; gặp thuật ngữ `(CW)`, `(Content Warning)`, `Cổng Chuyên Gia (HITL)`; thiếu lời trấn an khi đối diện khung viết ẩn danh trống.
- **Alex (Người dùng thao tác nhanh trên desktop):** Không bấm `Esc` đóng modal hay `Cmd/Ctrl+Enter` gửi thư được; bị ép chờ animation 900ms mỗi lần bấm `Chuyền đi` và 820ms/650ms mỗi lần mở/đóng thư trong `Thư của tôi`; không có tìm kiếm/lọc; bị rối bởi bộ đếm `/ 500` trên desktop.
- **Sam (Người dùng bàn phím / cần trợ năng):** Gặp `<main>` lồng nhau và thiếu heading `<h2>` trên desktop; không đọc rõ tiêu đề cam `#E78A45` (~2.6:1) và placeholder (~2.2:1); mất dấu con trỏ bàn phím do `outline-none` và không đóng được popover/modal bằng `Esc`.

### Minor Observations

- Dead code: `renderReplyComplete` (`SharingFlowScreen.tsx:2049-2120`) có route ở dòng 2693 nhưng không nơi nào gọi `setRoute('reply-complete')`.
- `DesktopSidebar.tsx:424, 431` hardcode chữ cái avatar `"M"` và dòng `"Sinh viên năm 3"`.
- `SharingFlowScreenProps` khai báo `riskSnapshot`, `onRiskSnapshotUpdate`, `onOpenCrisisSupport` (`lines 132-134`) nhưng `App.tsx:432` không truyền vào.
- Popover `showDesktopOverflow` (`line 783`) và `showAvatarMenu` (`line 851`) không tự đóng khi click ra ngoài.
- `index.css` lặp lại block `@media (prefers-reduced-motion: reduce)` 2 lần (`lines 40-47` và `133-142`).

### Questions to Consider

1. Nếu bản web desktop bỏ khung hộp 600px kiểu mobile và chuyển sang bố cục 2 cột thoáng đãng (giữ lá thư gốc ở bên trái khi viết hồi đáp ở bên phải, và đặt Mochi tách khỏi cụm nút bấm), trải nghiệm viết thư sẽ nhẹ nhàng hơn bao nhiêu?
2. Luồng `"Soạn bản nháp riêng cho người tin cậy"` (hiện chưa gửi được và mang giao diện khác hẳn) có thực sự nên nằm trong Hòm thư ẩn danh hay nên tách về mục `Người tin cậy`?
3. Với một không gian tĩnh lặng cho sức khỏe tinh thần, có nên bỏ hiệu ứng nút nhấp nháy vô hạn và bong bóng nảy để dành chuyển động cho những khoảnh khắc có ý nghĩa (mở phong bì, gửi thuyền giấy)?
