<?php

namespace App\Services;

class TaxCalculationService
{
    /**
     * Threshold nilai pengadaan belanja BOS untuk pemotongan PPh 22 umum (Rp 2.000.000)
     */
    public const PPH22_THRESHOLD = 2000000;

    /**
     * Tarif PPh rekanan UMKM / SIPLah ber-NPWP (0.5%)
     */
    public const PPH22_RATE_WITH_NPWP = 0.005;

    /**
     * Tarif PPh rekanan tanpa NPWP (1.0%)
     */
    public const PPH22_RATE_WITHOUT_NPWP = 0.01;

    /**
     * Tarif PPN standar (11%)
     */
    public const PPN_RATE = 0.11;

    /**
     * Hitung PPh (Tarif 0.5% untuk rekanan UMKM CV Tihani Mafaza)
     *
     * @param  float  $bruto  Nilai transaksi bruto
     * @param  bool  $hasNpwp  Apakah rekanan memiliki NPWP
     * @param  bool  $forceThreshold  Apakah memeriksa batas threshold Rp 2.000.000 (default false untuk PPh UMKM)
     * @param  float|null  $ppn  Nilai PPN jika diketahui (DPP = Bruto - PPN)
     */
    public function calculatePPh22(float $bruto, bool $hasNpwp = true, bool $forceThreshold = false, ?float $ppn = null): float
    {
        if ($forceThreshold && $bruto < self::PPH22_THRESHOLD) {
            return 0.0;
        }

        $rate = $hasNpwp ? self::PPH22_RATE_WITH_NPWP : self::PPH22_RATE_WITHOUT_NPWP;
        $dpp = $ppn !== null && $ppn > 0 ? max(0, $bruto - $ppn) : $bruto;

        return round($dpp * $rate, 2);
    }

    /**
     * Hitung PPN
     *
     * @param  float  $bruto  Nilai transaksi bruto
     * @param  float  $rate  Tarif PPN (default 11%)
     */
    public function calculatePPN(float $bruto, float $rate = self::PPN_RATE): float
    {
        return round($bruto * $rate, 2);
    }

    /**
     * Hitung Nilai Bersih Pencairan Dana ke Rekening CV (Net Disbursement)
     * Net = Bruto - (PPh 22 + PPN + Biaya Admin + Biaya VA)
     */
    public function calculateNetDisbursement(
        float $bruto,
        float $pph22,
        float $ppn,
        float $adminFee = 0.0,
        float $vaFee = 0.0
    ): float {
        $net = $bruto - ($pph22 + $ppn + $adminFee + $vaFee);

        return round(max(0, $net), 2);
    }

    /**
     * Hitung Laba Kotor (Gross Profit)
     * Laba Kotor = Nilai Bruto - Belanja Modal (HPP)
     */
    public function calculateGrossProfit(float $bruto, float $belanjaModal): float
    {
        return round($bruto - $belanjaModal, 2);
    }

    /**
     * Hitung Persentase Margin Laba Kotor (%)
     * Margin % = (Laba Kotor / Bruto) * 100
     */
    public function calculateMarginPercentage(float $grossProfit, float $bruto): float
    {
        if ($bruto <= 0) {
            return 0.0;
        }

        return round(($grossProfit / $bruto) * 100, 2);
    }

    /**
     * Kalkulasi komprehensif untuk satu transaksi pesanan
     */
    public function calculateAll(float $bruto, float $belanjaModal, bool $hasNpwp = true, float $adminFee = 0.0, float $vaFee = 0.0): array
    {
        $ppn = $this->calculatePPN($bruto);
        $pph22 = $this->calculatePPh22($bruto, $hasNpwp, false, $ppn);
        $netDisbursement = $this->calculateNetDisbursement($bruto, $pph22, $ppn, $adminFee, $vaFee);
        $grossProfit = $this->calculateGrossProfit($bruto, $belanjaModal);
        $marginPercentage = $this->calculateMarginPercentage($grossProfit, $bruto);

        return [
            'bruto' => $bruto,
            'belanja_modal' => $belanjaModal,
            'pph22' => $pph22,
            'ppn' => $ppn,
            'admin_fee' => $adminFee,
            'va_fee' => $vaFee,
            'total_deductions' => round($pph22 + $ppn + $adminFee + $vaFee, 2),
            'net_disbursement' => $netDisbursement,
            'gross_profit' => $grossProfit,
            'margin_percentage' => $marginPercentage,
        ];
    }
}
