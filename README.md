# Vietnam Map Maker · Vẽ bản đồ Việt Nam theo tỉnh

**Dùng ngay, không cần cài đặt:** **[portfolio.kieunhungtruong.com/demos/vietnam-map](https://portfolio.kieunhungtruong.com/demos/vietnam-map/)**

Công cụ miễn phí để vẽ **bản đồ tô màu theo tỉnh** (choropleth) cho Việt Nam, xuất hình sắc nét để đưa thẳng vào bài báo, luận văn, báo cáo. Có bản đồ **34 tỉnh, thành phố** (từ 1/7/2025) và **63 tỉnh, thành phố** (trước 1/7/2025), chuyển qua lại bằng một nút; cả hai luôn hiển thị **quần đảo Hoàng Sa và quần đảo Trường Sa**. Dữ liệu được xử lý ngay trên máy của bạn, **không tải lên máy chủ nào**.

*[English below](#english)*

<p align="center"><img src="docs/img/sample-vi.png" width="46%" alt="Bản đồ mẫu, tiếng Việt, tô màu"> <img src="docs/img/sample-en.png" width="46%" alt="Sample map, English, black-and-white hatching"></p>
<p align="center"><img src="docs/img/sample-dark-vi.png" width="60%" alt="Bản đồ 63 tỉnh, nền tối, có hai khung phóng to"></p>
<p align="center"><sub>Các hình trên được xuất từ công cụ với <b>dữ liệu minh hoạ ngẫu nhiên</b>, không phải số liệu thật.</sub></p>

---

## Cách dùng nhanh (3 bước)

Lần đầu mở, công cụ hiện **hướng dẫn từng bước** chỉ vào từng nút (bấm Tiếp, Trước, Bỏ qua hoặc Esc); xem lại bằng nút **?** ở thanh trái. Bản đồ mở sẵn với dữ liệu minh hoạ một chỉ số, nền tối, thang màu DkViolet; đổi sang nền sáng bằng nút mặt trời ở cuối thanh phải.

![Giao diện](docs/img/vi-01-overview.png)

Giao diện bố trí như một trình xem bản đồ: bản đồ ở giữa, hai thanh biểu tượng ở hai bên, bấm biểu tượng nào thì bảng tương ứng mở ra (bấm lại hoặc bấm × để đóng).

- **Thanh bên trái (nội dung):** ⊕ Dữ liệu · ▣ Khung phóng to · T Tiêu đề, chú giải · ⤓ Xuất hình. Nút » ở dưới cùng hiện tên các biểu tượng.
- **Thanh bên phải (trình bày):** Màu và phân lớp · Đường viền · Nhãn, và nút đổi nền sáng/tối ở cuối thanh.
- **Thanh trên:** chọn **34 tỉnh / 63 tỉnh**, ngôn ngữ **VI / EN**, và nút **Tải hình xuống**.
- **Góc dưới bên phải bản đồ:** phóng to, thu nhỏ, về toàn bộ (nút hình ngôi nhà), toàn màn hình. Cuộn chuột để phóng to, kéo nền để di chuyển, như bản đồ trên web: đường ranh và nhãn giữ nguyên độ dày và cỡ chữ, nhãn hiện đúng các tỉnh trong khung nhìn. **Hình tải về là đúng khung đang nhìn**; bấm nút ngôi nhà trước khi tải nếu muốn cả nước. Khi phóng to, bản đồ tự chuyển sang lớp ranh giới chi tiết (dựng từ 3.317 xã của HDX 2025) và hiện thêm **ranh giới xã**; tắt được ở mục Ranh giới.

### Bước 1. Chuẩn bị dữ liệu và tải lên

Dữ liệu chỉ cần **một cột tên tỉnh (hoặc mã tỉnh)** và **một cột giá trị**. Bấm **Tải file mẫu** để có sẵn danh sách tỉnh, chỉ việc điền số.

| ten_tinh | gia_tri |
|---|---|
| Hà Nội | 12,5 |
| TP. Hồ Chí Minh | 9,8 |
| … | … |

Chọn loại file rồi bấm **Chọn file** (hoặc kéo thả file vào khung):

| Loại | Ghi chú |
|---|---|
| **CSV / TXT** | Tự nhận dấu phân cách `,` `;` hoặc tab, và số kiểu Việt (`1.234,5`) lẫn kiểu Anh (`1,234.5`) |
| **Excel** (.xlsx, .xls) | Tự mở sheet nhiều dữ liệu nhất; đổi sheet được |
| **Stata .dta** | Stata 8 đến 18. Nếu cột tỉnh là số có *value label*, công cụ dùng luôn nhãn |
| **JSON** | Mảng đối tượng `[{"tinh": "...", "gia_tri": 1}]` hoặc `{"Hà Nội": 1, ...}` |
| **Dán từ Excel** | Bôi đen bảng (kể cả dòng tiêu đề) trong Excel/Google Sheets, Ctrl+C rồi dán vào |

![Bảng dữ liệu](docs/img/vi-02-data.png)

Công cụ **tự nhận cột tỉnh và cột giá trị**, rồi báo ngay số tỉnh đã khớp và những tên chưa nhận ra.

- **Tên tỉnh** viết có dấu hay không dấu, có hay không "Tỉnh"/"Thành phố"/"TP." đều được: `Thừa Thiên Huế`, `thua thien hue`, `TP.HCM`, `Ho Chi Minh City`…
- **Mã tỉnh** theo danh mục của Tổng cục Thống kê (GSO): `1`, `01`, `79`… Vì mã cũ và mã mới trùng nhau một phần (ví dụ 15 là Yên Bái trong hệ 63 tỉnh nhưng là Lào Cai trong hệ 34), hãy kiểm tra ô **Dữ liệu theo hệ** và đổi nếu công cụ đoán sai.
- **Mã tỉnh 3 chữ số kiểu VHLSS 2004–2008** (`101` Hà Nội, `103` Hải Phòng, … `823` Cà Mau) được nhận luôn và quy về mã 2 chữ số của 63 tỉnh; `105` Hà Tây gộp vào Hà Nội như sau năm 2008. Một cột trộn cả mã 3 chữ số (các đợt cũ) và mã 2 chữ số (các đợt sau) cũng được; dùng **Lọc theo cột** để chọn năm.
- **Dữ liệu 63 tỉnh cũ, vẽ bản đồ 34 tỉnh:** công cụ tự gộp theo bảng chuyển đổi [`data/crosswalk_63_34.csv`](data/crosswalk_63_34.csv). Bạn chọn gộp bằng *trung bình, tổng, lớn nhất* hoặc *nhỏ nhất*. Với tỷ lệ (%), trung bình đơn giản **không** có trọng số dân số. Nếu cần chính xác, hãy tự tính lại theo 34 tỉnh rồi tải lên.
- **Dữ liệu bảng (nhiều năm):** dùng **Lọc theo cột** để chọn một năm.
- **Tên hiển thị của chỉ số:** chú giải và ô thông tin không dùng tên biến (`thu_nhap_bq`) mà dùng tên đọc được. Nếu file Stata có *variable label*, công cụ lấy nhãn đó; nếu không, dấu `_` được đổi thành khoảng trắng. Sửa lại trong ô **Tên hiển thị của chỉ số**.
- **Hai chỉ số trên cùng một bản đồ:** mục **Lớp 2: vòng tròn tỉ lệ** chọn thêm một cột; tỉnh được tô màu theo chỉ số 1, vòng tròn có diện tích tỉ lệ với chỉ số 2 (ví dụ tô màu tỷ lệ hộ nghèo, vòng tròn số hộ). Lớp 2 có chú giải riêng, kéo đi đâu cũng được; đổi màu và cỡ vòng tròn lớn nhất ngay ở đó. Khi gộp 63 sang 34, lớp 2 mặc định cộng tổng.

### Bước 2. Chỉnh màu, nhãn, chữ

![Màu và phân lớp](docs/img/vi-03-colors.png)

- **Bảng màu:** màu tuần tự (Blues, YlOrRd, Viridis…), màu phân kỳ (RdBu…) cho số có âm và dương, màu phân loại cho cột chữ. Có nút **Đảo màu**.
- **Kiểu tô:** *Màu*, *Thang xám*, hoặc **Gạch nét** khi tạp chí chỉ in đen trắng.
- **Chia lớp:** phân vị, khoảng đều, ngắt tự nhiên (Jenks), tự nhập ngưỡng, hoặc tô liên tục.
- **Ô không có dữ liệu:** màu xám, có thể thêm gạch chéo.
- **Đường viền:** màu và độ dày của viền tỉnh và viền ngoài.
- **Nền sáng hoặc tối:** bấm nút mặt trăng / mặt trời ở cuối thanh bên phải. Nền sáng cho bài báo, bản in. **Nền tối** cho slide, màn hình lớn hay chủ đề nặng nề: giá trị thấp dùng màu tối để chìm vào nền, giá trị cao sáng rực để nổi lên, viền tỉnh mảnh và mờ để không lấn màu dữ liệu. Các thang màu có viền vàng (DkLime, DkMagenta, DkCyan, DkAmber, DkViolet; phân kỳ DkBlueGold, DkCyanPink có tâm xám tối) được thiết kế riêng cho nền tối. Đổi kiểu nền sẽ đặt lại màu viền, màu chữ, màu ô trống cho hợp nền mới.

![Nhãn](docs/img/vi-04-labels.png)

- **Ngôn ngữ trên bản đồ:** Tiếng Việt hoặc English (tên tỉnh, chú giải, "Không có dữ liệu"/"No data").
- **Hiện trên mỗi tỉnh:** tên, số liệu, hoặc cả hai. Có tuỳ chọn số chữ số thập phân và đơn vị (ví dụ `%`).
- **Kéo nhãn để không bị dính chữ.** Bấm vào một nhãn (hoặc tiêu đề, chú giải) để chọn, rồi chỉnh **Cỡ**, **Ẩn** hoặc **Đặt lại**. Phím mũi tên nhích từng chút (giữ Shift để nhích nhanh hơn). Khi kéo nhãn ra xa, công cụ tự vẽ đường dẫn về tỉnh.

![Kéo nhãn trên bản đồ](docs/img/vi-05-map-labels.png)

#### Khung phóng to một vùng

Đồng bằng sông Hồng hay TP. Hồ Chí Minh có nhiều tỉnh nhỏ, nhãn dễ dính nhau. Bảng **Khung phóng to** (thanh trái) đặt vùng đó vào một khung riêng, phóng to ngay trên bản đồ:

<p align="center"><img src="docs/img/vi-07-inset-panel.png" width="32%" alt="Mục khung phóng to"> <img src="docs/img/vi-07-insets.png" width="62%" alt="Bản đồ 63 tỉnh với hai khung phóng to"></p>

1. Bấm một **vùng có sẵn** (Đồng bằng sông Hồng, TP. Hồ Chí Minh và lân cận, Đồng bằng sông Cửu Long), hoặc bấm nút **phóng to một vùng** ở cụm nút góc phải bản đồ (hay **Vẽ vùng trên bản đồ** trong bảng) và khoanh vùng như khi cắt màn hình: bản đồ tối lại, kéo chuột (hoặc đặt hai ngón tay trên màn hình cảm ứng) vẽ một hình chữ nhật, có hiện kích thước theo km. Thả ra thì khung nằm ngay tại chỗ, liền với bản đồ; kéo khung sang một bên rồi kéo **góc dưới bên phải** để phóng to. Sau đó nút tự tắt, cuộn chuột lại phóng to bản đồ như thường. Esc để huỷ.
2. **Kéo khung** (bấm vào chỗ trống trong khung) tới chỗ trống trên bản đồ. Chỉnh **Độ rộng** và **Tên khung** trong danh sách; nút **Xoá** để bỏ khung.
3. Nhãn trong khung kéo, đổi cỡ, ẩn được như nhãn thường. Mặc định nhãn của vùng đó trên bản đồ chính được ẩn đi và có đường nối từ vùng tới khung; bỏ chọn nếu không cần.

Khung được giữ nguyên khi tải về PNG, JPG, PDF hay SVG, và được nhớ khi bạn mở lại trang hoặc chuyển giữa 34 và 63 tỉnh.

Bảng **Tiêu đề, chú giải** (thanh trái) dùng để thêm tiêu đề, phụ đề, tên chú giải và dòng ghi chú nguồn dưới bản đồ.

### Bước 3. Xuất hình

![Xuất hình](docs/img/vi-06-export.png)

| Định dạng | Khi nào dùng |
|---|---|
| **PNG** (mặc định 1200 DPI, mức nét nhất) | Word, PowerPoint, nộp tạp chí. Thông tin DPI được ghi vào file nên Word chèn đúng kích thước. Nếu hình quá lớn so với giới hạn của trình duyệt (khoảng 120 triệu điểm ảnh), DPI tự giảm vừa đủ và có ghi chú |
| **JPG** | Khi nơi nhận chỉ chấp nhận JPG |
| **PDF** (vector) | LaTeX/Overleaf, in ấn. Phóng to bao nhiêu cũng nét; font tiếng Việt được nhúng sẵn |
| **SVG** (vector) | Sửa tiếp trong Illustrator, Inkscape, Figma |

Nhập **chiều rộng theo cm** đúng cỡ hình trong bài (thường 8 cm cho một cột, 16 cm cho cả trang). Hình tải về giữ nguyên khung nền như đang thấy trên màn hình (kéo rộng cửa sổ hoặc đóng bảng bên để có nền rộng hơn). Bật **Cắt sát nội dung** nếu muốn bỏ phần nền thừa quanh bản đồ.

---

## Về ranh giới và Hoàng Sa, Trường Sa

- **34 tỉnh, thành phố:** ranh giới hành chính cấp tỉnh do **Cục Đo đạc, Bản đồ và Thông tin địa lý Việt Nam** cung cấp, phát hành qua [OCHA/HDX](https://data.humdata.org/dataset/cod-ab-vnm) theo giấy phép **CC BY-IGO**. Đường biên đã được làm gọn (khoảng 3% số điểm) cho nhẹ, đủ chi tiết cho hình cỡ trang A4.
- **Hoàng Sa và Trường Sa luôn được vẽ** và ghi tên ("Quần đảo Hoàng Sa (Đà Nẵng)", "Quần đảo Trường Sa (Khánh Hòa)"). Mặc định hai quần đảo được tô theo màu tỉnh quản lý; bỏ chọn trong bảng Màu nếu muốn để trống. Tên quần đảo không thể ẩn.
  - Lưu ý về dữ liệu: polygon Trường Sa trong bộ dữ liệu gốc chỉ gồm 12 đảo, đá ở cụm phía bắc (khoảng 9,7–11,1° Bắc). Công cụ vẽ đúng như dữ liệu gốc và không tự thêm đảo.
- **63 tỉnh (trước 1/7/2025):** được **dựng lại từ chính bộ dữ liệu HDX năm 2025 ở cấp xã** (khoảng 3.300 xã, phường), bằng cách gom các xã về tỉnh cũ của chúng. Nhờ vậy đường bờ biển, biên giới và hai quần đảo của bản 63 tỉnh trùng khít với bản 34 tỉnh, và mỗi tỉnh cũ nằm gọn trong tỉnh mới mà nó được sáp nhập vào. Mỗi xã được gán cho tỉnh cũ chiếm phần lớn diện tích của xã đó (chỉ xét các tỉnh cũ đã hợp thành tỉnh mới của xã). Vì ranh giới xã sau sắp xếp không luôn trùng ranh giới tỉnh cũ, một số xã nằm vắt qua hai tỉnh cũ sẽ thuộc trọn về một bên; đây là bản đồ để trình bày số liệu, không phải bản đồ địa chính. Kiểm tra: diện tích từng tỉnh dựng lại lệch trung vị 0,6% so với số liệu chính thức. Đà Nẵng và Khánh Hòa nhỏ hơn số chính thức vì huyện đảo Hoàng Sa, Trường Sa được vẽ thành vùng riêng. Xem [`scripts/build-63.mjs`](scripts/build-63.mjs).
- **Ghi nguồn:** dòng ghi chú mặc định dưới bản đồ đã ghi nguồn ranh giới theo yêu cầu của giấy phép CC BY-IGO. Bạn có thể sửa câu chữ nhưng nên giữ nguồn.

## Chạy trên máy của bạn

Không cần cài gì: tải repo về (**Code → Download ZIP**), giải nén, rồi **mở `index.html` bằng Chrome/Edge/Firefox**. Công cụ chạy được cả khi không có mạng.

## Gắn vào trang web khác

```html
<iframe src="https://portfolio.kieunhungtruong.com/demos/vietnam-map/?lang=vi" style="width:100%;height:1100px;border:0" loading="lazy"></iframe>
```

Các tham số URL: `lang=vi|en` (ngôn ngữ), `level=34|63` (bộ bản đồ), `demo=1` (nạp dữ liệu minh hoạ), `embed=1` (giao diện gọn).

## Tự dựng lại các lớp ranh giới

Các lớp đã có sẵn trong `geo/`, không cần chạy gì. Nếu muốn tự dựng lại (cần Node.js 18 trở lên):

```bash
npm install
# tải vnm_admin_boundaries.shp.zip từ HDX, giải nén vào raw/hdx/
npm run build:34
# 63 tỉnh từ lớp xã HDX; --ref là một lớp 63 tỉnh cũ bất kỳ (shapefile/GeoJSON), chỉ dùng để
# quyết định mỗi xã thuộc tỉnh cũ nào, hình dạng của nó không được chép sang
node scripts/build-63.mjs --ref raw/old63.shp --ref-name-field Name
node scripts/build-geo.mjs --level 63 --input raw/build/old63.json --name-field __name \
     --islands-from raw/hdx/vnm_admin1.shp --islands-name-field adm1_name --simplify 25%
# lớp chi tiết khi phóng to: các xã, gắn mã tỉnh 34 và 63 (cần chạy build-63 trước)
npm run build:detail
```

`build-63.mjs` in ra số xã khó gán (tỉnh cũ được chọn phủ dưới 80% diện tích xã) vào `raw/build/audit.json` để bạn kiểm tra.

Hoặc dùng thẳng một lớp 63 tỉnh của bạn bằng [`scripts/build-geo.mjs`](scripts/build-geo.mjs):

```bash
# 63 tỉnh: file của bạn, NAME là tên cột chứa tên tỉnh.
# Nếu file không có Hoàng Sa/Trường Sa thành vùng riêng, lấy hai quần đảo từ file HDX:
node scripts/build-geo.mjs --level 63 --input raw/old63/provinces.shp --name-field NAME \
     --islands-from raw/hdx/vnm_admin1.shp --islands-name-field adm1_name
```

Script ghép tên tỉnh với danh mục trong [`scripts/provinces.mjs`](scripts/provinces.mjs) và **dừng lại, không ghi file, nếu thiếu tỉnh nào hoặc thiếu một trong hai quần đảo**. Kết quả là `geo/vn63.js`.

## Cấu trúc repo

```
index.html            giao diện
js/app.js             đọc dữ liệu, ghép tỉnh, phân lớp, vẽ, kéo nhãn, xuất hình
js/dta.js             đọc file Stata .dta (113–119) ngay trong trình duyệt
js/i18n.js            chữ giao diện tiếng Việt / tiếng Anh
geo/vn34.js           ranh giới 34 tỉnh (TopoJSON, sinh bởi scripts/build-geo.mjs)
geo/vn63.js           ranh giới 63 tỉnh, dựng lại từ lớp xã (scripts/build-63.mjs)
geo/vn-detail.js      các xã (HDX 2025) gắn mã tỉnh 34 và 63, chỉ tải khi phóng to (scripts/build-detail.mjs)
data/                 danh mục 34 tỉnh, 63 tỉnh và bảng chuyển đổi 63 → 34
scripts/              build ranh giới, danh mục tỉnh, font
vendor/               d3, topojson-client, SheetJS, jsPDF, svg2pdf.js
fonts/                Noto Sans (đủ dấu tiếng Việt), nhúng vào PDF/SVG/PNG
```

## Giấy phép

- Mã nguồn: [MIT](LICENSE).
- Ranh giới 34 tỉnh: CC BY-IGO, Cục Đo đạc, Bản đồ và Thông tin địa lý Việt Nam qua OCHA/HDX.
- Font Noto Sans: SIL Open Font License 1.1 ([fonts/OFL.txt](fonts/OFL.txt)).
- Thư viện trong `vendor/`: d3 (ISC), topojson-client (ISC), SheetJS Community Edition (Apache 2.0), jsPDF (MIT), svg2pdf.js (MIT).

Góp ý hoặc báo lỗi: mở một [issue](https://github.com/Kieunhungtruong/vietnam-map-maker/issues).

---

<a id="english"></a>
## English

**Use it now:** **[portfolio.kieunhungtruong.com/demos/vietnam-map](https://portfolio.kieunhungtruong.com/demos/vietnam-map/?lang=en)**

A free, in-browser tool for **publication-quality choropleth maps of Vietnam's provinces**: the **34 provinces and cities in force since 1 July 2025** or the **63 in force before it**, switched with one button, always drawn with the **Hoang Sa and Truong Sa archipelagos**. Your data is processed on your own computer and never uploaded to a server.

![Interface](docs/img/en-01-overview.png)

On the first visit a **step-by-step guide** points at each control (Next, Back, Skip or Esc); replay it with the **?** button on the left bar. The map opens with one demo indicator on a dark map with the DkViolet ramp; the sun button at the bottom of the right bar switches to a light map. The layout follows a map viewer: the map in the middle and a rail of icons on each side; each icon opens its panel (click again or × to close). **Left rail (content):** Data, Zoom insets, Titles and legend, Export. **Right rail (styling):** Colours and classes, Borders, Labels. The top bar switches **34 / 63 provinces**, **VI / EN** and has **Download**. The buttons at the bottom right zoom in and out, go home (whole country) and full screen. Scroll to zoom and drag to pan, as in a web map: lines and labels keep their size. **Downloads show exactly the current view**; press home first for the whole country. When zoomed in, the map switches to a detailed layer built from the 3,317 communes (HDX 2025) and shows **commune boundaries** (can be turned off under Borders).

### 1. Load your data

You need **one column with province names (or GSO codes)** and **one value column**. Click **Download template** for a ready-made list of provinces.

Pick a file type: **CSV/TXT**, **Excel**, **Stata .dta** (versions 8–18, value labels supported), **JSON**, or **Paste from Excel**. The tool finds the province and value columns, then reports how many provinces matched and which names it did not recognise.

![Data panel](docs/img/en-02-data.png)

- Names work with or without Vietnamese diacritics and prefixes (`Thừa Thiên Huế`, `thua thien hue`, `TP.HCM`, `Ho Chi Minh City`).
- GSO codes overlap between the old and new systems (15 is Yen Bai among the 63 but Lao Cai among the 34), so check **Data uses** if the guess is wrong.
- **3-digit codes as in VHLSS 2004–2008** (`101` Ha Noi … `823` Ca Mau) are recognised and converted to the 2-digit codes of the 63 provinces; `105` Ha Tay is merged into Ha Noi, as after 2008. A column mixing 3-digit (early waves) and 2-digit codes works too.
- **Data for the old 63 provinces** is combined into the 34 new ones with [`data/crosswalk_63_34.csv`](data/crosswalk_63_34.csv), by mean, sum, max or min. A plain mean of rates is **not** population-weighted.
- **Panel data:** use **Filter by column** to pick one year.
- **Indicator display name:** the legend and tooltip use a readable name, not the variable name. A Stata *variable label* is used when present; otherwise underscores become spaces. Edit it in **Display name of the indicator**.
- **Two indicators on one map:** **Layer 2: proportional circles** adds a second column; provinces are coloured by indicator 1 and circles are sized (by area) by indicator 2, with a separate movable legend. When combining 63 into 34, layer 2 sums by default.

### 2. Style it

![Colours](docs/img/en-03-colors.png) ![Labels](docs/img/en-04-labels.png)

- **Palettes:** sequential, diverging and categorical; reversible. **Fill style:** colour, greyscale, or **hatching** for black-and-white print.
- **Classes:** quantiles, equal intervals, Jenks natural breaks, custom breaks, or continuous.
- **Map language:** Vietnamese or English. **Labels:** name, value, or both, with decimals and a unit.
- **Light or dark map:** the moon / sun button at the bottom of the right bar. The dark style is for slides and screens: low values are dark and sink into the background, high values are bright, and province borders are thin and translucent. Ramps outlined in gold (DkLime, DkMagenta, DkCyan, DkAmber, DkViolet; diverging DkBlueGold and DkCyanPink with a dark grey centre) are made for it.
- **Drag any label, the title or the legend** so nothing overlaps. Click one to resize it, hide it or reset it; arrow keys nudge it. Leader lines are drawn automatically for moved labels.

![Dragging labels](docs/img/en-05-map-labels.png)

#### Zoom insets

Small, crowded areas (the Red River Delta, Ho Chi Minh City) can be enlarged in their own frame on the map.

<p align="center"><img src="docs/img/en-07-inset-panel.png" width="32%" alt="Zoom inset panel"> <img src="docs/img/en-07-insets.png" width="62%" alt="63-province map with two insets"></p>

Pick a ready-made area, or press the **zoom inset** button among the map controls (or **Draw an area on the map** in the panel) and select it like a screen snip: the map dims, you drag a rectangle with the mouse or two fingers (its size in km is shown). On release the frame stays in place, flush with the map; drag it aside and pull its **bottom-right corner** to enlarge it. The button then switches off and the map zooms normally again (Esc cancels). Drag the frame by an empty spot to move it; set its width and title in the list. Labels inside it drag like any other. By default the main-map labels inside the area are hidden and a line joins the area to its frame. Insets are kept in every export format and remembered between visits.

### 3. Export

![Export](docs/img/en-06-export.png)

**PNG/JPG** at 150–1200 DPI (1200 by default; lowered automatically, with a note, if the image would exceed what the browser can draw), with the DPI written into the file so Word inserts it at the right size; **PDF** and **SVG** as vectors with the Vietnamese font embedded. Set the width in cm (8 cm single column, 16 cm full page). The download keeps the background frame you see on screen (widen the window or close a panel for a wider frame); tick **Crop to content** to trim it to the map.

### Boundaries

34-province boundaries come from the Viet Nam Department of Surveying, Mapping and Geographic Information, via [OCHA/HDX](https://data.humdata.org/dataset/cod-ab-vnm) (CC BY-IGO), simplified to about 3% of their vertices. The default note under the map gives this attribution; please keep it. The Truong Sa polygon in the source holds 12 features in the northern cluster (about 9.7–11.1°N); the tool draws the source as is and adds nothing. The **63-province layer** is rebuilt from the same HDX 2025 commune layer (about 3,300 communes), each commune assigned to the old province covering most of its area, then dissolved. Its coastline, borders and archipelagos therefore match the 34-province map exactly, and each old province nests in the new one it was merged into. Communes that straddle two old provinces go wholly to one, so this is a map for presenting statistics, not a cadastral map. Reconstructed areas differ from official figures by a median 0.6% (Da Nang and Khanh Hoa are smaller because Hoang Sa and Truong Sa are drawn as their own units). See [`scripts/build-63.mjs`](scripts/build-63.mjs) and [rebuilding the layers](#tự-dựng-lại-các-lớp-ranh-giới).

### Run locally or embed

Download the ZIP and open `index.html`; it works offline. To embed:

```html
<iframe src="https://portfolio.kieunhungtruong.com/demos/vietnam-map/?lang=en" style="width:100%;height:1100px;border:0" loading="lazy"></iframe>
```

URL parameters: `lang=vi|en`, `level=34|63`, `demo=1`, `embed=1`.

### Licence

Code: MIT. Boundaries: CC BY-IGO. Font: SIL OFL 1.1. Bundled libraries: d3 and topojson-client (ISC), SheetJS CE (Apache 2.0), jsPDF and svg2pdf.js (MIT).
