# Web Local Ôn Tập Pháp Luật Đại Cương (HaUI)

Ứng dụng web offline tổng hợp đề cương, ngân hàng câu hỏi trắc nghiệm / đúng-sai / điền khuyết, 16 cặp tự luận kèm thang điểm, bài tập chia thừa kế và 49 tài liệu/đề thi gốc tải từ `https://tiktik.id.vn/haui#phap-luat-dai-cuong`.

## Cách chạy nhanh
- **Cách 1 (khuyên dùng):** Nhấp đúp file `start.bat` (hoặc chạy `python server.py`), trình duyệt sẽ tự mở tại `http://127.0.0.1:8765`.
- **Cách 2:** Mở trực tiếp file `index.html` bằng trình duyệt bất kỳ (Edge, Chrome, Firefox) — hoạt động 100% không cần server hay internet.

## Cấu trúc thư mục
- `index.html`, `css/`, `js/`: Mã nguồn giao diện và tính năng ôn tập.
- `data/`: Dữ liệu Đề cương (`outline.js`), Ngân hàng câu hỏi (`questions.js`), Tự luận & Bài tập (`essays.js`), Danh mục tài liệu gốc (`materials.js`).
- `materials/docs/`: 3 file Word gốc (`.doc`) kèm bản chuyển đổi `.docx`.
- `materials/exams/`: 46 ảnh đề thi và đề cương gốc (`.jpg`).
