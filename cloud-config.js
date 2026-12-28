/* Cấu hình Firebase (Project settings → Your apps → Web). Để null thì trang chạy như cũ, không có đăng nhập.
   Các giá trị này công khai được; việc chặn người khác nằm ở firestore.rules. Không bao giờ đặt file service account ở đây. */
window.CLOUD_CONFIG = {
  apiKey: "AIzaSyDctLkEE4TCyXJ60e3mJpyVRT7FzanzJ4k",
  authDomain: "pkaikeidemo.firebaseapp.com",
  projectId: "pkaikeidemo",
  storageBucket: "pkaikeidemo.firebasestorage.app",
  messagingSenderId: "497677323816",
  appId: "1:497677323816:web:771bb6545eaee23d42af1d"
};
