export const PRODUCT_CATEGORIES = [
    'Alat Peraga Sekolah',
    'Alat Tulis Kantor',
    'Aplikasi Pembelajaran Digital',
    'Dapur',
    'Elektronik',
    'Film & Musik',
    'Handphone & Tablet',
    'Kamera',
    'Kesehatan',
    'Komputer & Laptop',
    'Makanan & Minuman',
    'Olahraga',
    'Pertukangan',
    'Rumah Tangga',
    'Banpem Sarana Keterampilan Menulis',
] as const;

export type ProductCategoryType = (typeof PRODUCT_CATEGORIES)[number] | string;
