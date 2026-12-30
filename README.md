# X Learning

Ứng dụng học tiếng Anh và toán nhẹ nhàng cho bé, chạy trên iPad. Robot X (vàng kim - đen) đồng hành cùng bé qua hai trò chơi ngắn: đếm và bắn bóng (Count & Pop), cho robot ăn bằng phép cộng (Feed X). Mỗi ngày bé chơi một lượt khoảng 5 phút (3 hoạt động), sau đó màn hình khoá đến hôm sau. Không quảng cáo, không đồng hồ đếm ngược, không so điểm, không mất sao.

Địa chỉ app: https://peterhelpenglish-beep.github.io/kid-learning/

## Mở trên iPad và thêm vào Màn hình chính

1. Mở **Safari** trên iPad và vào địa chỉ ở trên.
2. Bấm biểu tượng **Chia sẻ** (hình vuông có mũi tên lên) > **Thêm vào MH chính** (Add to Home Screen) > **Thêm**.
3. Từ lần sau, mở app bằng biểu tượng robot X trên Màn hình chính. App chạy toàn màn hình và chơi được cả khi không có mạng.

Muốn đồng bộ tiến trình lên Google Sheet của bạn (tuỳ chọn), xem [docs/sheet-setup.md](docs/sheet-setup.md).

## Chạy kiểm thử

Cần Node.js 22 trở lên (không cần cài thêm gói nào):

```
npm test
```

## Triển khai

App tự triển khai lên GitHub Pages mỗi khi có thay đổi trên nhánh `main`. Cần bật một lần: **Settings > Pages > Source: GitHub Actions**.
