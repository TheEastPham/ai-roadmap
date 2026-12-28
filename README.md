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

Trang trên Pages là công khai, gồm cả nội dung `data.js`. Câu trả lời và điểm của bạn nằm trong trình duyệt; nếu đăng nhập thì có thêm một bản trên Firestore mà chỉ tài khoản của bạn đọc được.

## Dữ liệu
Lưu trong localStorage của từng trình duyệt. Bản mở từ file và bản trên Pages có dữ liệu riêng:
dùng Xuất / Nhập JSON để chuyển.

## Đồng bộ giữa các máy (tùy chọn)
Đăng nhập Google qua Firebase, gói Spark miễn phí. Chưa có cấu hình trong `cloud-config.js` thì tính năng này ẩn.
1. Firebase: bật đăng nhập Google, thêm `<tên-tài-khoản>.github.io` vào Authorized domains, tạo Firestore ở production mode.
2. Dán `firestore.rules` vào phần Rules, thay email của bạn ngay trên trang Firebase, rồi Publish.
3. Dán `firebaseConfig` của app Web vào `cloud-config.js`.

`sync.js` gộp dữ liệu theo từng ô; hai máy sửa cùng một ô khác nhau thì trang hỏi giữ bản nào.
