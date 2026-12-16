# Kết nối frontend với backend main

Frontend sử dụng API backend main, mở rộng từ commit `a178be1` với migration `0006` cho cộng đồng và metadata. Dữ liệu chính được đọc và lưu qua API có JWT; lỗi mạng hoặc lỗi máy chủ được hiển thị, không chuyển thành kết quả demo thành công. Backend đã bổ sung 19 thao tác HTTP cho cộng đồng và các trường metadata cho nhật ký/check-in.

## Các luồng đã kết nối

Tất cả đường dẫn dưới đây có tiền tố `/api/v1`.

| Luồng frontend | API main | Cách sử dụng |
| --- | --- | --- |
| Đăng ký và đăng nhập | `POST /auth/register`, `POST /auth/login` | Đăng ký rồi đăng nhập; JWT lưu trong sessionStorage của tab. |
| Đăng xuất | `POST /auth/logout` | Xóa phiên frontend cả khi yêu cầu đăng xuất bị lỗi. Backend hiện chưa có thu hồi JWT riêng lẻ. |
| Khôi phục mật khẩu | `POST /auth/password-reset/request`, `POST /auth/password-reset/confirm` | Form yêu cầu và liên kết có `uid`, `token`; gửi thư phụ thuộc cấu hình backend. |
| Hồ sơ | `GET/PATCH /me` | Hiển thị tài khoản, sửa tên hiển thị. |
| Tùy chọn nhắc nhở | `GET/PATCH /me/preferences` | Lưu bật/tắt và giờ nhắc; chưa có tác vụ gửi nhắc theo lịch. |
| Quyền sử dụng dữ liệu | `GET/POST /me/consents` | Grant/revoke từng scope `ai_checkin`, `ai_journal`, `ai_chat`, `chat_context`. Không tự cấp quyền khi lưu check-in hoặc nhật ký. |
| Check-in | `GET/POST /me/checkins`, `PATCH /me/checkins/{id}` | Lưu tâm trạng, stress, số giờ ngủ, ghi chú, nhãn tâm trạng/stress, chất lượng ngủ, cảm xúc và quyền AI từng bản ghi; cập nhật bản ghi đã tải của cùng ngày. Tải đủ các trang trong phạm vi API. |
| Nhật ký | `GET/POST /me/journals`, `GET/PATCH/DELETE /me/journals/{id}` | Danh sách chỉ có preview nên tải thêm chi tiết trước khi cho sửa. Lưu tiêu đề, nội dung, một ảnh và quyền AI từng bài. Tâm trạng lấy từ check-in cùng ngày, không nhập lại. POST/PATCH dùng dữ liệu backend xác nhận. |
| Liên hệ tin cậy | `GET/POST /me/trusted-contacts`, `PATCH/DELETE /me/trusted-contacts/{id}` | Thêm, sửa, xóa email hoặc số điện thoại; trạng thái xác minh lấy từ backend. |
| Xác minh liên hệ email | `POST /me/trusted-contacts/{id}/verification-request` | Gửi lời mời nếu mail provider và URL đã được cấu hình. |
| Chấp nhận hoặc từ chối lời mời | `POST /trusted-contact-invitations/accept`, `POST /trusted-contact-invitations/decline` | Trang công khai `/contact-invitation?token=...`; cần người nhận bấm xác nhận. |
| Quyền nhận cảnh báo | `POST /me/consents` với `share_alert_contact:{id}` | Chỉ cho bật trên UI khi liên hệ đã được xác minh. |
| Kế hoạch an toàn | `GET/PUT /me/safety-plan` | Lưu `coping_steps` và `personal_notes` theo schema hiện có. |
| Yêu cầu người hỗ trợ | `POST /me/support-requests` | Hiển thị trạng thái chờ xem xét; không báo đã gửi SOS tới liên hệ. |
| Thông báo | `GET /me/notifications`, `PATCH /me/notifications/{id}` | Hiển thị thông báo trên Trang chủ và lưu trạng thái đã đọc. Gợi ý viết/check-in tại chỗ là phần riêng của UI. |
| Chat | `GET/POST /me/chat/sessions`, `GET/POST /me/chat/sessions/{id}/messages` | Chọn/tạo/đổi tên/xóa phiên, lưu tùy chọn hỏi tiếp và khôi phục lịch sử từ DB; gửi JSON có `client_message_id`. Không gửi lịch sử do client tự dựng. |
| Thống kê | `GET /me/dashboard`, `GET /me/trends`, `GET /me/reports/preview`, `GET /me/analysis-reports/latest`, `POST/GET /me/analysis-runs`, `GET /me/analysis-runs/{id}`, `GET /me/analysis-runs/{id}/report` | Chọn 7/30 ngày; tạo báo cáo qua model miễn phí trên OpenRouter, khôi phục/poll job và hiển thị báo cáo đã lưu. Số liệu thiếu để trống. |
| Xuất dữ liệu | `GET /me/data-export?format=json` | Tải bản xuất từ backend, không dựng bản xuất từ dữ liệu demo. |
| Xóa tài khoản | `POST /me/data-deletion` | Yêu cầu mật khẩu và nhập `DELETE_MY_ACCOUNT` trước khi gửi. |
| Phân công yêu cầu | `GET /admin/alerts`, `GET /admin/users`, `POST /admin/alerts/{id}/assign` | UI dành cho admin, phân công tài khoản support đang hoạt động. |
| Xem xét yêu cầu | `GET /support/alerts`, `GET /support/alerts/{id}`, `POST /support/alerts/{id}/review` | Support chỉ xem các yêu cầu được phân công; gửi quyết định approve/reject và lý do. |

Phiên JWT hết hạn sau 30 phút theo backend hiện tại. Frontend quay lại đăng nhập khi hết hạn hoặc nhận 401. Backend chưa có API refresh token.

## Luồng check-in và viết nhật ký

1. Tâm trạng → stress/giấc ngủ → chọn viết nhật ký hoặc để sau. Bước 3 không còn ô ghi chú/nhật ký; chỉ sau khi lưu check-in thành công mới mở trình viết. “Để sau” lưu check-in và về trang chủ, không tạo nhật ký.
2. Mọi lối mở nhật ký mới đều kiểm tra `GET /me/checkins?today=true&limit=1`; dùng `current_date`/`journal_ready` do backend trả theo múi giờ tài khoản. Chưa đủ tâm trạng và stress thì dẫn qua check-in. Không dựa vào ngày của máy hay dữ liệu cũ trong tab.
3. Backend cũng chặn tạo bài khi thiếu check-in của đúng ngày (`409 CHECKIN_REQUIRED`/`CHECKIN_INCOMPLETE`). Nếu sang ngày khi đang viết, giữ bản nháp rồi điều hướng về check-in. Sửa bài cũ không bắt check-in hôm nay.
4. Nhật ký bỏ bộ chọn cảm xúc và điểm tự đánh giá. Các trường mood chỉ đọc từ check-in, không ghi trùng vào nhật ký. Các cột cũ giữ để bảo toàn dữ liệu; không thêm migration cho thay đổi luồng này.
5. Checkbox “Cho phép AI tham khảo nhật ký này” nằm dưới ô nội dung, lưu `allow_ai_ref` khi tạo/sửa; bật/tắt độc lập với quyền AI check-in và vẫn cần consent chung để AI sử dụng. Lỗi lưu giữ nội dung và lựa chọn.

Giao diện trình viết không hiển thị thanh kết nối máy chủ hoặc trạng thái kiểm tra check-in. Kiểm tra điều kiện vẫn chạy trước khi mở bài mới. Đăng xuất nằm trong Cài đặt. Checkbox AI chỉ có ô chọn và nhãn, không bọc card. Gợi ý viết chỉ mở khi bấm bóng đèn, dưới dạng popup neo phía trên nút; hỗ trợ đổi/dùng gợi ý, Escape và bấm ra ngoài để đóng. Thông báo của trình viết và lỗi API chung dùng toast góc trên phải, có thể đóng và tự ẩn; toast lỗi tải dữ liệu có nút tải lại.

## Cộng đồng và metadata đã bổ sung

- **Cộng đồng:** `/community/posts`, chi tiết bài, `/replies`, `/hide`, `/report`, `/community/replies/{id}`, báo cáo phản hồi và `/community/preferences`. Góc sẻ chia nối feed, bài của tôi, lọc chủ đề, viết/sửa/xóa bài, mở/đóng phản hồi, viết/sửa/xóa phản hồi, ẩn bài và lưu/bỏ lọc chủ đề. Giao diện paper boat/hòm thư trong `SharingFlowScreen.tsx` giữ GIF Mochi mobile, khung desktop và các chuyển cảnh. Ban đầu chỉ tải trang đầu 20 thư; “Thư của tôi” tải khi mở, các danh sách có nút tải thêm. Không thêm thư mẫu khi trống hoặc lỗi.
- **Hòm thư nhận phản hồi:** `GET /community/inbox?page=1&limit=20` trả phản hồi published của người khác tới bài của tài khoản, kèm `post` là bài gốc. Thư, phản hồi và tùy chọn tải độc lập: mở thư được ngay khi feed sẵn sàng; không đợi phản hồi của mọi bài. Lỗi có nút thử lại riêng từng phần. Phản hồi cũ, gồm các ID đã lưu trên thiết bị, truy cập qua “Tải thêm phản hồi”. Backend cần có endpoint inbox mới; không cần migration.
- **Trạng thái cá nhân của hòm thư:** lưu trữ, bỏ khỏi hòm thư và đánh dấu yêu thích phản hồi chỉ lưu trên thiết bị theo tài khoản. Không xóa hay gửi lượt thích lên máy chủ. Bản nháp thư/hồi đáp tách theo tài khoản và tab. Tin riêng vẫn chỉ là bản nháp trên thiết bị, chưa có API gửi/nhận.
- **Asset gốc:** GIF Mochi, nền hòm thư và sprite Mochi được khôi phục từ Git LFS tại commit trên và đối chiếu SHA-256. Clone/deploy cần tải nội dung Git LFS, không chỉ các file con trỏ.
- **Quản lý cộng đồng:** admin/support xem `/admin/community/reports`, cập nhật trạng thái báo cáo và ẩn/hiện bài hoặc phản hồi. Panel nằm trong màn hình tài khoản hỗ trợ/quản trị. Báo cáo chỉ ghi nhận để con người xem xét; không tự phân loại rủi ro hay kiểm duyệt AI.
- **Danh tính:** bài công khai trả biệt danh ổn định, không trả email/tên thật/user ID. Nội dung do người dùng viết vẫn là công khai.
- **Nhật ký:** ghi `title`, `content`, `image_data`, `allow_ai_ref`; `tag`, `emotions`, `mood_score` chỉ đọc từ check-in cùng ngày. Ảnh PNG/JPEG/WebP tối đa 4 MiB, 16 megapixel, không động; backend chuẩn hóa JPEG và mã hóa. Chi tiết/export trả ảnh; list chỉ trả `has_image`. Xóa ảnh gửi null. Kết quả AI là chỉ đọc, chưa phân tích để score null/status not_analyzed.
- **Check-in:** `mood_label`, `stress_label`, `sleep_quality`, `emotions`, `allow_ai_personalize`. Backend giữ nguyên giá trị trong PATCH khi không gửi trường đó.
- **Quyền AI:** cần consent chung và cờ bản ghi cùng cho phép. Tắt cờ loại bản ghi khỏi light/deep analysis và context đang có, đồng thời đánh dấu report phụ thuộc outdated. Cờ true không cấp consent và không tự chạy model. Bản ghi cũ mặc định true để tương thích main; form gửi lựa chọn rõ ràng.
- **Xuất/xóa dữ liệu:** export chứa metadata/ảnh và dữ liệu cộng đồng của người dùng; xóa tài khoản cascade các bảng mới.

## Chưa có API hoặc xử lý tương ứng trên main

| Hạng mục | Khoảng trống | Trạng thái frontend |
| --- | --- | --- |
| Rủi ro L0 đến L4 | Không có `/risk/state`, trạng thái hợp nhất nhiều kênh, giữ sàn và attribution kiểu v2. | Hiển thị chưa đánh giá; không suy ra L0 từ lỗi mạng. |
| Screening | Không có API danh mục, nộp và lưu kết quả PHQ/GAD hoặc gợi ý screening thích ứng. | Đã ẩn widget “Màn hình & An toàn”. Các thẻ screening cũ nếu được mở vẫn thông báo chưa hỗ trợ. |
| Tin nhắn riêng cộng đồng | Chưa triển khai API gửi thư/tin riêng. | Góc sẻ chia hiện hỗ trợ bài công khai và phản hồi. |
| Streaming chat | Không có endpoint SSE hoặc token streaming. | Chat chờ phản hồi JSON hoàn chỉnh. |
| Insight và nguồn tham khảo trong chat | Không có hợp đồng insight card WHO/CBT như frontend v2. | Không dựng thẻ hay số liệu AI giả. |
| Phân tích cảm xúc từng nhật ký | Có trường kết quả AI chỉ đọc nhưng chưa có bộ phân tích từng bài. | Hiển thị chưa phân tích; tâm trạng lấy từ check-in, không nhập lại trong nhật ký. |
| Kế hoạch an toàn sáu nhóm | Schema main có bước tự hỗ trợ và ghi chú, chưa có sáu nhóm trường như v2. | Form dùng schema main, không giả lập lưu sáu nhóm. |
| SOS trực tiếp và chia sẻ vị trí | Không có `/escalation/sos`, tự động gửi khi L4, hoặc vị trí theo hợp đồng v2. | Chỉ ghi nhận yêu cầu hỗ trợ chờ xem xét. |
| Ca can thiệp v2 | Không có workflow OPEN/ACKNOWLEDGED/INTERVENING/FOLLOW_UP/RESOLVED, SBAR hoặc break-glass TTL. | Dùng luồng SafetyAlert và phân công/xem xét hiện có. |
| Chuỗi audit | Không có API kiểm chứng hash-chain như v2. | Không hiển thị kết quả audit giả. |
| Xác minh điện thoại | Backend hiện gửi lời mời qua email, không có SMS OTP. | Hiển thị số điện thoại chờ xác minh, không cho tự xác nhận. |
| Thói quen và bài tập | Không có API đồng bộ thói quen, lịch sử hoàn thành bài tập hoặc bộ sưu tập ảnh. | Thói quen dùng trong phiên; trạng thái bài tập và tùy chọn thư viện chỉ trên thiết bị, tách theo tài khoản. |
| Nhắc theo lịch | Có API lưu tùy chọn nhưng chưa có scheduler/push/email nhắc hằng ngày. | Nêu rõ chỉ lưu tùy chọn. |
| Health và trạng thái model | Không có `/health` công khai hoặc API báo model sẵn sàng. | Chỉ kiểm tra kết nối API qua `/me`; không báo model đã sẵn sàng. |
| Phiên đăng nhập dài hạn | Chưa có refresh token hoặc thu hồi JWT riêng lẻ khi logout. | Đăng nhập lại khi hết hạn; xóa token trên tab khi logout. |

## API đã có nhưng cần cấu hình hoặc dịch vụ ngoài

- **Mã hóa:** backend cần `MINDCARE_DATA_ENCRYPTION_KEY` hợp lệ theo định dạng Fernet. `FIELD_ENCRYPTION_KEY` của nhánh AI-slop không thay thế khóa này. Giữ khóa ổn định để đọc dữ liệu đã lưu.
- **Database:** `DATABASE_URL` cho PostgreSQL hoặc SQLite khi không đặt URL; chạy migration của main trước khi sử dụng. Frontend không truy cập DB trực tiếp.
- **Model hội thoại:** responder của main cần dịch vụ inference hoạt động. Lỗi model có thể trả phản hồi dự phòng với metadata `degraded`; kết nối API thành công không chứng minh model hoạt động.
- **Báo cáo deep:** đã có adapter model văn bản miễn phí qua OpenRouter (NVIDIA, Qwen hoặc hãng khác), hàng đợi database và lệnh worker `process_analysis_jobs`. Backend cần `OPENROUTER_API_KEY`, một model `:free` khả dụng và worker đang chạy. Frontend tạo job theo 7/30 ngày, khôi phục trạng thái khi quay lại, poll và hiển thị tóm tắt/gợi ý/giới hạn dữ liệu. Model được ghim sẽ không bị đổi sang model khác hoặc bản tính phí. Hạn mức hoặc model không khả dụng được báo rõ, không thêm báo cáo mẫu.
- **Phân tích light tự động:** lưu check-in/nhật ký vẫn trả `light_analysis_queued=false`; enqueue sau chat dùng cấu hình riêng `MINDCARE_CHAT_ANALYSIS_ENQUEUE`. Không thay đổi pipeline chat ESConv khi thêm báo cáo OpenRouter.
- **Gửi cảnh báo:** cần queue và sender, gồm `MINDCARE_ALERT_DELIVERY_ENQUEUE` và `MINDCARE_ALERT_SENDER`. Chỉ liên hệ đã xác minh và có consent mới đủ điều kiện; không coi queued là sent/delivered.
- **Email:** cấu hình SMTP, `MINDCARE_PASSWORD_RESET_URL` và `MINDCARE_CONTACT_INVITATION_URL`. URL frontend khôi phục có thể là `/`; URL lời mời là `/contact-invitation`, không chứa query string sẵn.
- **RAG:** endpoint kiểm tra trạng thái đã có cho admin nhưng cần manifest/index và embedding model tương ứng; chưa có UI quản lý index.

## Những API main chưa có thao tác riêng trên UI

Các API sau có trong backend nhưng chưa có màn hình hoặc nút chuyên dụng trong đợt nối các luồng hiện tại: lịch sử và hủy cảnh báo của người dùng; chi tiết delivery; tạo/poll phân tích theo yêu cầu; báo cáo chi tiết, emotion summary và concern history; quản lý trạng thái/vai trò người dùng; trạng thái RAG. Các mục này cần thiết kế tương tác tương ứng, không cần dựng endpoint trùng.

Danh sách check-in và nhật ký hiện dùng phạm vi mặc định 30 ngày của backend và tải đủ phân trang trong phạm vi đó. Xem dữ liệu cũ hơn cần bộ lọc thời gian trên UI. Bản xuất dữ liệu lấy toàn bộ dữ liệu theo API export.

## Chạy ở máy phát triển

1. Backend: cài dependency với `../venv/bin/python -m pip install -r requirements.txt`, cấu hình DB/khóa mã hóa, chạy `../venv/bin/python manage.py migrate` (gồm migration `0006`), rồi chạy server tại `127.0.0.1:8000`.
2. Trong frontend, sao chép `.env.example` thành `.env` nếu cần đổi địa chỉ. Mặc định `VITE_API_BASE_URL=/api/v1`, `BACKEND_PROXY_TARGET=http://127.0.0.1:8000`.
3. Dùng Node 22.12 trở lên, chạy `npm ci --legacy-peer-deps` theo lockfile hiện tại, rồi chạy `npm run dev`.
4. Mở `http://localhost:3000`, đăng ký hoặc đăng nhập bằng tài khoản backend main.

Production cần reverse proxy `/api` về Django hoặc cấu hình API origin và CORS phù hợp. Proxy trong Vite chỉ phục vụ phát triển; `vite preview` và bản static deploy không tự có proxy này. Vercel không chuyển `/api/*` vào HTML của SPA; cần thêm route tới backend thật trước khi deploy.

## Kiểm tra tích hợp

- `npm test`: 37 kiểm thử hợp đồng adapter, JWT/hết phiên, lỗi API/mạng, phân trang, dữ liệu thiếu, journal preview/detail, consent, contact, chat, inbox và tính năng chưa hỗ trợ.
- Backend: 96 kiểm thử Django với SQLite tạm; gồm metadata, xác thực/quyền sở hữu, ảnh, loại dữ liệu khỏi AI, cộng đồng và quản lý báo cáo.
- `npm run lint`: kiểm tra TypeScript.
- `npm run build`: tạo bản production và service worker.
- `node tests/sharing.e2e.mjs`: kiểm tra màn Góc sẻ chia trên Vite cổng 3038 và Chrome headless debug cổng 9268 với hồ sơ trình duyệt kiểm thử riêng. Toàn bộ API được giả lập trước khi app chạy; không dùng tài khoản, DB hay AI thật. Kiểm tra thư dùng được khi inbox chậm, phân trang, thử lại độc lập và bố cục desktop/mobile.
- Kiểm thử Chrome với backend main thật trong môi trường SQLite tạm: đăng ký/đăng nhập, tạo và cập nhật check-in, kiểm tra điều hướng check-in trước nhật ký, viết sau, lỗi lưu, bật/tắt quyền AI khi sửa, lưu nhật ký/ảnh/metadata và tải lại, cộng đồng đăng/sửa bài/phản hồi, liên hệ, kế hoạch an toàn, consent, thống kê, chat, lỗi lưu giữ bản nháp, thông báo, hết phiên, admin phân công và support xem xét.

Kiểm thử trình duyệt dùng responder giả lập chỉ trong tiến trình test, không đo chất lượng model hoặc xác nhận gửi email/SMS thực tế. Không dùng DB hay tài khoản thật cho các thao tác kiểm thử này.

## Chat AI: hoàn thiện các mục còn thiếu (30/11/2026)

- `useChat` quản lý phiên, lịch sử và lượt đang gửi. Thanh quản lý có tạo/chọn/đổi tên/xóa và bật/tắt câu hỏi tiếp theo; thay đổi được lưu qua API.
- Tin đang gửi hiện ngay; pending record lưu trong sessionStorage theo tài khoản. Timeout/mất kết nối đối soát qua GET `/me/chat/sessions/{id}/requests/{client_message_id}`. Nếu đã hoàn tất, ghép kết quả; nếu quá hạn, POST cùng URL để phục hồi. Poll không gửi lại inference; nút gửi lại giữ nguyên ID sau khi kiểm tra server chưa có request.
- Reload dò user message chưa có assistant bằng `reply_to_message_id`. Khi tab khác đang giữ lượt chưa hoàn tất, tải và phục hồi lượt đó; giữ nội dung mới chưa gửi trong ô soạn.
- Proposal check-in hiển thị cạnh tin người dùng: sửa chỉ số/ngày, xác nhận hoặc bỏ qua. Xung đột giữ nguyên dữ liệu đã lưu. Xác nhận thành công tải lại check-in trong ứng dụng.
- Feedback Hữu ích/Chưa hữu ích và trạng thái gợi ý được lưu, khôi phục khi tải lại hoặc đổi phiên.

Kiểm thử trình duyệt riêng: `tests/chat.e2e.mjs`, Node 22+, Vite cổng 3037, Django cổng 8137 với `mindcare.tests.chat_e2e_settings`, Chrome debug cổng 9267. Backend kiểm thử dùng SQLite tạm và model giả lập, không gọi dịch vụ AI thật. Hướng dẫn và PDF 5 trang: `../mindcare-backend/docs/chat-activity/README.md`.
