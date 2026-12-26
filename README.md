# Vietnam Map Maker · Vẽ bản đồ Việt Nam theo tỉnh

**Dùng ngay, không cần cài đặt:** **[portfolio.kieunhungtruong.com/demos/vietnam-map](https://portfolio.kieunhungtruong.com/demos/vietnam-map/)**

Công cụ miễn phí để vẽ **bản đồ tô màu theo tỉnh** (choropleth) cho Việt Nam, xuất hình sắc nét để đưa thẳng vào bài báo, luận văn, báo cáo. Có bản đồ **34 tỉnh, thành phố** (từ 1/7/2025), luôn hiển thị **quần đảo Hoàng Sa và quần đảo Trường Sa**. Tất cả chạy trong trình duyệt: **dữ liệu của bạn không được gửi đi đâu**.

*[English below](#english)*

<p align="center"><img src="docs/img/sample-vi.png" width="46%" alt="Bản đồ mẫu, tiếng Việt, tô màu"> <img src="docs/img/sample-en.png" width="46%" alt="Sample map, English, black-and-white hatching"></p>
<p align="center"><sub>Hai hình trên được xuất từ công cụ với <b>dữ liệu minh hoạ ngẫu nhiên</b>, không phải số liệu thật.</sub></p>

---

## Cách dùng nhanh (3 bước)

![Giao diện](docs/img/vi-01-overview.png)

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
- **Dữ liệu 63 tỉnh cũ, vẽ bản đồ 34 tỉnh:** công cụ tự gộp theo bảng chuyển đổi [`data/crosswalk_63_34.csv`](data/crosswalk_63_34.csv). Bạn chọn gộp bằng *trung bình, tổng, lớn nhất* hoặc *nhỏ nhất*. Với tỷ lệ (%), trung bình đơn giản **không** có trọng số dân số. Nếu cần chính xác, hãy tự tính lại theo 34 tỉnh rồi tải lên.
- **Dữ liệu bảng (nhiều năm):** dùng **Lọc theo cột** để chọn một năm.

### Bước 2. Chỉnh màu, nhãn, chữ

![Màu và phân lớp](docs/img/vi-03-colors.png)

- **Bảng màu:** màu tuần tự (Blues, YlOrRd, Viridis…), màu phân kỳ (RdBu…) cho số có âm và dương, màu phân loại cho cột chữ. Có nút **Đảo màu**.
- **Kiểu tô:** *Màu*, *Thang xám*, hoặc **Gạch nét** khi tạp chí chỉ in đen trắng.
- **Chia lớp:** phân vị, khoảng đều, ngắt tự nhiên (Jenks), tự nhập ngưỡng, hoặc tô liên tục.
- **Ô không có dữ liệu:** màu xám, có thể thêm gạch chéo.
- **Đường viền:** màu và độ dày của viền tỉnh và viền ngoài.

![Nhãn](docs/img/vi-04-labels.png)

- **Ngôn ngữ trên bản đồ:** Tiếng Việt hoặc English (tên tỉnh, chú giải, "Không có dữ liệu"/"No data").
- **Hiện trên mỗi tỉnh:** tên, số liệu, hoặc cả hai. Có tuỳ chọn số chữ số thập phân và đơn vị (ví dụ `%`).
- **Kéo nhãn để không bị dính chữ.** Bấm vào một nhãn (hoặc tiêu đề, chú giải) để chọn, rồi chỉnh **Cỡ**, **Ẩn** hoặc **Đặt lại**. Phím mũi tên nhích từng chút (giữ Shift để nhích nhanh hơn). Khi kéo nhãn ra xa, công cụ tự vẽ đường dẫn về tỉnh.

![Kéo nhãn trên bản đồ](docs/img/vi-05-map-labels.png)

Mục **5. Tiêu đề, chú giải, ghi chú** dùng để thêm tiêu đề, phụ đề, tên chú giải và dòng ghi chú nguồn dưới bản đồ.

### Bước 3. Xuất hình

![Xuất hình](docs/img/vi-06-export.png)

| Định dạng | Khi nào dùng |
|---|---|
| **PNG** 300 hoặc 600 DPI | Word, PowerPoint, nộp tạp chí. Thông tin DPI được ghi vào file nên Word chèn đúng kích thước |
| **JPG** | Khi nơi nhận chỉ chấp nhận JPG |
| **PDF** (vector) | LaTeX/Overleaf, in ấn. Phóng to bao nhiêu cũng nét; font tiếng Việt được nhúng sẵn |
| **SVG** (vector) | Sửa tiếp trong Illustrator, Inkscape, Figma |

Nhập **chiều rộng theo cm** đúng cỡ hình trong bài (thường 8 cm cho một cột, 16 cm cho cả trang). Ô **Cắt sát nội dung** sẽ bỏ khoảng trắng thừa.

---

## Về ranh giới và Hoàng Sa, Trường Sa

- **34 tỉnh, thành phố:** ranh giới hành chính cấp tỉnh do **Cục Đo đạc, Bản đồ và Thông tin địa lý Việt Nam** cung cấp, phát hành qua [OCHA/HDX](https://data.humdata.org/dataset/cod-ab-vnm) theo giấy phép **CC BY-IGO**. Đường biên đã được làm gọn (khoảng 3% số điểm) cho nhẹ, đủ chi tiết cho hình cỡ trang A4.
- **Hoàng Sa và Trường Sa luôn được vẽ** và ghi tên ("Quần đảo Hoàng Sa (Đà Nẵng)", "Quần đảo Trường Sa (Khánh Hòa)"). Mặc định hai quần đảo được tô theo màu tỉnh quản lý; bỏ chọn ở mục 2 nếu muốn để trống. Tên quần đảo không thể ẩn.
  - Lưu ý về dữ liệu: polygon Trường Sa trong bộ dữ liệu gốc chỉ gồm 12 đảo, đá ở cụm phía bắc (khoảng 9,7–11,1° Bắc). Công cụ vẽ đúng như dữ liệu gốc và không tự thêm đảo.
- **63 tỉnh (trước 1/7/2025):** chưa có trong bản này, nên nút 63 tỉnh đang tắt. Xem phần [Thêm lớp 63 tỉnh](#thêm-lớp-63-tỉnh) để tự thêm.
- **Ghi nguồn:** dòng ghi chú mặc định dưới bản đồ đã ghi nguồn ranh giới theo yêu cầu của giấy phép CC BY-IGO. Bạn có thể sửa câu chữ nhưng nên giữ nguồn.

## Chạy trên máy của bạn

Không cần cài gì: tải repo về (**Code → Download ZIP**), giải nén, rồi **mở `index.html` bằng Chrome/Edge/Firefox**. Công cụ chạy được cả khi không có mạng.

## Gắn vào trang web khác

```html
<iframe src="https://portfolio.kieunhungtruong.com/demos/vietnam-map/?lang=vi" style="width:100%;height:1100px;border:0" loading="lazy"></iframe>
```

Các tham số URL: `lang=vi|en` (ngôn ngữ), `level=34|63` (bộ bản đồ), `demo=1` (nạp dữ liệu minh hoạ), `embed=1` (giao diện gọn).

## Thêm lớp 63 tỉnh

Lớp ranh giới được tạo bằng [`scripts/build-geo.mjs`](scripts/build-geo.mjs) từ một shapefile hoặc GeoJSON, cần Node.js 18 trở lên:

```bash
npm install
# 34 tỉnh: tải vnm_admin_boundaries.shp.zip từ HDX, giải nén vào raw/hdx/
npm run build:34
# 63 tỉnh: file của bạn, NAME là tên cột chứa tên tỉnh.
# Nếu file không có Hoàng Sa/Trường Sa thành vùng riêng, lấy hai quần đảo từ file HDX:
node scripts/build-geo.mjs --level 63 --input raw/old63/provinces.shp --name-field NAME \
     --islands-from raw/hdx/vnm_admin1.shp --islands-name-field adm1_name
```

Script ghép tên tỉnh với danh mục trong [`scripts/provinces.mjs`](scripts/provinces.mjs) và **dừng lại, không ghi file, nếu thiếu tỉnh nào hoặc thiếu một trong hai quần đảo**. Kết quả là `geo/vn63.js`; khi có file này, nút 63 tỉnh tự bật.

## Cấu trúc repo

```
index.html            giao diện
js/app.js             đọc dữ liệu, ghép tỉnh, phân lớp, vẽ, kéo nhãn, xuất hình
js/dta.js             đọc file Stata .dta (113–119) ngay trong trình duyệt
js/i18n.js            chữ giao diện tiếng Việt / tiếng Anh
geo/vn34.js           ranh giới 34 tỉnh (TopoJSON, sinh bởi scripts/build-geo.mjs)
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

A free, in-browser tool for **publication-quality choropleth maps of Vietnam's provinces**: the **34 provinces and cities in force since 1 July 2025**, always drawn with the **Hoang Sa and Truong Sa archipelagos**. Your data never leaves your browser.

![Interface](docs/img/en-01-overview.png)

### 1. Load your data

You need **one column with province names (or GSO codes)** and **one value column**. Click **Download template** for a ready-made list of provinces.

Pick a file type: **CSV/TXT**, **Excel**, **Stata .dta** (versions 8–18, value labels supported), **JSON**, or **Paste from Excel**. The tool finds the province and value columns, then reports how many provinces matched and which names it did not recognise.

![Data panel](docs/img/en-02-data.png)

- Names work with or without Vietnamese diacritics and prefixes (`Thừa Thiên Huế`, `thua thien hue`, `TP.HCM`, `Ho Chi Minh City`).
- GSO codes overlap between the old and new systems (15 is Yen Bai among the 63 but Lao Cai among the 34), so check **Data uses** if the guess is wrong.
- **Data for the old 63 provinces** is combined into the 34 new ones with [`data/crosswalk_63_34.csv`](data/crosswalk_63_34.csv), by mean, sum, max or min. A plain mean of rates is **not** population-weighted.
- **Panel data:** use **Filter by column** to pick one year.

### 2. Style it

![Colours](docs/img/en-03-colors.png) ![Labels](docs/img/en-04-labels.png)

- **Palettes:** sequential, diverging and categorical; reversible. **Fill style:** colour, greyscale, or **hatching** for black-and-white print.
- **Classes:** quantiles, equal intervals, Jenks natural breaks, custom breaks, or continuous.
- **Map language:** Vietnamese or English. **Labels:** name, value, or both, with decimals and a unit.
- **Drag any label, the title or the legend** so nothing overlaps. Click one to resize it, hide it or reset it; arrow keys nudge it. Leader lines are drawn automatically for moved labels.

![Dragging labels](docs/img/en-05-map-labels.png)

### 3. Export

![Export](docs/img/en-06-export.png)

**PNG/JPG** at 150–1200 DPI, with the DPI written into the file so Word inserts it at the right size; **PDF** and **SVG** as vectors with the Vietnamese font embedded. Set the width in cm (8 cm single column, 16 cm full page). **Crop to content** removes empty margins.

### Boundaries

34-province boundaries come from the Viet Nam Department of Surveying, Mapping and Geographic Information, via [OCHA/HDX](https://data.humdata.org/dataset/cod-ab-vnm) (CC BY-IGO), simplified to about 3% of their vertices. The default note under the map gives this attribution; please keep it. The Truong Sa polygon in the source holds 12 features in the northern cluster (about 9.7–11.1°N); the tool draws the source as is and adds nothing. A 63-province layer is not bundled yet; see [Add the 63-province layer](#thêm-lớp-63-tỉnh) for the build command.

### Run locally or embed

Download the ZIP and open `index.html`; it works offline. To embed:

```html
<iframe src="https://portfolio.kieunhungtruong.com/demos/vietnam-map/?lang=en" style="width:100%;height:1100px;border:0" loading="lazy"></iframe>
```

URL parameters: `lang=vi|en`, `level=34|63`, `demo=1`, `embed=1`.

### Licence

Code: MIT. Boundaries: CC BY-IGO. Font: SIL OFL 1.1. Bundled libraries: d3 and topojson-client (ISC), SheetJS CE (Apache 2.0), jsPDF and svg2pdf.js (MIT).
