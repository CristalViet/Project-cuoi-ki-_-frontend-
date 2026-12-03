---
target: trang chat dự án mindcare (src/components/MindCareAIScreen.tsx)
total_score: 18
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 3
target_identity: "file:/home/nyatto/Projects/mindcare/Project-cuoi-ki-_-frontend-/src/components/MindCareAIScreen.tsx"
target_fingerprint: "sha256:70341a832774d8eb8cd3b10aa12b56423e417be2276ff255b9c0ca58b1534fe9"
target_path: /home/nyatto/Projects/mindcare/Project-cuoi-ki-_-frontend-/src/components/MindCareAIScreen.tsx
timestamp: 2026-12-02T01-27-55Z
slug: src-components-mindcareaiscreen-tsx
---
Method: dual-agent (A: 61bdd715-aefa-450f-8cb6-2eeb68edbca7 · B: 722798fc-a189-4f8f-a26a-5759ef44892d)

## Design Health Score

**Surface Mode**: Operate (toàn bộ 10 heuristics của Nielsen đều áp dụng, điểm tối đa **40**).

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | **2** | Trạng thái gửi tin và nhận diện giọng nói tốt, nhưng `isStreaming` (`App.tsx:586`) gộp cả `chat.busy` khiến bấm "Hữu ích" hoặc đổi tên cũng hiện `"Đang chờ phản hồi…"` và bóng đang nghĩ; `App.tsx:342` hardcode `riskAvailable={false}` ở `DesktopSidebar` (luôn hiện `"Chưa đánh giá"` kể cả ở mức L4); `inputText` giữ nguyên trong ô nhập cho đến khi AI trả lời xong (`MindCareAIScreen.tsx:437`). |
| 2 | Match System / Real World | **2** | Giọng điệu đồng hành tiếng Việt ấm áp bị phá vỡ bởi thuật ngữ kỹ thuật/lâm sàng lộ ra ngoài: `Layer 4 Verified` (`L1269`), mã mức rủi ro `L0–L4` (`L118–142`), `PHQ-2 / GAD-2` (`L751`), `Cổng Chuyên Gia (HITL)` (`DesktopSidebar.tsx:326`), `Máy chủ đang dùng phản hồi dự phòng` (`L1257`). |
| 3 | User Control and Freedom | **2** | `select-none` trên root container (`L887, L1030`) chặn người dùng bôi đen/copy tin nhắn; `renderPrivacyModal` (`L830–880`) và `CrisisSafeModeDrawer` (`L25–44`) thiếu đóng bằng `Esc`/backdrop; đổi tab làm reset `viewMode` về `'landing'` (`L232`); âm thanh thư giãn không dừng khi unmount (`L277–284`). |
| 4 | Consistency and Standards | **1** | Phân mảnh giao diện nặng: `ChatControls` và `CrisisSafeModeDrawer` dùng nút thô/không style (`CrisisSafeModeDrawer.tsx:27, 33`) lệch hẳn hệ thống nút bo tròn mềm; nút `more_vert` (`L1086`) mở thẳng Privacy Modal thay vì menu tùy chọn; card landing mobile (`L1012`) báo chỉ lưu trên thiết bị trong khi desktop sidebar (`L524`) và `ChatControls` lại hiển thị phiên lưu trên server; mức rủi ro giữa `DesktopSidebar` và header chat mâu thuẫn nhau. |
| 5 | Error Prevention | **2** | Xác nhận trước khi xóa (`ChatControls.tsx:32–38`), gửi idempotent theo `clientMessageId` (`useChat.ts:118`) và kiểm tra đủ câu hỏi sàng lọc (`AdaptiveScreeningCard.tsx:238`) tốt, nhưng chip gợi ý nhanh (`L691`) gửi tin ngay khi chạm 1 lần nằm sát ô nhập và việc giữ chữ trong ô nhập đến khi AI xong (`L437`) dễ gây sửa/gửi nhầm. |
| 6 | Recognition Rather Than Recall | **2** | Sidebar phụ trên desktop không liệt kê danh sách phiên trò chuyện mà chỉ hướng dẫn người dùng quay lên thanh `<select>` trên cùng (`L519–534`); mã `L0–L4` không giải thích; nhiều nút chỉ có icon (`psychology_alt` `L743`, `shield_with_heart` `L905`, `more_vert` `L1086`) thiếu nhãn chữ rõ ràng. |
| 7 | Flexibility and Efficiency | **2** | Hỗ trợ `Enter` gửi / `Shift+Enter` xuống dòng và nhập giọng nói `vi-VN`, nhưng thiếu phím tắt cho tạo chat mới, chuyển phiên, đóng modal (`Esc`), không copy được tin nhắn do `select-none`, và người dùng quay lại tab chat luôn bị chặn bởi màn `'landing'`. |
| 8 | Aesthetic and Minimalist Design | **1** | Quá tải chrome nghiêm trọng: 2 sidebar song song trên desktop (`548–572px`), thanh CRUD `ChatControls` nằm trên `<header>`, banner rủi ro, pill check-in, `MochiRestingBanner` cao `160px`, thanh đánh giá 3 nút dưới mỗi tin AI, 2 card tĩnh cố định cuối cuộc trò chuyện, hàng chip gợi ý và footer 5 link cùng tranh chấp không gian với tin nhắn. |
| 9 | Error Recovery | **2** | Banner thử lại trong `useChat` (`ChatControls.tsx:44–47`) và thông báo lỗi micro (`L359–406`) rõ ràng, nhưng `AdaptiveScreeningCard.tsx:64` hiển thị lỗi tải dạng ngõ cụt (không có nút thử lại/đóng) và `handleSubmit` (`L76–89`) thiếu `catch` nên lỗi gửi bị nuốt im lặng. |
| 10 | Help and Documentation | **2** | Có disclaimer, modal quyền riêng tư và gợi ý check-in, nhưng không có giải thích ngữ cảnh cho `L0–L4`, `Phao an toàn`, `Cho phép Mochi hỏi thêm`, hay ý nghĩa điểm `PHQ-2 / GAD-2`. |
| **Total** | | **18/40** | **Poor (12–19)** |

## Design Specificity Verdict

**Đánh giá LLM**: Giao diện có **bản sắc thương hiệu được đầu tư riêng cho MindCare** (bảng màu giấy ấm `#FAF7EE` + xanh rừng `#1F5C43` + cam đào `#E78A45`, font `Be Vietnam Pro` tối ưu tiếng Việt, linh vật mầm cây **Mochi**, chip chủ đề sát sinh viên Việt Nam, luồng đồng thuận check-in và sàng lọc thích ứng PHQ-2/GAD-2 → PHQ-9/GAD-7), nhưng phần lõi cảm xúc đó đang bị **lấn át bởi lớp chrome quản trị/kỹ thuật ghép thêm**: thanh CRUD `ChatControls` thô nằm trên cả `<header>`, xung đột 2 sidebar song song trên desktop (sidebar trong thậm chí không hiện danh sách phiên chat), thanh QA 3 điều khiển dưới mỗi tin nhắn AI, thuật ngữ nội bộ (`Layer 4 Verified`, `L0–L4`, `HITL`), và 2 card tĩnh cứng luôn ghim dưới cuối cuộc trò chuyện.

**Quét tự động (Deterministic scan)**:
- Target chính (`src/components/MindCareAIScreen.tsx`, `src/components/ChatControls.tsx`): **0 lỗi chính, 0 cảnh báo advisory** (exit code `0`).
- Component nhập trực tiếp (`AdaptiveScreeningCard.tsx`, `LoadingButton.tsx`, `MochiIllustrations.tsx`): **0 lỗi chính, 1 advisory** — `bounce-easing` (`animate-bounce` trên bong bóng tim của `MochiLandingHero`, `MochiIllustrations.tsx:22`, true positive mức nhẹ vì là hoạt họa linh vật trang trí).
- Ngữ cảnh toàn cục (`index.html`, `src/index.css`): **1 warning, 2 advisory** (exit code `2`):
  - `cream-palette` (`index.html:28`, `bg-[#FAF7EE]`): true positive có ngữ cảnh thương hiệu (nền giấy ấm có chủ đích đi cùng xanh rừng `#1F5C43`, không phải lỗi mặc định).
  - `bounce-easing` (`src/index.css:576`, `mochiBubbleBounce`): true positive mức advisory nhưng không dùng trong `MindCareAIScreen.tsx`.
  - `bounce-easing` (`src/index.css:677`, `sproutBounce`): **false positive** (khớp theo tên `Bounce`, thực tế dùng `ease-in-out` 1 nhịp cho chấm đang gõ).

**Visual overlays**: Bỏ qua hiển thị overlay trình duyệt do `src/App.tsx:66` khóa toàn bộ ứng dụng sau `AuthScreen` (cần phiên đăng nhập backend thực tế) và không có dev server/phiên trình duyệt đang chạy; sử dụng kết quả quét CLI tĩnh làm tín hiệu tất định.

## Overall Impression

Trang chat MindCare có nền tảng thẩm mỹ thương hiệu, tính đồng cảm văn hóa và kiến trúc đồng bộ dữ liệu rất tốt, nhưng trải nghiệm thực tế bị bóp nghẹt bởi quá nhiều thanh công cụ thừa, xung đột bố cục 2 sidebar và khoảng trống nghiêm trọng ở luồng khủng hoảng (Crisis Safe Mode) cùng khả năng tiếp cận (accessibility). Cơ hội lớn nhất là **dọn gọn toàn bộ chrome quản trị về đúng một ngăn quản lý phiên thống nhất**, làm sạch ngôn ngữ kỹ thuật khỏi vùng hội thoại và hoàn thiện `CrisisSafeModeDrawer` thành điểm tựa an toàn thật sự.

## What's Working

1. **Ngôn ngữ thị giác ấm áp, mang bản sắc Việt Nam (`src/index.css:49–73`, `MindCareAIScreen.tsx:81–112`, `MochiIllustrations.tsx`)**: Bảng màu kem – xanh rừng – cam đào, `Be Vietnam Pro`, bộ minh họa Mochi và các gợi ý gần gũi sinh viên (`Áp lực đồ án & deadline`, `Khó ngủ mấy đêm nay`, `Hướng dẫn thở 4-7-8`) tạo cảm giác an toàn, không lạnh lẽo như chatbot y tế thông thường.
2. **Cơ chế đồng bộ hội thoại bền bỉ và nhập giọng nói tiếng Việt (`src/hooks/useChat.ts:36–149`, `MindCareAIScreen.tsx:345–421`)**: Gửi tin idempotent theo `clientMessageId`, tự đối soát sau tải lại trang, cùng Web Speech API `vi-VN` kèm thông báo lỗi chi tiết, dễ hiểu (`not-allowed`, `no-speech`, trình duyệt không hỗ trợ).
3. **Minh bạch quyền riêng tư và công cụ chăm sóc có cấu trúc (`MindCareAIScreen.tsx:1143–1175`, `ChatControls.tsx:56–82`, `AdaptiveScreeningCard.tsx`)**: Hiển thị rõ dữ liệu check-in có đang chia sẻ với AI không, cho phép chỉnh sửa/xác nhận trước khi lưu `ChatProposal`, và hỗ trợ sàng lọc 2 giai đoạn PHQ-2/GAD-2 → PHQ-9/GAD-7.

## Priority Issues

### 1. [P0] Ngăn Phao An Toàn (Crisis Safe Mode) chưa được style, thiếu hotline 1 chạm và hiển thị sai mức rủi ro
- **What**: `CrisisSafeModeDrawer.tsx:25–44` dùng các nút `<button>` thô không có style (`✕`, `Chỉnh sửa kế hoạch`, `Mở bài tập thở`), không hỗ trợ đóng bằng `Esc`/backdrop và không đặt hotline khẩn cấp ngay trong ngăn. Các số khẩn cấp (`115`, `111`, `096 306 1414`, `1900 1267`) chỉ nằm ở footer chữ `10.5px` (`MindCareAIScreen.tsx:802–826`), trong khi `App.tsx:342` hardcode `riskAvailable={false}` khiến `DesktopSidebar` luôn hiện `"Chưa đánh giá"` ngay cả khi người dùng ở mức L4.
- **Why it matters**: Với ứng dụng sức khỏe tâm thần, luồng khủng hoảng là luồng an toàn tối quan trọng; nút bấm thô, vùng chạm quá nhỏ và trạng thái rủi ro mâu thuẫn làm mất niềm tin và cản trở việc tìm trợ giúp lúc khẩn cấp.
- **Fix**: Style toàn bộ nút trong `CrisisSafeModeDrawer` thành pill tương phản cao kích thước ≥44px có focus ring, thêm đóng bằng `Esc` + click nền, đặt thẻ gọi nhanh 1 chạm (`115`, `111`, `096 306 1414`, `1900 1267`) lên đầu ngăn, và truyền `riskAvailable={riskSnapshot.available !== false}` tại `App.tsx:342`.
- **Suggested command**: `$impeccable harden`

### 2. [P1] Quá tải chrome và xung đột 2 sidebar trên desktop bóp nghẹt vùng trò chuyện
- **What**: Trên desktop (`lg:`), `DesktopSidebar` (`252px`) + `renderDesktopSidebar()` (`296–320px`) chiếm `548–572px` nhưng sidebar trong không hiển thị danh sách phiên trò chuyện mà chỉ dẫn người dùng lên thanh `ChatControls`. Phía trên luồng tin nhắn còn chồng thêm `ChatControls` (6 điều khiển), sticky `<header>`, banner rủi ro, pill check-in và `MochiRestingBanner` (`160px`).
- **Why it matters**: Hơn một nửa chiều cao màn hình mobile và hơn một nửa chiều rộng laptop bị chiếm bởi khung điều khiển lặp lại, khiến trải nghiệm trò chuyện chật chội và phân tán sự chú ý.
- **Fix**: Gỡ thanh `ChatControls` khỏi đầu trang; biến `renderDesktopSidebar()` thành danh sách phiên trò chuyện thực sự có thể bấm chọn (và dùng drawer trượt trên mobile); gom `Đổi tên`, `Xóa`, `Đồng bộ`, `Cho phép Mochi hỏi thêm` vào một menu overflow của nút `more_vert`; chỉ hiện `MochiRestingBanner` khi `messages.length === 0`.
- **Suggested command**: `$impeccable distill`

### 3. [P1] Thuật ngữ kỹ thuật/lâm sàng và thanh QA dưới mỗi tin nhắn phá vỡ sự an toàn cảm xúc
- **What**: Giao diện lộ `Layer 4 Verified` (`MindCareAIScreen.tsx:1269`), `Máy chủ đang dùng phản hồi dự phòng` (`L1257`), mã `L0–L4` (`L118–142`), `Cổng Chuyên Gia (HITL)` (`DesktopSidebar.tsx:326`), và lặp lại thanh `ChatFeedbackControls` (`Hữu ích`, `Chưa hữu ích`, cùng `<select>` 4 lựa chọn, `ChatControls.tsx:84–97`) dưới *mọi* tin nhắn của AI.
- **Why it matters**: Biến từng phản hồi đồng cảm thành biểu mẫu chấm điểm QA kèm thuật ngữ kỹ thuật làm người dùng đang tổn thương cảm thấy bị đánh giá/thử nghiệm thay vì được lắng nghe.
- **Fix**: Đổi `L0–L4`, `Layer 4 Verified` và thông báo dự phòng sang tiếng Việt tự nhiên, ấm áp; thu gọn phản hồi tin nhắn thành 2 icon thích/không thích nhẹ nhàng và chỉ hiện trạng thái gợi ý khi tin nhắn thực sự chứa đề xuất hành động.
- **Suggested command**: `$impeccable clarify`

### 4. [P1] Lỗi trạng thái tương tác, khóa chọn văn bản và khoảng trống Accessibility
- **What**: `select-none` trên container gốc (`MindCareAIScreen.tsx:887, L1030`) chặn copy nội dung tin nhắn; `inputText` chỉ xóa *sau khi* AI trả lời xong (`L437`); `isStreaming` (`App.tsx:586`) gộp `chat.busy` nên bấm "Hữu ích" cũng hiện bong bóng Mochi đang nghĩ (`L1417`); `renderPrivacyModal` (`L830–880`) thiếu `role="dialog"`, `aria-modal="true"`, `Esc`/backdrop dismiss và `aria-label` nút đóng; luồng tin (`L1179`) thiếu `aria-live="polite"`, `<textarea>` (`L757`) thiếu `aria-label`; `AdaptiveScreeningCard.tsx:64, 76–89` thiếu nút thử lại khi lỗi tải và thiếu `catch` khi gửi.
- **Why it matters**: Người dùng không thể copy lời khuyên hữu ích, dễ hiểu nhầm tin nhắn chưa gửi, người dùng bàn phím/trình đọc màn hình bị kẹt hoặc không nghe thấy tin nhắn mới, và lỗi sàng lọc không có đường thoát.
- **Fix**: Bỏ `select-none` khỏi vùng tin nhắn; xóa `inputText` ngay khi gửi (chỉ khôi phục nếu lỗi validation); tách `isSendingTurn` khỏi `chat.busy`; bổ sung đầy đủ ARIA + `Esc`/backdrop cho modal; thêm `aria-live="polite"` cho danh sách tin nhắn và `aria-label` cho ô nhập; thêm `catch` và nút thử lại/đóng cho `AdaptiveScreeningCard`.
- **Suggested command**: `$impeccable audit`

### 5. [P2] Hai card tĩnh cố định cuối cuộc trò chuyện và thông báo lưu trữ mâu thuẫn nhau
- **What**: "Gợi ý cho bạn" (3 mục checklist cứng) và "Bài tập thư giãn" luôn ghim dưới cuối mọi cuộc trò chuyện (`MindCareAIScreen.tsx:1301–1415`) bất kể nội dung chat hay trạng thái khủng hoảng. Đồng thời, màn hình landing mobile (`L1010–1014`) ghi `"Lịch sử cuộc trò chuyện riêng chưa khả dụng. Tin nhắn hiện tại được lưu trên thiết bị này"` — mâu thuẫn trực tiếp với `ChatControls` và desktop sidebar (`L524`).
- **Why it matters**: Gợi ý cứng lặp lại không liên quan đến điều người dùng vừa tâm sự làm Mochi giống kịch bản máy móc, còn thông tin lưu trữ mâu thuẫn làm giảm độ tin cậy về quyền riêng tư.
- **Fix**: Xóa dòng thông báo lưu trên thiết bị đã lỗi thời (`L1010–1014`) và thống nhất mô tả lưu trữ; chỉ render card gợi ý/thư giãn khi đi kèm payload tin nhắn AI hoặc đưa vào ngăn "Công cụ nhanh" có thể thu gọn.
- **Suggested command**: `$impeccable polish`

## Persona Red Flags

- **Jordan (Người dùng lần đầu)**: Vừa vào đã gặp thanh CRUD `ChatControls` thô phía trên logo Mochi (`MindCareAIScreen.tsx:891`); đọc thấy thông báo "chỉ lưu trên thiết bị" trên mobile (`L1012`) nhưng trên đầu lại có dropdown danh sách phiên; gặp các mã khó hiểu (`An toàn · L0`, `PHQ-2 / GAD-2`, `Layer 4 Verified`, `HITL`); bấm `more_vert` (`L1086`) mong thấy tùy chọn chat nhưng lại bật ra Privacy Modal có nút tập thở 4-7-8 (`L868–876`).
- **Sam (Người dùng bàn phím / trình đọc màn hình)**: `renderPrivacyModal` (`L830–880`) thiếu `role="dialog"`, `aria-modal`, `Esc`, focus trap và `aria-label` nút đóng; `CrisisSafeModeDrawer` thiếu `Esc` và focus trap; danh sách tin nhắn (`L1179`) không có `aria-live="polite"`; `<textarea>` (`L757`) không có nhãn; desktop landing có 2 thẻ `<h1>` (`L924, L960`); checkbox gợi ý (`L1335–1363`) và nút chọn sàng lọc (`AdaptiveScreeningCard.tsx:202`) thiếu `aria-checked`/`aria-pressed`; link hotline footer chỉ cao ~14px (`10.5px`).
- **Casey (Người dùng di động hay bị gián đoạn)**: Phần đầu màn hình bị chiếm bởi `TopStatusBar` + `ChatControls` xuống dòng + header + banner rủi ro + pill check-in khiến vùng đọc tin bị ép nhỏ; chuyển tab làm unmount `MindCareAIScreen`, reset về `'landing'` (`L232`) và mất bản nháp `inputText`; chip gợi ý (`L691`) gửi tin ngay khi lỡ chạm sát ô nhập; nút micro (`32px`, `L771`), nút đóng pill (`20px`, `L1167`), nút đóng modal (`32px`, `L845`) và hotline đều dưới chuẩn chạm `44×44px`.

## Minor Observations

- **Rò rỉ âm thanh khi đổi tab (`MindCareAIScreen.tsx:277–284`)**: Không gọi `soundEngine.stop()` khi unmount nên tiếng chuông thư giãn vẫn phát tiếp nếu người dùng rời trang.
- **Trạng thái hover vô tác dụng (`MindCareAIScreen.tsx:790, 862, 973`)**: Nút chính dùng `bg-[var(--color-primary)] hover:bg-[var(--color-primary)]` (màu nền và màu hover giống hệt nhau).
- **Thông tin người dùng bị hardcode ở sidebar (`DesktopSidebar.tsx:424, 431`)**: Avatar luôn là `"M"` và phụ đề `"Sinh viên năm 3"` bất kể tài khoản đang đăng nhập.
- **Nhãn nút `+` ở thanh điều hướng dưới sai ngữ nghĩa (`BottomNavigation.tsx:92–93`)**: `aria-label="Tạo nhật ký mới"` dù thực tế mở menu 3 hành động nhanh.
- **CTA đặt sai chỗ trong Privacy Modal (`MindCareAIScreen.tsx:868–876`)**: Nút `"Thực hành thở 4-7-8 ngay"` nằm trong hộp thoại `"Bảo mật & Quyền riêng tư"`.

## Questions to Consider

- Tại sao người dùng quay lại tab AI luôn bị chặn bởi màn `'landing'` thay vì mở thẳng cuộc trò chuyện gần nhất?
- Nếu toàn bộ quản lý phiên chuyển vào một sidebar/drawer duy nhất và gỡ bỏ thanh `ChatControls` trên đầu, không gian trò chuyện sẽ thoáng hơn bao nhiêu trên cả mobile lẫn desktop?
- Người dùng đang căng thẳng có nên thấy dropdown `<select>` 4 lựa chọn chấm điểm dưới mỗi câu trả lời của Mochi, hay phản hồi nên lùi về hậu cảnh?
- Nếu một sinh viên kích hoạt Phao An Toàn (L4) lúc 2 giờ sáng, `CrisisSafeModeDrawer` hiện tại có tạo cảm giác an tâm và đủ nhanh để gọi trợ giúp trong 1 chạm không?
