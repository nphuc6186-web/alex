# Design: Mythology "What If" Video Production Pipeline

## Mục đích & bối cảnh

Kênh YouTube chủ đề "What if you were born as [vị thần/nhân vật thần thoại]",
target audience Âu Mỹ. Mục tiêu của web app cá nhân này là tự động hoá phần lớn
quy trình sản xuất video dài (10-14 phút) và các Shorts đi kèm, để chủ kênh
(1 người, không có team editor/voice actor) có thể đăng đều đặn mà không phải
tự viết kịch bản, tự thu âm, hay tự dựng animation tay.

## Goals

- Rút thời gian sản xuất 1 video dài từ nhiều giờ xuống còn vài chục phút
  thao tác duyệt (không phải làm tay).
- Giữ chất lượng kể chuyện và giọng đọc đủ tốt để giữ chân người xem Âu Mỹ
  (retention, không nghe robot).
- Tự động tạo 2-3 Shorts từ mỗi video dài để tăng reach.
- Chi phí vận hành gần 0 ở giai đoạn đầu (kênh mới, chưa có doanh thu).
- Pipeline có điểm duyệt ở từng bước (script → giọng/animation → render) để
  kiểm soát chất lượng và tránh sai lệch thần thoại.

## Non-goals (v1)

- Không tự động upload/schedule lên YouTube — xuất file + gợi ý SEO, upload tay.
- Không làm animation xương khớp (skeleton rig) mượt như hoạt hình thật — chỉ
  pose-based (pan/zoom theo pose tĩnh, kiểu explainer video).
- Không phải SaaS nhiều người dùng — chỉ phục vụ 1 chủ kênh.
- Không đa ngôn ngữ — chỉ tiếng Anh ở v1.

## Anti-goals

- Không để AI tự bịa sai lệch thần thoại nghiêm trọng mà không ai duyệt trước
  khi đăng (rủi ro mất uy tín kênh).
- Không khoá cứng vào 1 API TTS không chính thức (Edge TTS) mà không có
  phương án swap — Edge TTS có thể bị chặn bất kỳ lúc nào.
- Không over-engineer animation engine ngay từ đầu khiến trễ ngày ra mắt kênh.

## Constraints

- Ngân sách gần 0 ở giai đoạn đầu: ưu tiên công cụ free.
- Output đúng chuẩn YouTube: 16:9 cho long-form, 9:16 cho Shorts.
- Giọng đọc + phụ đề phải khớp timing theo từng từ (word-level).
- Chạy local hoặc deploy 1 instance đơn giản, không cần scale nhiều user.
- Nội dung thần thoại (Hy Lạp, Bắc Âu, Ai Cập...) đa phần là public domain —
  không có rủi ro bản quyền cốt truyện, nhưng asset hình ảnh (pose SVG, nhạc
  nền) phải dùng nguồn free-license rõ ràng để tránh Content ID/copyright
  strike khi kênh lớn lên.

## Approaches đã cân nhắc (đã chốt cùng chủ kênh)

| Quyết định | Đã chọn | Vì sao |
|---|---|---|
| Mức tự động hoá | Từng bước có duyệt | An toàn hơn full-auto cho nội dung dễ sai lệch thần thoại, vẫn nhanh hơn làm tay toàn bộ |
| Phong cách hình ảnh | Bộ pose vector cố định + code animate (Remotion) | Nhân vật nhất quán 100% xuyên suốt video, chi phí ~0 sau khi vẽ xong bộ pose, dựng nhanh. AI-generate ảnh từng cảnh bị loại vì khó giữ nhân vật giống nhau và tốn phí API mỗi ảnh |
| Chọn đoạn làm Shorts | Rule-based theo tag có sẵn trong script (hook/climax/twist) | Rẻ, nhanh, kiểm soát được. AI phân tích lại video để tự tìm viral clip bị hoãn vì tốn thêm bước AI mà chưa chắc chính xác hơn ở giai đoạn đầu |
| Đăng YouTube | Xuất mp4 + gợi ý title/description/tags, upload tay | Tránh phải làm OAuth + review app của Google ngay từ đầu |
| TTS | Edge TTS (free) làm mặc định, ElevenLabs làm backup trả phí qua interface chung | Free, không giới hạn ký tự, giọng nam đủ tốt cho narrator; thiết kế pluggable để không bị khoá cứng vào 1 API không chính thức |

## Deployment (đã chốt cùng chủ kênh)

Chạy **local trên máy chủ kênh** (laptop/PC riêng), không deploy lên VPS ở
v1. Đơn giản nhất để build/debug Remotion (cần Chrome headless + ffmpeg chạy
vài phút mỗi lần render), không tốn phí hosting, giữ đúng tinh thần "ngân
sách gần 0". Đánh đổi: phải mở máy lúc render, không truy cập từ điện thoại
— chấp nhận được vì pipeline là "từng bước có duyệt", không cần chạy nền
24/7. Có thể cân nhắc VPS ở Milestone 3 nếu muốn remote access.

## Quyết định nhỏ (builder tự chốt, không cần hỏi lại)

- **Enforce thời lượng 10-14 phút**: không hard-enforce tự động ở MVP. Sau
  khi Claude sinh script, UI hiển thị tổng `estimated_duration_sec` ngay
  cạnh danh sách scene lúc duyệt (bước 2); nếu lệch band 10-14p, user tự
  yêu cầu Claude thêm/bớt scene rồi duyệt lại. Một gate tự động (vd tự động
  regenerate nếu lệch quá X%) để dành cho Milestone 2 nếu thấy cần.
- **Edge TTS lỗi hoặc bị chặn**: không auto-failover sang ElevenLabs ở MVP.
  Khi `EdgeTtsProvider` lỗi, hệ thống báo lỗi rõ ràng ở UI và cho user đổi
  provider trong settings (chuyển sang `ElevenLabsProvider`) rồi chạy lại
  bước đó — vì interface đã pluggable sẵn, việc này chỉ là đổi config, không
  cần code thêm logic auto-detect/retry phức tạp ngay từ đầu.
- **Chi phí API cụ thể**: dùng model Claude rẻ nhất đủ chất lượng cho sinh
  script (vd Sonnet thay vì Opus) để giữ chi phí/video ở mức vài cent; SEO
  metadata (title/description/tags) dùng chung 1 lần gọi với script để đỡ
  tốn thêm request. Edge TTS free nên không phát sinh chi phí giọng đọc.

## Kiến trúc & quyết định how

**Stack:**
- **Next.js (App Router)** — vừa là UI duyệt script/giọng/pose, vừa là API
  routes kích hoạt từng bước pipeline.
- **Remotion** — compose và render video bằng code React (pose, background,
  pan/zoom, caption burn-in, nhạc nền, ghép audio).
- **SQLite** (qua một lớp query đơn giản, builder tự chọn ORM lúc code) — đủ
  cho app 1 người dùng, không cần Postgres.
- **File storage**: thư mục local theo từng project (audio, SVG asset dùng
  chung, file mp4 render ra). Có thể đổi sang S3/R2 sau nếu deploy cloud,
  nhưng không cần ở v1.
- **Job xử lý nền**: queue đơn giản trong app (bảng job + worker loop), không
  cần Redis/BullMQ vì chỉ 1 user, render tuần tự là đủ.
- **LLM viết script**: Claude API, structured output dạng JSON: hook mở đầu +
  mảng scenes (narration text, pose tag, background tag, scene tag
  hook/body/climax/twist/outro, ước lượng thời lượng).
- **TTS**: interface `TtsProvider` chung, 2 implementation —
  `EdgeTtsProvider` (mặc định, free, trả về audio + word timestamps) và
  `ElevenLabsProvider` (optional, trả phí, bật khi cần chất lượng cao hơn).
- **Caption**: sinh từ word timestamps của TTS → file SRT + burn-in trong
  Remotion composition.
- **Thư viện pose**: ~15-20 SVG pose nhân vật người que (đứng, chỉ tay, sốc,
  bay, chiến đấu, cầu nguyện, đi bộ, ăn mừng, gục ngã, phát sáng/quyền
  năng...) + vài background thần thoại (núi, đền, chiến trường, bầu trời,
  địa ngục...). Mỗi scene trong script map tới 1 pose + 1 background theo
  tag; Remotion animate bằng pan/zoom/fade (kiểu Ken Burns), không cần rig
  xương.
- **Shorts**: composition Remotion riêng, lấy các scene có tag
  hook/climax/twist, render lại 9:16 với caption to hơn.

## Data model

**Project**: id, title, mythological_figure, status
(draft/script_review/voice_review/rendering/done), created_at

**Scene** (thuộc Project): id, project_id, order, narration_text, pose_tag,
background_tag, scene_tag (hook/body/climax/twist/outro),
estimated_duration_sec, audio_file_path, word_timestamps (JSON), approved

**RenderJob**: id, project_id, type (long_form | short), status
(queued/rendering/done/failed), output_file_path, created_at

**Static assets** (không gắn project): SVG pose trong `/assets/poses`, SVG
background trong `/assets/backgrounds`, nhạc nền free-license trong
`/assets/music` — tham chiếu qua tag name trong Scene.

## Pipeline flow (từng bước có duyệt)

1. User nhập ý tưởng (vd "Odin losing his eye for wisdom") → Claude API sinh
   script có cấu trúc (hook + scenes).
2. UI hiển thị script để user đọc/sửa narration và tag từng scene → approve.
3. Hệ thống gọi TTS provider cho từng scene → lưu audio + word timestamps.
4. UI cho nghe thử audio + xem pose/background được gán cho từng scene, cho
   sửa tag nếu AI gán sai → approve.
5. Trigger RenderJob `long_form` → Remotion render toàn bộ scenes thành 1
   video 16:9 có caption burn-in + nhạc nền.
6. Hệ thống lọc scene có scene_tag ∈ {hook, climax, twist} → tạo RenderJob
   `short` cho mỗi đoạn (hoặc gộp 2-3 đoạn ngắn liền kề), render 9:16.
7. Sau khi render xong, Claude sinh gợi ý title/description/tags SEO tiếng
   Anh cho cả long-form và từng Short.
8. User tải file mp4 + text gợi ý, tự upload lên YouTube Studio.

## Những phần để lại cho builder (quyết định khi code, không ảnh hưởng thiết kế)

- Chọn lớp truy vấn SQLite cụ thể (Prisma / drizzle / better-sqlite3 trực
  tiếp).
- JSON schema chính xác cho structured output của Claude (định nghĩa khi
  viết prompt + parser).
- Vẽ/sưu tầm bộ pose SVG ban đầu — cần làm thủ công trước khi pipeline chạy
  end-to-end được; MVP cần tối thiểu ~10 pose + 5 background để launch.
- Sưu tầm playlist nhạc nền free-copyright (YouTube Audio Library hoặc
  Pixabay Music), lưu local trong `/assets/music`.

## Roadmap

- **Milestone 1 (MVP)**: pipeline end-to-end cho 1 video dài, chưa có
  Shorts, UI tối giản (form nhập ý tưởng → list scene duyệt → nút render),
  bộ pose tối thiểu (~10 pose, 5 background).
- **Milestone 2**: thêm Shorts auto-generation, mở rộng bộ pose lên ~20,
  thêm nhạc nền, SEO metadata generator.
- **Milestone 3** (sau khi kênh có traction): cân nhắc nâng cấp ElevenLabs
  trả phí làm mặc định, thêm YouTube Data API để auto-upload, đa dạng hoá
  pose/background hơn.
