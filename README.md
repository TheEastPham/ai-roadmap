# Theo dõi lộ trình AI

Web tĩnh, không cần build. Mở `index.html` là chạy.

## Sửa nội dung
Toàn bộ nội dung lộ trình nằm trong `data.js`. Đừng đổi `id` của tuần: dữ liệu đã lưu gắn theo `id`.
Bỏ một tuần thì thêm `id` cũ vào `RETIRED_WEEKS` trong `logic.js`.

## Test
    node --test tests/*.test.js

## Deploy lên GitHub Pages
1. Tạo repository, đưa các file trong thư mục này lên nhánh `main`.
2. Settings → Pages → Source: "Deploy from a branch" → `main`, thư mục `/ (root)`.
3. Mở `https://<tên-tài-khoản>.github.io/<tên-repo>/`.

Trang trên Pages là công khai, gồm cả nội dung `data.js`. Câu trả lời và điểm của bạn chỉ nằm trong trình duyệt.

## Dữ liệu
Lưu trong localStorage của từng trình duyệt. Bản mở từ file và bản trên Pages có dữ liệu riêng:
dùng Xuất / Nhập JSON để chuyển.
