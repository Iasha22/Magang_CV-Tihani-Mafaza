<?php

namespace App\Services;

use App\Enums\ProductCategory;
use App\Models\Customer;
use App\Models\ImportLog;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\PaymentDisbursement;
use App\Models\Product;
use App\Models\Transaction;
use Carbon\Carbon;
use Exception;
use Illuminate\Support\Facades\DB;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;

class SiplahParserService
{
    public function __construct(
        protected TaxCalculationService $taxService
    ) {}

    /**
     * Parse and preview file contents without committing to database
     */
    public function preview(string $filePath): array
    {
        $spreadsheet = IOFactory::load($filePath);
        $rows = $this->extractRowsFromSpreadsheet($spreadsheet);

        $previewData = [];
        $existingOrderIds = Order::pluck('siplah_order_id')->toArray();

        foreach ($rows as $index => $row) {
            $isDuplicate = in_array($row['siplah_order_id'], $existingOrderIds);
            $isValid = ! empty($row['school_name']) && $row['bruto'] > 0;

            $previewData[] = [
                'row_number' => $index + 1,
                'siplah_order_id' => $row['siplah_order_id'],
                'order_date' => $row['order_date'],
                'disbursement_date' => $row['disbursement_date'],
                'school_name' => $row['school_name'],
                'item_description' => $row['item_description'],
                'category' => $row['category'],
                'bruto' => $row['bruto'],
                'belanja_modal' => $row['belanja_modal'],
                'pph22' => $row['pph22'],
                'ppn' => $row['ppn'],
                'admin_fee' => $row['admin_fee'],
                'va_fee' => $row['va_fee'],
                'net_disbursement' => $row['net_disbursement'],
                'gross_profit' => $row['gross_profit'],
                'margin_percentage' => $row['margin_percentage'],
                'is_duplicate' => $isDuplicate,
                'is_valid' => $isValid,
                'validation_message' => $isDuplicate
                    ? 'Nomor pesanan sudah terdaftar di sistem (akan diperbarui)'
                    : (! $isValid ? 'Data tidak lengkap (Sekolah atau Nilai Bruto kosong)' : 'Siap diimpor'),
            ];
        }

        return [
            'total_rows' => count($previewData),
            'valid_count' => count(array_filter($previewData, fn ($r) => $r['is_valid'])),
            'duplicate_count' => count(array_filter($previewData, fn ($r) => $r['is_duplicate'])),
            'total_bruto' => array_sum(array_column($previewData, 'bruto')),
            'total_belanja_modal' => array_sum(array_column($previewData, 'belanja_modal')),
            'rows' => $previewData,
        ];
    }

    /**
     * Commit parsed rows to database
     */
    public function import(string $filePath, ?int $userId = null): array
    {
        $spreadsheet = IOFactory::load($filePath);
        $rows = $this->extractRowsFromSpreadsheet($spreadsheet);

        $successCount = 0;
        $errorCount = 0;
        $totalBruto = 0;
        $errors = [];

        DB::beginTransaction();
        try {
            foreach ($rows as $index => $data) {
                try {
                    if (empty($data['school_name']) || $data['bruto'] <= 0) {
                        $errorCount++;
                        $errors[] = 'Baris '.($index + 1).': Nama sekolah atau bruto tidak valid.';

                        continue;
                    }

                    // 1. Find or create Customer (Sekolah)
                    $customer = Customer::firstOrCreate(
                        ['name' => trim($data['school_name'])],
                        [
                            'address' => ! empty($data['city']) ? trim($data['city']) : 'Bandung, Jawa Barat',
                            'contact_person' => 'Bendahara BOS',
                        ]
                    );

                    // 2. Find or create Product
                    $category = $this->normalizeCategory($data['category']);
                    $product = Product::firstOrCreate(
                        ['name' => trim($data['item_description'])],
                        [
                            'category' => $category,
                            'unit' => 'paket',
                            'reference_price' => $data['bruto'],
                            'reference_cost' => $data['belanja_modal'],
                        ]
                    );

                    // 3. Create or update Order
                    $isCompleted = ! empty($data['disbursement_date']) ||
                        in_array(strtolower($data['status'] ?? ''), ['selesai', 'pembayaran diteruskan']);

                    $order = Order::updateOrCreate(
                        ['siplah_order_id' => $data['siplah_order_id']],
                        [
                            'order_date' => $data['order_date'],
                            'customer_id' => $customer->id,
                            'status' => $isCompleted ? 'selesai' : 'menunggu_pencairan',
                            'total_bruto' => $data['bruto'],
                            'total_cost' => $data['belanja_modal'],
                            'gross_profit' => $data['gross_profit'],
                            'margin_percentage' => $data['margin_percentage'],
                            'disbursement_date' => $data['disbursement_date'],
                            'notes' => 'Diimpor dari file SIPLah / Rekap CV Tihani',
                        ]
                    );

                    // 4. Order Item
                    OrderItem::updateOrCreate(
                        [
                            'order_id' => $order->id,
                            'product_name' => $data['item_description'],
                        ],
                        [
                            'product_id' => $product->id,
                            'category' => $category,
                            'qty' => 1,
                            'unit_price' => $data['bruto'],
                            'cost_price' => $data['belanja_modal'],
                            'subtotal_bruto' => $data['bruto'],
                            'subtotal_cost' => $data['belanja_modal'],
                            'gross_profit' => $data['gross_profit'],
                        ]
                    );

                    // 5. Transaction
                    Transaction::updateOrCreate(
                        ['order_id' => $order->id],
                        [
                            'transaction_date' => $data['order_date'],
                            'invoice_number' => ! empty($data['invoice_number']) ? $data['invoice_number'] : ('INV-'.$order->siplah_order_id),
                            'bruto' => $data['bruto'],
                            'tax_pph22' => $data['pph22'],
                            'tax_ppn' => $data['ppn'],
                            'admin_fee' => $data['admin_fee'],
                            'va_fee' => $data['va_fee'],
                            'net_disbursement' => $data['net_disbursement'],
                            'notes' => 'Pencatatan transaksi SIPLah',
                        ]
                    );

                    // 6. Payment Disbursement
                    if (! empty($data['disbursement_date']) || $isCompleted) {
                        PaymentDisbursement::updateOrCreate(
                            ['order_id' => $order->id],
                            [
                                'disbursement_date' => $data['disbursement_date'] ?? $data['order_date'],
                                'amount' => $data['net_disbursement'],
                                'bank_name' => 'BJB (Rekening CV Tihani Mafaza)',
                                'reference_number' => ! empty($data['invoice_number']) ? $data['invoice_number'] : ('CAIR-'.$order->siplah_order_id),
                                'status' => 'cair',
                                'notes' => 'Pencairan dana BOS via SIPLah',
                            ]
                        );
                    }

                    $totalBruto += $data['bruto'];
                    $successCount++;
                } catch (Exception $e) {
                    $errorCount++;
                    $errors[] = 'Baris '.($index + 1).': '.$e->getMessage();
                }
            }

            // Record in ImportLog
            ImportLog::create([
                'user_id' => $userId,
                'filename' => basename($filePath),
                'file_type' => pathinfo($filePath, PATHINFO_EXTENSION),
                'total_rows' => count($rows),
                'success_count' => $successCount,
                'error_count' => $errorCount,
                'total_bruto' => $totalBruto,
                'notes' => $errorCount > 0 ? implode('; ', array_slice($errors, 0, 3)) : 'Semua data berhasil diimpor',
            ]);

            DB::commit();

            return [
                'success' => true,
                'total_rows' => count($rows),
                'success_count' => $successCount,
                'error_count' => $errorCount,
                'total_bruto' => $totalBruto,
                'errors' => $errors,
            ];
        } catch (Exception $e) {
            DB::rollBack();

            return [
                'success' => false,
                'message' => 'Gagal mengimpor file: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Extract uniform rows from various spreadsheet formats
     */
    protected function extractRowsFromSpreadsheet(Spreadsheet $spreadsheet): array
    {
        $sheetNames = $spreadsheet->getSheetNames();

        // Check if there is a 'Belanja Modal' or 'Data Transaksi' sheet
        $targetSheet = null;
        if (in_array('Belanja Modal', $sheetNames)) {
            $targetSheet = $spreadsheet->getSheetByName('Belanja Modal');
        } elseif (in_array('Data Transaksi', $sheetNames)) {
            $targetSheet = $spreadsheet->getSheetByName('Data Transaksi');
        } else {
            $targetSheet = $spreadsheet->getActiveSheet();
        }

        $rawRows = $targetSheet->toArray();
        if (empty($rawRows)) {
            return [];
        }

        // Find header row (usually row 0 or 1)
        $headerIndex = 0;
        $headerMap = [];

        foreach ($rawRows as $idx => $row) {
            $rowString = strtolower(implode(' ', array_filter($row, 'is_string')));
            if (
                str_contains($rowString, 'sekolah') ||
                str_contains($rowString, 'uraian') ||
                str_contains($rowString, 'bruto') ||
                str_contains($rowString, 'pesanan')
            ) {
                $headerIndex = $idx;
                foreach ($row as $colIdx => $colName) {
                    if ($colName !== null) {
                        $headerMap[strtolower(trim((string) $colName))] = $colIdx;
                    }
                }
                break;
            }
        }

        $parsedRows = [];
        $dataRows = array_slice($rawRows, $headerIndex + 1);
        $currentSchool = null;

        foreach ($dataRows as $i => $row) {
            // Check if row has data
            if (empty(array_filter($row))) {
                continue;
            }

            $rowText = strtolower(implode(' ', array_filter(array_map('strval', $row))));
            // Skip subtotal or grand total rows
            if (str_contains($rowText, 'grand total') || str_starts_with(trim($rowText), 'total ') || str_contains($rowText, 'total ')) {
                continue;
            }

            $orderDateVal = $this->getColumnValue($row, $headerMap, ['tgl pesanan', 'tgl pesan', 'tanggal pesanan', 'tanggal', 'order date']);
            $disbursementDateVal = $this->getColumnValue($row, $headerMap, ['tanggal penerusan dana', 'tgl penerusan dana', 'penerusan dana', 'tgl pencairan', 'tanggal pencairan', 'tgl cair', 'disbursement date']);
            $description = $this->getColumnValue($row, $headerMap, ['uraian', 'uraian barang', 'nama barang', 'deskripsi', 'item', 'produk', 'uraian transaksi']);
            $school = $this->getColumnValue($row, $headerMap, ['nama sekolah', 'sekolah', 'customer', 'instansi']);
            $city = $this->getColumnValue($row, $headerMap, ['kota tujuan', 'kota', 'kabupaten', 'alamat']);
            $category = $this->getColumnValue($row, $headerMap, ['kategori', 'category', 'keterangan']);
            $siplahId = $this->getColumnValue($row, $headerMap, ['nomor pesanan', 'no pesanan', 'id pesanan', 'order id', 'no']);
            $statusVal = $this->getColumnValue($row, $headerMap, ['status', 'status pesanan']);
            $invoiceVal = $this->getColumnValue($row, $headerMap, ['nomor invoice', 'no invoice', 'invoice']);

            $bruto = $this->parseNumeric($this->getColumnValue($row, $headerMap, ['nilai pesanan', 'bruto', 'harga jual', 'total', 'jumlah dibayarkan']));

            // Detect School Header row in grouped Rekap format (where school name is in description/school column, and bruto is 0)
            if ($bruto <= 0) {
                $candidateSchool = trim((string) ($school ?: $description));
                if (! empty($candidateSchool) && ! is_numeric($candidateSchool) && strlen($candidateSchool) > 3) {
                    $currentSchool = $candidateSchool;
                }

                continue;
            }

            if (empty($school) && ! empty($currentSchool)) {
                $school = $currentSchool;
            } elseif (! empty($school)) {
                $currentSchool = $school;
            }

            if (! empty($description)) {
                // Strip leading index number if formatted like "1 SPJ SIPLah ..."
                $description = preg_replace('/^\d+\s+/', '', trim((string) $description));
            }
            $belanjaModal = $this->parseNumeric($this->getColumnValue($row, $headerMap, ['belanja modal', 'modal', 'hpp', 'biaya modal', 'harga modal']));

            $hasPpnCol = $this->hasColumn($headerMap, ['ppn']);
            $ppn = $hasPpnCol
                ? $this->parseNumeric($this->getColumnValue($row, $headerMap, ['ppn']))
                : ($bruto > 0 ? $this->taxService->calculatePPN($bruto) : 0.0);

            $hasPphCol = $this->hasColumn($headerMap, ['pph 22', 'pph22', 'pph', 'pph final', 'pph pasal 22']);
            $pph22 = $hasPphCol
                ? $this->parseNumeric($this->getColumnValue($row, $headerMap, ['pph 22', 'pph22', 'pph', 'pph final', 'pph pasal 22']))
                : ($bruto > 0 ? $this->taxService->calculatePPh22($bruto, true, false, $ppn) : 0.0);

            $admin = $this->parseNumeric($this->getColumnValue($row, $headerMap, ['biaya admin', 'admin', 'fee admin']));
            $va = $this->parseNumeric($this->getColumnValue($row, $headerMap, ['biaya va', 'va', 'fee va']));
            $netFromSheet = $this->parseNumeric($this->getColumnValue($row, $headerMap, ['uang yang diterima penyedia', 'uang diterima', 'net pencairan', 'jumlah pencairan', 'net']));

            // Auto calculations if values were zero or missing in raw file
            if ($belanjaModal <= 0 && $bruto > 0) {
                // If Belanja Modal not provided, estimate default 80% of Bruto
                $belanjaModal = round($bruto * 0.80, 2);
            }

            $grossProfit = $this->taxService->calculateGrossProfit($bruto, $belanjaModal);
            $marginPct = $this->taxService->calculateMarginPercentage($grossProfit, $bruto);
            $netDisbursement = $netFromSheet > 0 ? $netFromSheet : $this->taxService->calculateNetDisbursement($bruto, $pph22, $ppn, $admin, $va);

            $orderDate = $this->parseDate($orderDateVal);
            $disbursementDate = $this->parseDate($disbursementDateVal);

            // Clean or generate Order ID
            $cleanOrderId = ! empty($siplahId) && strlen(trim($siplahId)) > 2 && ! is_numeric($siplahId)
                ? trim($siplahId)
                : 'SIP-'.($orderDate ? date('Ym', strtotime($orderDate)) : '202609').'-'.str_pad((string) ($i + 1), 4, '0', STR_PAD_LEFT);

            $parsedRows[] = [
                'siplah_order_id' => $cleanOrderId,
                'order_date' => $orderDate ?? Carbon::now()->toDateString(),
                'disbursement_date' => $disbursementDate,
                'school_name' => ! empty($school) ? trim($school) : 'SD/SMP Mitra Bandung',
                'item_description' => ! empty($description) ? trim($description) : 'Pengadaan Barang SIPLah',
                'category' => ! empty($category) ? trim($category) : $this->detectCategory($description),
                'city' => $city,
                'status' => $statusVal,
                'invoice_number' => $invoiceVal,
                'bruto' => $bruto,
                'belanja_modal' => $belanjaModal,
                'pph22' => $pph22,
                'ppn' => $ppn,
                'admin_fee' => $admin,
                'va_fee' => $va,
                'gross_profit' => $grossProfit,
                'margin_percentage' => $marginPct,
                'net_disbursement' => $netDisbursement,
            ];
        }

        return $parsedRows;
    }

    protected function hasColumn(array $headerMap, array $possibleNames): bool
    {
        foreach ($possibleNames as $name) {
            if (isset($headerMap[$name])) {
                return true;
            }
        }

        return false;
    }

    protected function getColumnValue(array $row, array $headerMap, array $possibleNames): ?string
    {
        foreach ($possibleNames as $name) {
            if (isset($headerMap[$name]) && isset($row[$headerMap[$name]])) {
                return (string) $row[$headerMap[$name]];
            }
        }

        return null;
    }

    protected function parseNumeric(mixed $val): float
    {
        if ($val === null || $val === '') {
            return 0.0;
        }

        if (is_numeric($val)) {
            return (float) $val;
        }

        // Remove Rp, spaces, and commas/dots
        $cleaned = trim(str_replace(['Rp', 'rp', 'RP', ' '], '', (string) $val));

        // Format: 1.000.000,00 -> 1000000.00
        if (preg_match('/\.\d{3}/', $cleaned) && str_contains($cleaned, ',')) {
            $cleaned = str_replace('.', '', $cleaned);
            $cleaned = str_replace(',', '.', $cleaned);
        } elseif (preg_match('/\.\d{3}/', $cleaned) && ! str_contains($cleaned, ',')) {
            $cleaned = str_replace('.', '', $cleaned);
        } elseif (str_contains($cleaned, ',')) {
            $cleaned = str_replace(',', '', $cleaned);
        }

        return (float) filter_var($cleaned, FILTER_SANITIZE_NUMBER_FLOAT, FILTER_FLAG_ALLOW_FRACTION) ?: 0.0;
    }

    protected function parseDate(mixed $val): ?string
    {
        if ($val === null || trim((string) $val) === '') {
            return null;
        }

        $str = trim((string) $val);

        // Check Excel serial number
        if (is_numeric($str) && (float) $str > 30000) {
            try {
                return Carbon::createFromTimestamp(((float) $str - 25569) * 86400)->toDateString();
            } catch (Exception) {
                // fallback
            }
        }

        $cleanDate = preg_replace('/[, ].*$/', '', $str);

        // Format d/m/Y or d-m-Y
        if (preg_match('/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/', $cleanDate, $m)) {
            try {
                return Carbon::createFromDate((int) $m[3], (int) $m[2], (int) $m[1])->toDateString();
            } catch (Exception) {
                // fallback
            }
        }

        // Format Y-m-d
        if (preg_match('/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/', $cleanDate, $m)) {
            try {
                return Carbon::createFromDate((int) $m[1], (int) $m[2], (int) $m[3])->toDateString();
            } catch (Exception) {
                // fallback
            }
        }

        try {
            return Carbon::parse($str)->toDateString();
        } catch (Exception) {
            return null;
        }
    }

    protected function detectCategory(?string $description): string
    {
        return ProductCategory::normalize($description);
    }

    protected function normalizeCategory(?string $category): string
    {
        return ProductCategory::normalize($category);
    }
}
