# Cài đặt đồng bộ Google Sheet

Mỗi lần bé chơi xong, app gửi vài dòng dữ liệu (số sao, level, chuỗi ngày) lên một Google Sheet của bạn. Nhờ vậy, nếu iPad xoá dữ liệu của app thì tiến trình vẫn còn trong Sheet. Làm một lần, mất khoảng 10 phút.

## Các bước

1. Mở Google Sheets, tạo một bảng tính mới. Đặt tên tuỳ ý, ví dụ `X Learning`.
2. Trong bảng tính, vào menu **Tiện ích mở rộng** (Extensions) > **Apps Script**.
3. Xoá toàn bộ code mẫu trong trình soạn thảo. Mở file `apps-script/Code.gs` trong kho GitHub, sao chép toàn bộ nội dung và dán vào đó. Bấm biểu tượng lưu (hoặc Ctrl+S).
4. Bấm **Triển khai** (Deploy) > **Tuỳ chọn triển khai mới** (New deployment).
5. Bấm biểu tượng bánh răng cạnh "Chọn loại", chọn **Ứng dụng web** (Web app).
6. Điền:
   - **Thực thi dưới tên** (Execute as): **Tôi** (Me).
   - **Ai có quyền truy cập** (Who has access): **Bất kỳ ai** (Anyone).
7. Bấm **Triển khai**. Lần đầu Google sẽ hỏi cấp quyền: chọn tài khoản của bạn, bấm **Nâng cao** > **Đi tới ... (không an toàn)** > **Cho phép**. Đây là script do chính bạn dán vào nên an toàn.
8. Sao chép **URL ứng dụng web** (dạng `https://script.google.com/macros/s/.../exec`).
9. Trên iPad, mở Safari và truy cập một lần địa chỉ sau (thay `<URL>` bằng URL vừa sao chép ở bước 8):
   `https://peterhelpenglish-beep.github.io/kid-learning/#sheet=<URL>`
   App sẽ tự lưu URL vào bộ nhớ của app trên iPad rồi xoá phần `#sheet=...` khỏi thanh địa chỉ. Chỉ chấp nhận URL bắt đầu bằng `https://script.google.com/`.
   Lưu ý: app đã thêm vào Màn hình chính có thể có bộ nhớ riêng, tách khỏi Safari. Nếu sau khi chơi xong Sheet không có dữ liệu mới, hãy làm lại bước này rồi thêm app vào Màn hình chính từ chính trang vừa mở (Chia sẻ > Thêm vào MH chính), hoặc báo lại để đổi cách cấu hình.
10. Nếu app vẫn hiện bản cũ, đóng hẳn app rồi mở lại.

## Kiểm tra

Cho bé chơi hết một lượt (hoặc tự chơi thử). Quay lại Google Sheet: sẽ có thêm một tab tên `events` với 3 cột `at`, `type`, `json`. Mỗi hoạt động là một dòng `activity_done`, hết lượt chơi có thêm một dòng `session_done`.

Nếu chưa mở đường dẫn thiết lập ở bước 9, app vẫn chơi bình thường và bỏ qua việc đồng bộ. Nếu iPad đang offline, dữ liệu được giữ lại và gửi vào lần mở app sau.

## Lưu ý bảo mật

- **Bất kỳ ai có URL này đều có thể ghi thêm dòng vào Sheet của bạn.** Đừng chia sẻ URL ra ngoài. URL chỉ nằm trong bộ nhớ của app trên iPad, không nằm trong kho GitHub công khai. Dù vậy Sheet này nên dùng riêng cho app, không chứa dữ liệu quan trọng khác. Nếu URL bị lạm dụng, vào **Triển khai** > **Quản lý triển khai** để xoá và tạo lại URL mới, rồi mở lại đường dẫn ở bước 9 với URL mới.
- Nếu iPad xoá dữ liệu của app, URL cũng bị xoá: mở lại đường dẫn ở bước 9 một lần nữa.
- **Không ghi tên của bé vào Sheet** (tên tab, tên file, hay ô nào khác). App chỉ gửi số liệu ẩn danh, không có tên, ảnh hay vị trí.
- Chỉ chia sẻ bảng tính này với người bạn tin tưởng.

## Khôi phục dữ liệu

Khi mở URL ứng dụng web bằng trình duyệt (GET), script trả về dòng `session_done` mới nhất dưới dạng JSON (xp, sao, level, chuỗi ngày). Bản đầu tiên chưa tự khôi phục vào app; số liệu này dùng để đối chiếu hoặc nhập lại sau.

## Khi sửa Code.gs

Nếu bạn sửa `Code.gs` sau này, phải bấm **Triển khai** > **Quản lý triển khai** > biểu tượng bút chì > **Phiên bản mới** > **Triển khai** để thay đổi có hiệu lực. URL giữ nguyên.
