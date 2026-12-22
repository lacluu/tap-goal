# Tình trạng dự án Paper Strike 3D

*Cập nhật ngày 22/12/2026 theo bản mã trên máy, nhánh `main`.*

Paper Strike 3D là game bóng đá giấy 3D trên trình duyệt, xây bằng Three.js, React và TypeScript. Bản hiện tại đã có 73 màn giải đố, trình chỉnh sửa sân và bốn thể thức đấu trực tuyến. Bản build thành công và cả 73 cú sút mẫu đều ghi bàn trong mô phỏng. Nhiều tính năng vẫn nằm ở các thay đổi chưa commit, gồm máy chủ phòng đấu và phần xử lý gió.

## Người chơi có thể làm gì?

| Phần game | Tình trạng hiện tại |
| --- | --- |
| Cú sút | Đặt cầu thủ giấy quanh bóng, chỉnh góc, giữ để lấy lực rồi thả. Khoảng cách đặt quyết định cú sút sệt hay bổng. Góc tiếp xúc tạo độ xoáy. |
| Chơi đơn | Challenge cho một lần đặt ban đầu và tối đa ba lần đổi vị trí. Practice cho thử tự do và xem trước quỹ đạo. Các màn 71–73 có quạt làm lệch bóng khi bóng đang bay. |
| Sân và phát lại | Có trình chỉnh sửa sân tùy chỉnh, ảnh xem trước sân, chức năng lưu và xem lại cú sút. |
| Đấu trực tuyến | Shot Duel cho hai người luân phiên sút, mỗi người năm lượt. Penalty Shootout cho người sút và thủ môn bí mật chốt lựa chọn. Build the Wall cho một người xếp hàng rào để đối thủ sút. Knockout Cup cho tám người thi đấu và loại từng người qua mỗi vòng. |

## Kết quả kiểm tra trên bản hiện tại

| Kiểm tra đã chạy | Kết quả |
| --- | --- |
| Kiểm tra kiểu TypeScript qua `npm run lint` | Đạt. |
| Build production bằng Vite | Thành công, xuất vào thư mục tạm. |
| Mô phỏng cú sút mẫu qua `verify_levels.ts` | Đạt 73/73 màn với vị trí, góc và lực sút đã lưu. |
| Kiểm thử qua `server/match.test.ts` | Đạt 4/4 bài về luân lưu, hàng rào, cúp loại trực tiếp và ảnh hưởng của gió. |

Các lượt chơi thử trên hai trình duyệt, giải đấu tám kết nối và giao diện kích thước điện thoại đã được ghi nhận trong [báo cáo QA](docs/QA_REPORT.md). Lần cập nhật này chỉ chạy lại các kiểm tra tự động ở bảng trên.

## Trạng thái lưu trữ và vận hành

- **Git.** Commit gần nhất trên nhánh `main` là `f316986`. Thư mục `server/`, ảnh xem trước màn chơi và một số tệp giao diện mới vẫn chưa được Git theo dõi. Chỉ lấy commit này sẽ thiếu các phần đó.
- **Phòng đấu.** Máy chủ lưu phòng trong bộ nhớ. Người chơi có thể tải lại cùng tab để vào lại ghế của mình. Phòng hết hạn sau một giờ kể từ khi mọi người ngắt kết nối, hoặc mất khi máy chủ khởi động lại.
- **Triển khai.** Có thể chạy bản trực tuyến tại máy bằng `npm run build` rồi `npm run online`. Chơi từ xa cần máy chủ hỗ trợ HTTPS và WebSocket. Trạng thái triển khai công khai chưa được xác minh.
