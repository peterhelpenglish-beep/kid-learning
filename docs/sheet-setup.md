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
9. Dán URL vào chính app trên iPad (cách này dùng được cả khi app đã thêm vào Màn hình chính, vì app có bộ nhớ riêng, tách khỏi Safari):
   - Mở app. Ở màn hình đầu có chữ **X Learning** (hoặc ở màn hình "See you tomorrow!" nếu bé đã chơi xong hôm nay), dùng một ngón tay **nhấn giữ liên tục 3 giây** lên chữ **X Learning**. Ở màn hình "See you tomorrow!" có thể nhấn giữ lên robot hoặc lên dòng chữ tiêu đề.
   - Một khung nhỏ dành cho phụ huynh hiện ra. Trả lời phép tính (ví dụ `7 + 5 = ?`) rồi bấm **OK**. Nếu sai, app đổi phép tính khác.
   - Dán URL ở bước 8 vào ô, bấm **Save**. Thấy chữ **Saved** là xong. Nếu hiện **Invalid link**, kiểm tra lại: URL phải bắt đầu bằng `https://script.google.com/`. Bấm **Close** để đóng khung.
   - Cách dự phòng: mở một lần địa chỉ `https://peterhelpenglish-beep.github.io/kid-learning/#sheet=<URL>` (thay `<URL>` bằng URL ở bước 8) trong Safari. Cách này chỉ lưu vào bộ nhớ của Safari, không chắc áp dụng cho app trên Màn hình chính, nên ưu tiên cách nhấn giữ ở trên.
10. Nếu app vẫn hiện bản cũ, đóng hẳn app rồi mở lại.

## Kiểm tra

Cho bé chơi hết một lượt (hoặc tự chơi thử). Quay lại Google Sheet: sẽ có thêm một tab tên `events` với 4 cột `at`, `type`, `json`, `id`. Mỗi hoạt động là một dòng `activity_done`, hết lượt chơi có thêm một dòng `session_done`.

Nếu chưa dán URL ở bước 9, app vẫn chơi bình thường và bỏ qua việc đồng bộ. Nếu iPad đang offline, dữ liệu được giữ lại và gửi vào lần mở app sau.

## Lưu ý bảo mật

- **Bất kỳ ai có URL này đều có thể ghi thêm dòng vào Sheet của bạn.** Đừng chia sẻ URL ra ngoài. URL chỉ nằm trong bộ nhớ của app trên iPad, không nằm trong kho GitHub công khai. Dù vậy Sheet này nên dùng riêng cho app, không chứa dữ liệu quan trọng khác. Nếu URL bị lạm dụng, vào **Triển khai** > **Quản lý triển khai** để xoá và tạo lại URL mới, rồi làm lại bước 9 với URL mới.
- Nếu iPad xoá dữ liệu của app, URL cũng bị xoá: làm lại bước 9 một lần nữa.
- **Không ghi tên của bé vào Sheet** (tên tab, tên file, hay ô nào khác). App chỉ gửi số liệu ẩn danh, không có tên, ảnh hay vị trí.
- Chỉ chia sẻ bảng tính này với người bạn tin tưởng.

## Khôi phục dữ liệu

Khi mở URL ứng dụng web bằng trình duyệt (GET), script trả về dòng `session_done` mới nhất dưới dạng JSON (xp, sao, level, chuỗi ngày). Bản đầu tiên chưa tự khôi phục vào app; số liệu này dùng để đối chiếu hoặc nhập lại sau.

## Giới hạn của script

Để tránh Sheet bị ghi bừa, `Code.gs` chỉ nhận hai loại sự kiện (`activity_done`, `session_done`), mỗi lần gửi tối đa 50 sự kiện và 50 KB, bỏ qua sự kiện trùng `id` (trong 200 dòng gần nhất) và từ chối ghi khi Sheet đã có 20000 dòng. Khi chạm giới hạn 20000 dòng, hãy lưu trữ hoặc xoá bớt dòng cũ trong tab `events`.

## Khi sửa Code.gs

Nếu bạn sửa `Code.gs` sau này, phải bấm **Triển khai** > **Quản lý triển khai** > biểu tượng bút chì > **Phiên bản mới** > **Triển khai** để thay đổi có hiệu lực. URL giữ nguyên.
