// Province reference tables shared by the build script and the app.
// GSO (General Statistics Office) 2-digit province codes.

// 34 provinces/cities in force since 1 July 2025 (Resolution 202/2025/QH15).
// Each new unit keeps the GSO code of the province that hosts its capital.
export const P34 = [
  ["01", "Hà Nội", "Ha Noi", "city"],
  ["04", "Cao Bằng", "Cao Bang", "province"],
  ["08", "Tuyên Quang", "Tuyen Quang", "province"],
  ["11", "Điện Biên", "Dien Bien", "province"],
  ["12", "Lai Châu", "Lai Chau", "province"],
  ["14", "Sơn La", "Son La", "province"],
  ["15", "Lào Cai", "Lao Cai", "province"],
  ["19", "Thái Nguyên", "Thai Nguyen", "province"],
  ["20", "Lạng Sơn", "Lang Son", "province"],
  ["22", "Quảng Ninh", "Quang Ninh", "province"],
  ["24", "Bắc Ninh", "Bac Ninh", "province"],
  ["25", "Phú Thọ", "Phu Tho", "province"],
  ["31", "Hải Phòng", "Hai Phong", "city"],
  ["33", "Hưng Yên", "Hung Yen", "province"],
  ["37", "Ninh Bình", "Ninh Binh", "province"],
  ["38", "Thanh Hóa", "Thanh Hoa", "province"],
  ["40", "Nghệ An", "Nghe An", "province"],
  ["42", "Hà Tĩnh", "Ha Tinh", "province"],
  ["44", "Quảng Trị", "Quang Tri", "province"],
  ["46", "Huế", "Hue", "city"],
  ["48", "Đà Nẵng", "Da Nang", "city"],
  ["51", "Quảng Ngãi", "Quang Ngai", "province"],
  ["52", "Gia Lai", "Gia Lai", "province"],
  ["56", "Khánh Hòa", "Khanh Hoa", "province"],
  ["66", "Đắk Lắk", "Dak Lak", "province"],
  ["68", "Lâm Đồng", "Lam Dong", "province"],
  ["75", "Đồng Nai", "Dong Nai", "province"],
  ["79", "TP. Hồ Chí Minh", "Ho Chi Minh City", "city"],
  ["80", "Tây Ninh", "Tay Ninh", "province"],
  ["82", "Đồng Tháp", "Dong Thap", "province"],
  ["86", "Vĩnh Long", "Vinh Long", "province"],
  ["91", "An Giang", "An Giang", "province"],
  ["92", "Cần Thơ", "Can Tho", "city"],
  ["96", "Cà Mau", "Ca Mau", "province"],
];

// 63 provinces/cities in force until 30 June 2025, with the 34-unit code each merged into.
export const P63 = [
  ["01", "Hà Nội", "Ha Noi", "city", "01"],
  ["02", "Hà Giang", "Ha Giang", "province", "08"],
  ["04", "Cao Bằng", "Cao Bang", "province", "04"],
  ["06", "Bắc Kạn", "Bac Kan", "province", "19"],
  ["08", "Tuyên Quang", "Tuyen Quang", "province", "08"],
  ["10", "Lào Cai", "Lao Cai", "province", "15"],
  ["11", "Điện Biên", "Dien Bien", "province", "11"],
  ["12", "Lai Châu", "Lai Chau", "province", "12"],
  ["14", "Sơn La", "Son La", "province", "14"],
  ["15", "Yên Bái", "Yen Bai", "province", "15"],
  ["17", "Hòa Bình", "Hoa Binh", "province", "25"],
  ["19", "Thái Nguyên", "Thai Nguyen", "province", "19"],
  ["20", "Lạng Sơn", "Lang Son", "province", "20"],
  ["22", "Quảng Ninh", "Quang Ninh", "province", "22"],
  ["24", "Bắc Giang", "Bac Giang", "province", "24"],
  ["25", "Phú Thọ", "Phu Tho", "province", "25"],
  ["26", "Vĩnh Phúc", "Vinh Phuc", "province", "25"],
  ["27", "Bắc Ninh", "Bac Ninh", "province", "24"],
  ["30", "Hải Dương", "Hai Duong", "province", "31"],
  ["31", "Hải Phòng", "Hai Phong", "city", "31"],
  ["33", "Hưng Yên", "Hung Yen", "province", "33"],
  ["34", "Thái Bình", "Thai Binh", "province", "33"],
  ["35", "Hà Nam", "Ha Nam", "province", "37"],
  ["36", "Nam Định", "Nam Dinh", "province", "37"],
  ["37", "Ninh Bình", "Ninh Binh", "province", "37"],
  ["38", "Thanh Hóa", "Thanh Hoa", "province", "38"],
  ["40", "Nghệ An", "Nghe An", "province", "40"],
  ["42", "Hà Tĩnh", "Ha Tinh", "province", "42"],
  ["44", "Quảng Bình", "Quang Binh", "province", "44"],
  ["45", "Quảng Trị", "Quang Tri", "province", "44"],
  ["46", "Thừa Thiên Huế", "Thua Thien Hue", "province", "46"],
  ["48", "Đà Nẵng", "Da Nang", "city", "48"],
  ["49", "Quảng Nam", "Quang Nam", "province", "48"],
  ["51", "Quảng Ngãi", "Quang Ngai", "province", "51"],
  ["52", "Bình Định", "Binh Dinh", "province", "52"],
  ["54", "Phú Yên", "Phu Yen", "province", "66"],
  ["56", "Khánh Hòa", "Khanh Hoa", "province", "56"],
  ["58", "Ninh Thuận", "Ninh Thuan", "province", "56"],
  ["60", "Bình Thuận", "Binh Thuan", "province", "68"],
  ["62", "Kon Tum", "Kon Tum", "province", "51"],
  ["64", "Gia Lai", "Gia Lai", "province", "52"],
  ["66", "Đắk Lắk", "Dak Lak", "province", "66"],
  ["67", "Đắk Nông", "Dak Nong", "province", "68"],
  ["68", "Lâm Đồng", "Lam Dong", "province", "68"],
  ["70", "Bình Phước", "Binh Phuoc", "province", "75"],
  ["72", "Tây Ninh", "Tay Ninh", "province", "80"],
  ["74", "Bình Dương", "Binh Duong", "province", "79"],
  ["75", "Đồng Nai", "Dong Nai", "province", "75"],
  ["77", "Bà Rịa - Vũng Tàu", "Ba Ria - Vung Tau", "province", "79"],
  ["79", "TP. Hồ Chí Minh", "Ho Chi Minh City", "city", "79"],
  ["80", "Long An", "Long An", "province", "80"],
  ["82", "Tiền Giang", "Tien Giang", "province", "82"],
  ["83", "Bến Tre", "Ben Tre", "province", "86"],
  ["84", "Trà Vinh", "Tra Vinh", "province", "86"],
  ["86", "Vĩnh Long", "Vinh Long", "province", "86"],
  ["87", "Đồng Tháp", "Dong Thap", "province", "82"],
  ["89", "An Giang", "An Giang", "province", "91"],
  ["91", "Kiên Giang", "Kien Giang", "province", "91"],
  ["92", "Cần Thơ", "Can Tho", "city", "92"],
  ["93", "Hậu Giang", "Hau Giang", "province", "92"],
  ["94", "Sóc Trăng", "Soc Trang", "province", "92"],
  ["95", "Bạc Liêu", "Bac Lieu", "province", "96"],
  ["96", "Cà Mau", "Ca Mau", "province", "96"],
];

// The two archipelagos. They are always drawn; by default each takes the colour
// of the province that administers it.
export const ISLANDS = [
  { id: "HS", vi: "Quần đảo Hoàng Sa", en: "Hoang Sa Archipelago", parent34: "48", parent63: "48" },
  { id: "TS", vi: "Quần đảo Trường Sa", en: "Truong Sa Archipelago", parent34: "56", parent63: "56" },
];

// Lower-case, strip diacritics and administrative prefixes, for name matching.
export function normName(s) {
  return String(s ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[\t._,'’()\-–]/g, " ")
    .replace(/\b(thanh pho|tp|tinh|province|city|municipality)\b/g, " ")
    .replace(/\s+/g, "")
    .trim();
}
