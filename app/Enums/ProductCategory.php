<?php

namespace App\Enums;

enum ProductCategory: string
{
    case AlatPeragaSekolah = 'Alat Peraga Sekolah';
    case AlatTulisKantor = 'Alat Tulis Kantor';
    case AplikasiPembelajaranDigital = 'Aplikasi Pembelajaran Digital';
    case Dapur = 'Dapur';
    case Elektronik = 'Elektronik';
    case FilmDanMusik = 'Film & Musik';
    case HandphoneDanTablet = 'Handphone & Tablet';
    case Kamera = 'Kamera';
    case Kesehatan = 'Kesehatan';
    case KomputerDanLaptop = 'Komputer & Laptop';
    case MakananDanMinuman = 'Makanan & Minuman';
    case Olahraga = 'Olahraga';
    case Pertukangan = 'Pertukangan';
    case RumahTangga = 'Rumah Tangga';
    case BanpemSaranaKeterampilanMenulis = 'Banpem Sarana Keterampilan Menulis';

    /**
     * Get all category string values
     *
     * @return array<int, string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /**
     * Get SKU prefix for each category
     */
    public function skuPrefix(): string
    {
        return match ($this) {
            self::AlatPeragaSekolah => 'APS',
            self::AlatTulisKantor => 'ATK',
            self::AplikasiPembelajaranDigital => 'APD',
            self::Dapur => 'DPR',
            self::Elektronik => 'ELK',
            self::FilmDanMusik => 'FLM',
            self::HandphoneDanTablet => 'HPT',
            self::Kamera => 'KMR',
            self::Kesehatan => 'KSH',
            self::KomputerDanLaptop => 'KMP',
            self::MakananDanMinuman => 'MKN',
            self::Olahraga => 'OLR',
            self::Pertukangan => 'PTK',
            self::RumahTangga => 'RMT',
            self::BanpemSaranaKeterampilanMenulis => 'BPM',
        };
    }

    /**
     * Try to match a string to an enum value or return normalized name
     */
    public static function normalize(?string $name): string
    {
        if (empty($name)) {
            return self::AlatTulisKantor->value;
        }

        foreach (self::cases() as $case) {
            if (strcasecmp($case->value, trim($name)) === 0) {
                return $case->value;
            }
        }

        $lower = strtolower(trim($name));
        if ($lower === 'atk') {
            return self::AlatTulisKantor->value;
        }
        if (str_contains($lower, 'peraga')) {
            return self::AlatPeragaSekolah->value;
        }
        if (str_contains($lower, 'aplikasi') || str_contains($lower, 'digital')) {
            return self::AplikasiPembelajaranDigital->value;
        }
        if (str_contains($lower, 'dapur')) {
            return self::Dapur->value;
        }
        if (str_contains($lower, 'film') || str_contains($lower, 'musik')) {
            return self::FilmDanMusik->value;
        }
        if (str_contains($lower, 'hp') || str_contains($lower, 'handphone') || str_contains($lower, 'tablet')) {
            return self::HandphoneDanTablet->value;
        }
        if (str_contains($lower, 'kamera')) {
            return self::Kamera->value;
        }
        if (str_contains($lower, 'sehat') || str_contains($lower, 'medis') || str_contains($lower, 'p3k')) {
            return self::Kesehatan->value;
        }
        if (str_contains($lower, 'komputer') || str_contains($lower, 'laptop') || str_contains($lower, 'pc')) {
            return self::KomputerDanLaptop->value;
        }
        if (str_contains($lower, 'makan') || str_contains($lower, 'minum') || str_contains($lower, 'snack')) {
            return self::MakananDanMinuman->value;
        }
        if (str_contains($lower, 'olahraga') || str_contains($lower, 'bola') || str_contains($lower, 'senam')) {
            return self::Olahraga->value;
        }
        if (str_contains($lower, 'tukang') || str_contains($lower, 'bor') || str_contains($lower, 'palu')) {
            return self::Pertukangan->value;
        }
        if (str_contains($lower, 'rumah') || str_contains($lower, 'tangga') || str_contains($lower, 'mebel') || str_contains($lower, 'furniture') || str_contains($lower, 'meja') || str_contains($lower, 'kursi')) {
            return self::RumahTangga->value;
        }
        if (str_contains($lower, 'banpem') || str_contains($lower, 'tulis') || str_contains($lower, 'menulis') || str_contains($lower, 'buku')) {
            return self::BanpemSaranaKeterampilanMenulis->value;
        }
        if (str_contains($lower, 'elektronik')) {
            return self::Elektronik->value;
        }

        return self::AlatTulisKantor->value;
    }
}
