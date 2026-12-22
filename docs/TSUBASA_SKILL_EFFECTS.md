# Đặc Tả Hiệu Ứng Skill Captain Tsubasa & Luật Bóng Chết (Sút Biên / Phạt Góc)

Tài liệu này mô tả chi tiết:
1. Tình trạng luật **sút biên / phạt góc / phát bóng lên** trong game gốc **Paper Strike 3D**.
2. Định nghĩa chuẩn các tình huống bóng chết đã được áp dụng trong chế độ **Trận đấu AI vs AI (Captain Tsubasa)**.
3. Kịch bản **Video Cut-in 3 hồi (5–10 giây)** khi cầu thủ kích hoạt tuyệt kỹ.
4. Bảng đặc tả **VFX trên sân, âm thanh và thông số quỹ đạo** cho toàn bộ **14 tuyệt kỹ**.

> **Ghi chú kiến trúc**: Toàn bộ module Captain Tsubasa được tách biệt trong thư mục `/src/tsubasa/`. Tài liệu này đồng bộ trực tiếp với nguồn dữ liệu đơn tại `/src/tsubasa/effectsSpec.ts`.

---

## 1. Kiểm Tra Game Gốc (Paper Strike 3D)

Qua rà soát mã nguồn gốc (`src/engine/CollisionManager.ts` và `src/controllers/GameController.ts`):
- Game gốc **chỉ có** trạng thái bóng ra ngoài sân (`out_of_bounds`) và trong chế độ 6v6 bóng được kẹp (`clamp`) giữ trong biên.
- Game gốc **chưa có** định nghĩa hoặc xử lý cho:
  - **Sút biên / Ném biên** (`throw_in`)
  - **Sút góc / Phạt góc** (`corner_kick`)
  - **Phát bóng lên** (`goal_kick`)

Vì vậy, 4 luật bóng chết dưới đây được định nghĩa mới và vận hành trực tiếp trong chế độ **Trận đấu AI vs AI** của phòng giả lập Captain Tsubasa (mà không can thiệp vật lý game gốc).

---

## 2. Định Nghĩa Luật Bóng Chết (Set Pieces)

| Loại tình huống | Mã (`SetPieceType`) | Điều kiện kích hoạt | Vị trí đặt bóng | Hành vi AI & Giới hạn | Gợi ý VFX & Thông báo |
| --- | --- | --- | --- | --- | --- |
| **Giao bóng giữa sân** (*Kickoff*) | `kickoff` | Đầu trận, sang hiệp 2, hoặc ngay sau khi một đội ghi bàn. | Chấm tròn giữa sân `(centerX, centerY)`. | Đội bị thủng lưới (hoặc đội A đầu trận) đứng trước bóng, đối phương đứng ngoài vòng tròn giữa sân. Không ép giới hạn cự ly; bóng chạm người đầu tiên bắt đầu tính nhịp tấn công. | Vòng sáng trắng ở chấm giao bóng + tiếng còi khai cuộc. |
| **Sút biên / Ném biên** (*Sideline Kick / Throw-in*) | `throw_in` | Toàn bộ bóng vượt qua hai đường biên dọc trên/dưới (`y < 0` hoặc `y > pitchH`). | Điểm cắt chính xác trên đường biên dọc (cách góc tối thiểu `18px`, trong sim clamp `36px`). | Quyền đá thuộc về **đội đối phương của người chạm bóng cuối cùng**. Đồng đội mở khoảng trống gần biên; bóng được chuyền/sút sệt vào trong sân. Không sút thẳng vào lưới khi chưa qua chân cầu thủ khác. | Vạch sáng xanh ngọc dọc đường biên + vòng tròn nhịp thở + banner **`SÚT BIÊN (THROW-IN)`**. |
| **Sút góc / Phạt góc** (*Corner Kick*) | `corner_kick` | Bóng vượt đường biên ngang phần sân nhà (ngoài khung thành) do cầu thủ **phòng ngự** hoặc **thủ môn** chạm cuối cùng (kể cả pha thủ môn đẩy bóng cứu thua trước cú sút skill). | Cung cờ góc gần nhất bên trái/phải khung thành đội phòng ngự. | Đội tấn công dồn người vào vòng cấm để đón bóng bổng/vô-lê. Người đá góc tạt xoáy vào khu vực trước gôn. Hậu vệ không đứng chắn quá sát cung góc. | Vòng sáng vàng tại cung góc + quỹ đạo tạt cong + banner **`PHẠT GÓC (CORNER KICK)`**. |
| **Phát bóng lên** (*Goal Kick*) | `goal_kick` | Bóng vượt đường biên ngang khung thành đối phương do cầu thủ **tấn công** chạm cuối cùng (sút chệch cột / vọt xà). | Mép vòng 5m50 trước khung thành đội phòng ngự. | Thủ môn phát bóng mạnh lên cho tiền vệ/tiền đạo ở khu vực giữa sân để mở đợt phản công mới. Đội tấn công lùi ra ngoài vòng cấm. | Ánh sáng vòng cấm thủ môn + thông báo **`PHÁT BÓNG LÊN (GOAL KICK)`**. |

### 2.1. Luật Bóng Giấy Theo Lượt & Sắp Xếp Đội Hình (AI vs AI)

- **Mỗi lượt 1 hành động**: Mỗi lượt (`turn_aiming` → `ball_moving`) cầu thủ hiện tại chỉ được thực hiện **1 lần sút** hoặc **1 lần chuyền** (hoặc **Skill Shot** khi đủ Spirit trong tầm sút).
- **Cầu thủ di chuyển ngẫu nhiên**: Sau mỗi cú sút/chuyền, các cầu thủ còn lại trên sân nhích ngẫu nhiên quanh vị trí đội hình gốc (`homeX, homeY`), riêng thủ môn di chuyển nhẹ trong phạm vi cầu môn.
- **Ai gần bóng nhất sút lượt tiếp**: Khi bóng dừng lăn trong sân (hoặc bị cầu thủ chạm/khống chế), cầu thủ gần bóng nhất sẽ nhận lượt kế tiếp.
- **Phạt góc (`corner_kick`)**: Cầu thủ gần cung góc nhất của đội tấn công được quyền **tạt chuyền** hoặc **sút thẳng xoáy**.
- **Sau khi vào goal**: Sau thời gian ăn mừng ngắn, **toàn bộ cầu thủ quay về đúng vị trí đội hình ban đầu** và **thủ môn đội bị ghi bàn cầm bóng** để bắt đầu lượt tiếp theo.
- **Sắp xếp đội hình 6v6**: Người chơi có thể mở **Sắp xếp đội hình**, chọn sơ đồ mẫu (`2-2-1`, `1-2-2`, `3-1-1`, `1-3-1`, `2-1-2`) hoặc kéo thả trực tiếp từng cầu thủ của cả 2 đội; dữ liệu được lưu tự động vào `localStorage` (`tsubasa_formations_v1`).

---

## 3. Chuẩn Kịch Bản Video Cut-in 3 Hồi (5–10 Giây)

Khi cầu thủ AI (khi `spirit >= 72` trong tầm dứt điểm) hoặc người xem nhấn **Kích hoạt Skill ngay** (hoặc **Xem Video** trong tab Giả lập / Cầu thủ / Luật & Effect), trận đấu tạm dừng và trình chiếu đoạn cut-in hoạt họa 60fps bằng Canvas2D (`TsubasaSkillCinematic.tsx`):

- **Thời lượng tùy chỉnh**: `5.0s`, `6.5s`, `8.0s`, `10.0s` (giới hạn an toàn trong khoảng `5–10s`, mặc định lấy theo `recommendedDurationSec` của từng skill).
- **Hồi 1 (`0% – 30%`) — Khởi động & Xuất hiện**: Nền tối sân vận động, đường speed-line hướng tâm, thẻ số áo cầu thủ trượt vào từ bên trái, quả bóng bắt đầu tụ sáng.
- **Hồi 2 (`30% – 72%`) — Tích tụ năng lượng đặc trưng**: Kích hoạt motif riêng theo `archetype` (vết cào mãnh hổ, tia sét, lốc xoáy kép, cung lưỡi dao, quỹ đạo cầu vồng...), độ rung camera tăng dần, quả bóng xoay nhanh kèm âm tần số quét tăng (`chargeFreqStart → chargeFreqEnd`).
- **Hồi 3 (`72% – 100%`) — Impact Frame & Chuyển cảnh vào sân**: Chớp manga trắng đen, sóng xung kích lớn, âm va chạm (`boom` / `slash` / `thunder` / `whistle`), phóng to tên chiêu thức nghiêng đậm. Khi kết thúc (hoặc nhấn **Bỏ qua**), lập tức quay lại sân và thực hiện cú sút kèm VFX trên đường bóng.

---

## 4. Đặc Tả Chi Tiết Hiệu Ứng Cho 14 Tuyệt Kỹ

### 4.1. Bảng Thông Số Kỹ Thuật & Quỹ Đạo

| Skill | Cầu thủ | Archetype | Màu chính / phụ | Video (s) | Trail & Hạt | Sóng xung kích / Rung | Chỉ báo rơi | Âm thanh (Hz / Loại) | Tốc độ | Xoáy (`curveForce`) | Rơi cuối (`lateDropFactor`) | Lắc (`knuckleWobble`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Drive Shot** (`drive_shot`) | Tsubasa Ozora | `drive` | `#38BDF8` / `#1D4ED8` | `6.5` | `ribbon` (8px) · 28 hạt | Có / `45%` | Có | `190 → 760` · `whistle` | `1.24x` | `0.35` | `0.92` | `0.08` |
| **Flying Drive Shot** (`flying_drive_shot`) | Tsubasa Ozora | `flying_drive` | `#60A5FA` / `#312E81` | `6.5` | `ribbon` (9px) · 34 hạt | Có / `52%` | Có | `220 → 880` · `slash` | `1.28x` | `0.95` | `0.85` | `0.10` |
| **Skywing Shot** (`skywing_shot`) | Tsubasa Ozora | `skywing` | `#0EA5E9` / `#0F172A` | `7.0` | `feather` (10px) · 36 hạt | Có / `65%` | Có | `160 → 940` · `boom` | `1.40x` | `0.20` | `0.72` | `0.05` |
| **Tiger Shot** (`tiger_shot`) | Kojiro Hyuga | `tiger` | `#F97316` / `#991B1B` | `6.5` | `flame` (12px) · 42 hạt | Có / `85%` | Không | `95 → 460` · `boom` | `1.45x` | `0.08` | `0.10` | `0.04` |
| **Raiju Shot** (`raiju_shot`) | Kojiro Hyuga | `raiju` | `#FACC15` / `#EA580C` | `7.5` | `lightning` (13px) · 46 hạt | Có / `95%` | Có | `120 → 920` · `thunder` | `1.52x` | `0.14` | `0.45` | `0.15` |
| **Fire Shot** (`fire_shot`) | Karl Heinz Schneider | `fire` | `#EF4444` / `#F59E0B` | `7.0` | `flame` (14px) · 52 hạt | Có / `92%` | Không | `110 → 620` · `boom` | `1.48x` | `-0.42` | `0.35` | `0.08` |
| **Kaiser Knuckle** (`kaiser_knuckle`) | Karl Heinz Schneider | `knuckle` | `#FB7185` / `#FDE047` | `6.0` | `wobble` (8px) · 26 hạt | Có / `58%` | Có | `250 → 520` · `slash` | `1.32x` | `0.10` | `0.72` | `0.95` |
| **Razor Shot** (`razor_shot`) | Makoto Soda | `razor` | `#2DD4BF` / `#0F766E` | `6.0` | `blade` (10px) · 30 hạt | Có / `55%` | Không | `310 → 980` · `slash` | `1.22x` | `1.15` | `0.25` | `0.05` |
| **Eagle Shot** (`eagle_shot`) | Hikaru Matsuyama | `eagle` | `#94A3B8` / `#38BDF8` | `6.0` | `feather` (9px) · 32 hạt | Có / `50%` | Không | `200 → 740` · `whistle` | `1.35x` | `0.05` | `0.08` | `0.04` |
| **Boomerang Shot** (`boomerang_shot`) | Taro Misaki | `boomerang` | `#818CF8` / `#38BDF8` | `6.0` | `ribbon` (9px) · 28 hạt | Không / `35%` | Có | `260 → 790` · `whistle` | `1.18x` | `-0.92` | `0.55` | `0.06` |
| **Field Prince Chip** (`prince_chip`) | Jun Misugi | `chip` | `#C084FC` / `#6B21A8` | `5.5` | `sparkle` (7px) · 30 hạt | Không / `25%` | Có | `360 → 860` · `whistle` | `1.08x` | `0.25` | `0.88` | `0.02` |
| **Falcon Shot** (`falcon_shot`) | Shun Nitta | `falcon` | `#22C55E` / `#FDE047` | `5.5` | `feather` (10px) · 30 hạt | Có / `56%` | Không | `240 → 910` · `slash` | `1.38x` | `0.22` | `0.25` | `0.06` |
| **Tornado Shot** (`tornado_shot`) | Ryoma Hino | `tornado` | `#06B6D4` / `#F97316` | `7.0` | `spiral` (13px) · 48 hạt | Có / `84%` | Có | `130 → 820` · `thunder` | `1.44x` | `-0.78` | `0.52` | `0.62` |
| **Miracle Knuckle Drive** (`miracle_drive`) | Juan Diaz | `miracle` | `#7DD3FC` / `#3B82F6` | `6.5` | `wobble` (9px) · 36 hạt | Có / `50%` | Có | `270 → 880` · `whistle` | `1.24x` | `0.52` | `0.86` | `0.75` |

### 4.2. Phân Cảnh 3 Hồi & Motif Hình Ảnh Từng Skill

1. **Drive Shot** — *Dải năng lượng xanh lam xoắn cầu vồng, khung ngắm góc cao và mũi tên rơi thẳng đứng.*
   - Hồi 1: Khởi động vòng xoáy xanh · Hồi 2: Nén topspin vượt xà ngang · Hồi 3: Drive Shot giáng lâm!
   - Banner sau sút: `Bóng vọt cao rồi chúc thẳng xuống!`
2. **Flying Drive Shot** — *Cánh gió xanh ngọc kép và quỹ đạo chéo uốn vòng lớn qua cột dọc.*
   - Hồi 1: Tăng tốc dọc biên · Hồi 2: Uốn cong không gian chéo · Hồi 3: Flying Drive bẻ góc chết!
   - Banner sau sút: `Đường cong chéo cực gắt!`
3. **Skywing Shot** — *Vòng sóng xung kích tốc độ siêu thanh và luồng gió trắng lao thẳng lên trời.*
   - Hồi 1: Vỗ cánh bầu trời · Hồi 2: Đạp gió lấy lực phóng thẳng · Hồi 3: Skywing xé mây!
   - Banner sau sút: `Phóng vút siêu tốc!`
4. **Tiger Shot** — *Ba vết cào năng lượng cam-đỏ xé toạc màn hình cùng vòng gầm xung kích đồng tâm.*
   - Hồi 1: Bản năng mãnh hổ Toho · Hồi 2: Vết cào rực cam & tiếng gầm · Hồi 3: Tiger Shot xuyên lưới!
   - Banner sau sút: `Sóng xung kích Mãnh Hổ!`
5. **Raiju Shot** — *Tia sét vàng-cam giật khắp nền tối, mặt đất nứt sáng trước cú sút bật ngược lên xà.*
   - Hồi 1: Cắm mũi giày sấm sét · Hồi 2: Lôi điện cuộn quanh trái bóng · Hồi 3: Raiju Shot giáng sấm!
   - Banner sau sút: `Sấm sét Raiju bốc thẳng!`
6. **Fire Shot** — *Biển tia lửa đỏ-vàng bùng nổ quanh trái bóng, vệt khói nóng và chớp lửa đảo chiều.*
   - Hồi 1: Ngọn lửa Hoàng Đế Đức · Hồi 2: Quả cầu ma sát bốc cháy · Hồi 3: Fire Shot thiêu đốt khung thành!
   - Banner sau sút: `Bóng rực lửa bay xé gió!`
7. **Kaiser Knuckle** — *Vòng méo không khí rung giật nhịp kép và mũi tên đảo hướng bất ngờ.*
   - Hồi 1: Khóa xoáy bằng không · Hồi 2: Áp suất khí động biến dạng · Hồi 3: Kaiser Knuckle đảo hướng!
   - Banner sau sút: `Bóng lắc lư khó lường!`
8. **Razor Shot** — *Cung kiếm bán nguyệt màu ngọc bích xoay cắt chéo màn hình với tia lửa bạc.*
   - Hồi 1: Chém má ngoài sắc lẹm · Hồi 2: Lưỡi dao xanh lướt mặt cỏ · Hồi 3: Razor Shot cắt ngọt!
   - Banner sau sút: `Đường cong lưỡi dao cực gắt!`
9. **Eagle Shot** — *Cơn bão tuyết xanh bạc và vệt lông đại bàng lướt thấp tốc độ cao.*
   - Hồi 1: Gió tuyết Hokkaido · Hồi 2: Bóng lướt sát mặt băng · Hồi 3: Eagle Shot xuyên phòng tuyến!
   - Banner sau sút: `Lướt sệt như mũi tên tuyết!`
10. **Boomerang Shot** — *Cung ánh sáng tím-xanh uốn vòng kép quay ngược vào góc xa.*
    - Hồi 1: Vẽ cung tròn nghệ thuật · Hồi 2: Xoáy ngược hướng cột xa · Hồi 3: Boomerang cuộn lưới!
    - Banner sau sút: `Đường cong nghệ thuật!`
11. **Field Prince Chip** — *Mưa ánh sao tím dịu và đường cong vồng cao tinh tế vượt tầm tay thủ môn.*
    - Hồi 1: Đọc vị thủ môn dâng cao · Hồi 2: Bấm nhẹ tạo quỹ đạo mềm · Hồi 3: Lốp bóng Hoàng Tử!
    - Banner sau sút: `Cú lốp bóng tinh tế!`
12. **Falcon Shot** — *Vòng nón âm thanh xanh lá-vàng lao chớp nhoáng xuyên không khí.*
    - Hồi 1: Tăng tốc phản công · Hồi 2: Bắt vô-lê tầm trung · Hồi 3: Falcon Shot vồ mồi!
    - Banner sau sút: `Nhanh như chim ưng!`
13. **Tornado Shot** — *Hai luồng lốc xoáy kép cyan và cam quấn quanh trái bóng tạo vòng hút mạnh.*
    - Hồi 1: Xoay người tích tụ lốc xoáy · Hồi 2: Cuộn gió xanh-cam dữ dội · Hồi 3: Tornado Shot cuốn phăng!
    - Banner sau sút: `Lốc xoáy kép Tornado!`
14. **Miracle Knuckle Drive** — *Dải sao băng xanh bạc đan xen vòng nhiễu sóng không thể đoán trước hướng rơi.*
    - Hồi 1: Nhịp Tango ảo thuật · Hồi 2: Lắc xoáy giữa không trung · Hồi 3: Miracle Drive khó lường!
    - Banner sau sút: `Quỹ đạo ảo thuật khó đoán!`

---

## 5. Ghi Chú Nâng Cấp Tiếp Theo (Tùy Chọn)

- Có thể thay hoặc phủ thêm video `.mp4`/WebM thật của từng nhân vật vào `TsubasaSkillCinematic.tsx` khi có nguồn video bản quyền.
- Trong `TsubasaMatchViewer.tsx`, vệt bóng hiện đang dùng đường phát sáng kết hợp hạt và độ cong/lắc thực tế theo `curveForce` và `knuckleWobble`; có thể nâng cấp thêm bộ vẽ riêng cho từng `trailStyle` (`lightning`, `blade`, `spiral`, `sparkle`) trực tiếp trên sân 2.5D.
- Nếu muốn áp dụng luật **sút biên / phạt góc** cho game gốc 3D, cần mở rộng `CollisionManager.ts` (phân biệt biên dọc `throw_in` với biên ngang `corner_kick` / `goal_kick` dựa trên người chạm cuối) và `GameController.ts`.
