<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class AccountingReportService
{
    /**
     * 1. Laporan Penjualan (Sales Report)
     */
    public function getSalesReport(array $filters = []): array
    {
        $query = Order::with(['customer', 'items', 'transaction']);

        if (! empty($filters['start_date'])) {
            $query->whereDate('order_date', '>=', $filters['start_date']);
        }
        if (! empty($filters['end_date'])) {
            $query->whereDate('order_date', '<=', $filters['end_date']);
        }
        if (! empty($filters['customer_id'])) {
            $query->where('customer_id', $filters['customer_id']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['category'])) {
            $query->whereHas('items', function (Builder $q) use ($filters) {
                $q->where('category', $filters['category']);
            });
        }
        if (! empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('siplah_order_id', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('items', fn ($it) => $it->where('product_name', 'like', "%{$search}%"));
            });
        }

        $orders = $query->orderBy('order_date', 'desc')->get();

        $totalRevenue = (float) $orders->sum('total_bruto');
        $totalCost = (float) $orders->sum('total_cost');
        $totalOrders = $orders->count();
        $avgOrderValue = $totalOrders > 0 ? round($totalRevenue / $totalOrders, 2) : 0;

        return [
            'filters' => $filters,
            'summary' => [
                'total_orders' => $totalOrders,
                'total_revenue' => $totalRevenue,
                'total_cost' => $totalCost,
                'avg_order_value' => $avgOrderValue,
            ],
            'orders' => $orders,
        ];
    }

    /**
     * 2. Laporan Margin & Profitabilitas (Margin Report)
     */
    public function getMarginReport(array $filters = []): array
    {
        $salesData = $this->getSalesReport($filters);
        $orders = $salesData['orders'];

        $totalBruto = (float) $orders->sum('total_bruto');
        $totalCost = (float) $orders->sum('total_cost');
        $totalGrossProfit = (float) $orders->sum('gross_profit');
        $avgMarginPct = $totalBruto > 0 ? round(($totalGrossProfit / $totalBruto) * 100, 2) : 0;

        // Group by product category
        $categoryBreakdown = [];
        $itemsQuery = OrderItem::with('order');
        if (! empty($filters['start_date']) || ! empty($filters['end_date']) || ! empty($filters['search'])) {
            $itemsQuery->whereHas('order', function ($q) use ($filters) {
                if (! empty($filters['start_date'])) {
                    $q->whereDate('order_date', '>=', $filters['start_date']);
                }
                if (! empty($filters['end_date'])) {
                    $q->whereDate('order_date', '<=', $filters['end_date']);
                }
                if (! empty($filters['search'])) {
                    $search = $filters['search'];
                    $q->where(function ($sq) use ($search) {
                        $sq->where('siplah_order_id', 'like', "%{$search}%")
                            ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                            ->orWhereHas('items', fn ($it) => $it->where('product_name', 'like', "%{$search}%"));
                    });
                }
            });
        }

        if (! empty($filters['category'])) {
            $itemsQuery->where('category', $filters['category']);
        }

        $items = $itemsQuery->get();
        foreach ($items->groupBy('category') as $category => $group) {
            $catBruto = (float) $group->sum('subtotal_bruto');
            $catCost = (float) $group->sum('subtotal_cost');
            $catProfit = (float) $group->sum('gross_profit');
            $catMargin = $catBruto > 0 ? round(($catProfit / $catBruto) * 100, 2) : 0;

            $categoryBreakdown[] = [
                'category' => $category,
                'total_qty' => $group->sum('qty'),
                'total_bruto' => $catBruto,
                'total_cost' => $catCost,
                'gross_profit' => $catProfit,
                'margin_percentage' => $catMargin,
            ];
        }

        return [
            'filters' => $filters,
            'summary' => [
                'total_bruto' => $totalBruto,
                'total_cost' => $totalCost,
                'total_gross_profit' => $totalGrossProfit,
                'avg_margin_percentage' => $avgMarginPct,
            ],
            'category_breakdown' => $categoryBreakdown,
            'orders' => $orders,
        ];
    }

    /**
     * 3. Laporan Arus Kas & Serah Terima Dana (Cash Flow Report)
     */
    public function getCashFlowReport(array $filters = []): array
    {
        $ordersQuery = Order::with(['customer', 'items', 'transaction', 'disbursement']);

        if (! empty($filters['start_date'])) {
            $ordersQuery->whereDate('order_date', '>=', $filters['start_date']);
        }
        if (! empty($filters['end_date'])) {
            $ordersQuery->whereDate('order_date', '<=', $filters['end_date']);
        }
        if (! empty($filters['search'])) {
            $search = $filters['search'];
            $ordersQuery->where(function ($q) use ($search) {
                $q->where('siplah_order_id', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('items', fn ($it) => $it->where('product_name', 'like', "%{$search}%"));
            });
        }

        $orders = $ordersQuery->get();

        $totalDisbursed = 0;
        $totalPendingReceivable = 0;
        $totalPph22 = 0;
        $totalPpn = 0;
        $totalAdminFee = 0;
        $totalVaFee = 0;
        $totalBelanjaModal = 0;

        $rows = [];

        foreach ($orders as $order) {
            $tx = $order->transaction;
            $disb = $order->disbursement;

            $bruto = (float) $order->total_bruto;
            $modal = (float) $order->total_cost;
            $pph = $tx ? (float) $tx->tax_pph22 : 0;
            $ppn = $tx ? (float) $tx->tax_ppn : 0;
            $admin = $tx ? (float) $tx->admin_fee : 0;
            $va = $tx ? (float) $tx->va_fee : 0;
            $netExpected = $tx ? (float) $tx->net_disbursement : ($bruto - ($pph + $ppn + $admin + $va));
            $actualDisbursed = $disb ? (float) $disb->amount : 0;

            if ($disb && $disb->status === 'cair') {
                $totalDisbursed += $actualDisbursed;
            } else {
                $totalPendingReceivable += $netExpected;
            }

            $totalPph22 += $pph;
            $totalPpn += $ppn;
            $totalAdminFee += $admin;
            $totalVaFee += $va;
            $totalBelanjaModal += $modal;

            $rows[] = [
                'order_id' => $order->id,
                'siplah_order_id' => $order->siplah_order_id,
                'order_date' => $order->order_date->format('Y-m-d'),
                'disbursement_date' => $order->disbursement_date ? $order->disbursement_date->format('Y-m-d') : null,
                'school_name' => $order->customer?->name,
                'items' => $order->items,
                'bruto' => $bruto,
                'belanja_modal' => $modal,
                'pph22' => $pph,
                'ppn' => $ppn,
                'fees' => $admin + $va,
                'net_expected' => $netExpected,
                'actual_cair' => $actualDisbursed,
                'is_cair' => $disb && $disb->status === 'cair',
            ];
        }

        $netCashFlow = $totalDisbursed - $totalBelanjaModal;

        return [
            'filters' => $filters,
            'summary' => [
                'total_disbursed' => $totalDisbursed,
                'total_pending_receivable' => $totalPendingReceivable,
                'total_belanja_modal' => $totalBelanjaModal,
                'net_cash_flow' => $netCashFlow,
                'total_pph22' => $totalPph22,
                'total_ppn' => $totalPpn,
                'total_fees' => $totalAdminFee + $totalVaFee,
            ],
            'rows' => $rows,
            'orders' => $orders,
        ];
    }

    /**
     * 4. Laporan Perpajakan (Tax Report - PPh 22 & PPN)
     */
    public function getTaxReport(array $filters = []): array
    {
        $txQuery = Transaction::with(['order.customer', 'order.items']);

        if (! empty($filters['start_date'])) {
            $txQuery->whereDate('transaction_date', '>=', $filters['start_date']);
        }
        if (! empty($filters['end_date'])) {
            $txQuery->whereDate('transaction_date', '<=', $filters['end_date']);
        }
        if (! empty($filters['search'])) {
            $search = $filters['search'];
            $txQuery->whereHas('order', function ($q) use ($search) {
                $q->where('siplah_order_id', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('items', fn ($it) => $it->where('product_name', 'like', "%{$search}%"));
            });
        }

        $transactions = $txQuery->orderBy('transaction_date', 'desc')->get();

        $totalDpp = (float) $transactions->sum('bruto');
        $totalPph22 = (float) $transactions->sum('tax_pph22');
        $totalPpn = (float) $transactions->sum('tax_ppn');
        $totalTaxes = $totalPph22 + $totalPpn;

        // Group by month
        $monthlyBreakdown = [];
        foreach ($transactions->groupBy(fn ($t) => Carbon::parse($t->transaction_date)->format('Y-m')) as $month => $group) {
            $monthlyBreakdown[] = [
                'month' => $month,
                'month_name' => Carbon::createFromFormat('Y-m', $month)->translatedFormat('F Y'),
                'total_orders' => $group->count(),
                'dpp' => (float) $group->sum('bruto'),
                'pph22' => (float) $group->sum('tax_pph22'),
                'ppn' => (float) $group->sum('tax_ppn'),
                'total_tax' => (float) $group->sum('tax_pph22') + (float) $group->sum('tax_ppn'),
            ];
        }

        return [
            'filters' => $filters,
            'summary' => [
                'total_dpp' => $totalDpp,
                'total_pph22' => $totalPph22,
                'total_ppn' => $totalPpn,
                'total_taxes' => $totalTaxes,
                'transactions_count' => $transactions->count(),
            ],
            'monthly' => $monthlyBreakdown,
            'transactions' => $transactions,
            'orders' => $transactions->pluck('order')->filter()->unique('id'),
        ];
    }

    /**
     * Generate Excel export for reports
     */
    public function exportExcel(string $type, array $data): string
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle(substr(strtoupper(str_replace('_', ' ', $type)), 0, 30));

        // 1. Resolve orders
        $orders = collect($data['orders'] ?? []);
        if ($orders->isEmpty() && ! empty($data['transactions'])) {
            $orders = collect($data['transactions'])->pluck('order')->filter();
        }
        if ($orders->isEmpty() && ! empty($data['rows'])) {
            $orderIds = array_filter(array_column($data['rows'], 'order_id'));
            if (! empty($orderIds)) {
                $orders = Order::with(['customer', 'items', 'transaction', 'disbursement'])
                    ->whereIn('id', $orderIds)
                    ->orderBy('order_date', 'asc')
                    ->get();
            }
        }
        if ($orders->isEmpty()) {
            $orders = Order::with(['customer', 'items', 'transaction', 'disbursement'])
                ->orderBy('order_date', 'asc')
                ->get();
        }

        // 2. Determine title and period text
        $monthName = null;
        $yearName = null;
        if (! empty($data['filters']['month'])) {
            $dt = Carbon::parse($data['filters']['month']);
            $monthName = strtoupper($dt->translatedFormat('F'));
            $yearName = $dt->format('Y');
        } elseif (! empty($data['filters']['start_date'])) {
            $dt = Carbon::parse($data['filters']['start_date']);
            $monthName = strtoupper($dt->translatedFormat('F'));
            $yearName = $dt->format('Y');
        } else {
            $firstDate = $orders->first()?->order_date;
            $dt = $firstDate ? Carbon::parse($firstDate) : Carbon::now();
            $monthName = strtoupper($dt->translatedFormat('F'));
            $yearName = $dt->format('Y');
        }

        $titleType = match ($type) {
            'margin' => 'DATA TRANSAKSI BELANJA MODAL',
            'tax' => 'DATA REKAPITULASI PAJAK SIPLAH',
            default => 'DATA TRANSAKSI SPJ SIPLAH',
        };
        $reportTitle = "{$titleType} BULAN {$monthName} {$yearName}";

        // Row 1: Title
        $sheet->setCellValue('D1', $reportTitle);
        $sheet->getStyle('D1')->getFont()->setBold(true)->setSize(12);

        // Row 2: Sub-title
        $sheet->setCellValue('D2', 'TIHANI MAFAZA GROUP');
        $sheet->getStyle('D2')->getFont()->setBold(true)->setSize(11)->setUnderline(true);

        // Row 3: Status Legend
        $sheet->setCellValue('K3', 'Sudah Diteruskan');
        $sheet->setCellValue('L3', 'Belum Bayar');
        $sheet->getStyle('K3')->applyFromArray([
            'font' => ['bold' => true, 'size' => 9, 'color' => ['rgb' => '14532D']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '86EFAC']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
        ]);
        $sheet->getStyle('L3')->applyFromArray([
            'font' => ['bold' => true, 'size' => 9, 'color' => ['rgb' => '991B1B']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'FECACA']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
        ]);

        // Row 4: Column Headers
        $headers = [
            'NO',
            'TANGGAL PESAN',
            'TANGGAL PENCAIRAN',
            'URAIAN TRANSAKSI',
            'BRUTO',
            'BELANJA MODAL',
            'PPN',
            'PPH 22',
            'VA',
            'ADMIN',
            'SEKOLAH',
            'CV',
            'KATEGORI',
        ];
        $sheet->fromArray($headers, null, 'A4');
        $sheet->getStyle('A4:M4')->applyFromArray([
            'font' => ['bold' => true, 'size' => 10, 'color' => ['rgb' => '000000']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'BDD7EE']],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_CENTER,
                'vertical' => Alignment::VERTICAL_CENTER,
                'wrapText' => true,
            ],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
        ]);
        $sheet->getRowDimension(4)->setRowHeight(28);

        // 3. Group by School
        $ordersBySchool = $orders->groupBy(function ($order) {
            return $order->customer?->name ?: 'Sekolah Mitra / Umum';
        });

        $schoolIndex = 1;
        $currentRow = 5;
        $subtotalRows = [];

        foreach ($ordersBySchool as $schoolName => $schoolOrders) {
            $firstOrder = $schoolOrders->first();
            $schoolOrderDate = $firstOrder && $firstOrder->order_date ? Carbon::parse($firstOrder->order_date)->format('d-M-y') : '';
            $schoolDisbDate = $firstOrder && $firstOrder->disbursement_date ? Carbon::parse($firstOrder->disbursement_date)->format('d-M-y') : '';

            $isSchoolDisbursed = $schoolOrders->every(function ($o) {
                return $o->status === 'selesai' || ($o->disbursement && $o->disbursement->status === 'cair');
            });

            // School Header Row
            $sheet->setCellValue("A{$currentRow}", $schoolIndex);
            $sheet->setCellValue("B{$currentRow}", $schoolOrderDate);
            $sheet->setCellValue("C{$currentRow}", $schoolDisbDate);
            $sheet->setCellValue("D{$currentRow}", $schoolName);
            $sheet->getStyle("A{$currentRow}:M{$currentRow}")->applyFromArray([
                'font' => ['bold' => true],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'F8FAFC']],
                'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
            ]);
            $sheet->getStyle("A{$currentRow}:C{$currentRow}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

            $currentRow++;
            $itemStartRow = $currentRow;
            $itemIndex = 1;

            foreach ($schoolOrders as $order) {
                $tx = $order->transaction;
                $orderBruto = (float) $order->total_bruto;
                $orderCost = (float) $order->total_cost;
                $orderPpn = $tx ? (float) $tx->tax_ppn : round($orderBruto * 11 / 111, 2);
                $orderPph = $tx ? (float) $tx->tax_pph22 : round(($orderBruto - $orderPpn) * 0.005, 2);
                $orderAdmin = $tx ? (float) $tx->admin_fee : 2500;
                $orderVa = $tx ? (float) $tx->va_fee : 5000;
                $orderCv = $order->gross_profit > 0 ? (float) $order->gross_profit : round($orderBruto * 0.05, 2);
                $orderNet = $orderBruto - ($orderPpn + $orderPph + $orderAdmin + $orderVa);
                $orderSekolah = $orderNet - $orderCv;

                $orderDateStr = $order->order_date ? Carbon::parse($order->order_date)->format('d-M-y') : '';
                $disbDateStr = $order->disbursement_date ? Carbon::parse($order->disbursement_date)->format('d-M-y') : '';

                if ($order->items && $order->items->isNotEmpty()) {
                    foreach ($order->items as $item) {
                        $itemBruto = (float) ($item->subtotal_bruto ?: ($item->qty * $item->unit_price));
                        $itemCost = (float) ($item->subtotal_cost ?: ($item->qty * $item->cost_price));
                        $ratio = $orderBruto > 0 ? ($itemBruto / $orderBruto) : (1 / max(1, $order->items->count()));

                        $itemPpn = round($orderPpn * $ratio, 2);
                        $itemPph = round($orderPph * $ratio, 2);
                        $itemAdmin = round($orderAdmin * $ratio, 2);
                        $itemVa = round($orderVa * $ratio, 2);
                        $itemCv = round($orderCv * $ratio, 2);
                        $itemSekolah = $itemBruto - ($itemPpn + $itemPph + $itemAdmin + $itemVa) - $itemCv;
                        $categoryDesc = $item->category ?: ($order->notes ?: 'Alat Tulis Kantor');

                        $sheet->setCellValue("A{$currentRow}", '');
                        $sheet->setCellValue("B{$currentRow}", $orderDateStr);
                        $sheet->setCellValue("C{$currentRow}", $disbDateStr);
                        $sheet->setCellValue("D{$currentRow}", "{$itemIndex} SPJ SIPLah {$item->product_name}");
                        $sheet->setCellValue("E{$currentRow}", $itemBruto);
                        $sheet->setCellValue("F{$currentRow}", $itemCost);
                        $sheet->setCellValue("G{$currentRow}", $itemPpn);
                        $sheet->setCellValue("H{$currentRow}", $itemPph);
                        $sheet->setCellValue("I{$currentRow}", $itemVa);
                        $sheet->setCellValue("J{$currentRow}", $itemAdmin);
                        $sheet->setCellValue("K{$currentRow}", $itemSekolah);
                        $sheet->setCellValue("L{$currentRow}", $itemCv);
                        $sheet->setCellValue("M{$currentRow}", $categoryDesc);

                        $sheet->getStyle("A{$currentRow}:M{$currentRow}")->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);
                        $sheet->getStyle("B{$currentRow}:C{$currentRow}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

                        $itemIndex++;
                        $currentRow++;
                    }
                } else {
                    $desc = $order->notes ?: 'Pengadaan Barang SIPLah';
                    $sheet->setCellValue("A{$currentRow}", '');
                    $sheet->setCellValue("B{$currentRow}", $orderDateStr);
                    $sheet->setCellValue("C{$currentRow}", $disbDateStr);
                    $sheet->setCellValue("D{$currentRow}", "{$itemIndex} SPJ SIPLah {$desc}");
                    $sheet->setCellValue("E{$currentRow}", $orderBruto);
                    $sheet->setCellValue("F{$currentRow}", $orderCost);
                    $sheet->setCellValue("G{$currentRow}", $orderPpn);
                    $sheet->setCellValue("H{$currentRow}", $orderPph);
                    $sheet->setCellValue("I{$currentRow}", $orderVa);
                    $sheet->setCellValue("J{$currentRow}", $orderAdmin);
                    $sheet->setCellValue("K{$currentRow}", $orderSekolah);
                    $sheet->setCellValue("L{$currentRow}", $orderCv);
                    $sheet->setCellValue("M{$currentRow}", $order->notes ?: 'Alat Tulis Kantor');

                    $sheet->getStyle("A{$currentRow}:M{$currentRow}")->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);
                    $sheet->getStyle("B{$currentRow}:C{$currentRow}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

                    $itemIndex++;
                    $currentRow++;
                }
            }

            $itemEndRow = $currentRow - 1;
            $subtotalRow = $currentRow;
            $subtotalRows[] = $subtotalRow;

            $sheet->setCellValue("D{$subtotalRow}", "Total {$schoolName}");
            $sheet->setCellValue("E{$subtotalRow}", "=SUM(E{$itemStartRow}:E{$itemEndRow})");
            $sheet->setCellValue("F{$subtotalRow}", "=SUM(F{$itemStartRow}:F{$itemEndRow})");
            $sheet->setCellValue("G{$subtotalRow}", "=SUM(G{$itemStartRow}:G{$itemEndRow})");
            $sheet->setCellValue("H{$subtotalRow}", "=SUM(H{$itemStartRow}:H{$itemEndRow})");
            $sheet->setCellValue("I{$subtotalRow}", "=SUM(I{$itemStartRow}:I{$itemEndRow})");
            $sheet->setCellValue("J{$subtotalRow}", "=SUM(J{$itemStartRow}:J{$itemEndRow})");
            $sheet->setCellValue("K{$subtotalRow}", "=SUM(K{$itemStartRow}:K{$itemEndRow})");
            $sheet->setCellValue("L{$subtotalRow}", "=SUM(L{$itemStartRow}:L{$itemEndRow})");
            $sheet->setCellValue("M{$subtotalRow}", $isSchoolDisbursed ? 'Sudah Diteruskan' : 'Belum Bayar');

            $sheet->getStyle("A{$subtotalRow}:M{$subtotalRow}")->applyFromArray([
                'font' => ['bold' => true],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'F1F5F9']],
                'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
            ]);

            $sekolahColor = $isSchoolDisbursed ? '86EFAC' : 'FECACA';
            $sekolahTextColor = $isSchoolDisbursed ? '14532D' : '991B1B';
            $sheet->getStyle("K{$subtotalRow}")->applyFromArray([
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => $sekolahColor]],
                'font' => ['bold' => true, 'color' => ['rgb' => $sekolahTextColor]],
            ]);

            $currentRow++;
            $schoolIndex++;
        }

        // 4. Grand Total Row
        $grandTotalRow = $currentRow;
        $sheet->setCellValue("D{$grandTotalRow}", 'GRAND TOTAL');

        if (! empty($subtotalRows)) {
            foreach (['E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'] as $colLetter) {
                $cells = array_map(fn ($r) => "{$colLetter}{$r}", $subtotalRows);
                $sheet->setCellValue("{$colLetter}{$grandTotalRow}", '=SUM('.implode(',', $cells).')');
            }
        } else {
            foreach (['E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'] as $colLetter) {
                $sheet->setCellValue("{$colLetter}{$grandTotalRow}", 0);
            }
        }

        $sheet->getStyle("A{$grandTotalRow}:M{$grandTotalRow}")->applyFromArray([
            'font' => ['bold' => true, 'size' => 11],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'BDD7EE']],
            'borders' => [
                'allBorders' => ['borderStyle' => Border::BORDER_THIN],
                'bottom' => ['borderStyle' => Border::BORDER_DOUBLE],
            ],
        ]);
        $sheet->getStyle("D{$grandTotalRow}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        // Number Formatting for numeric columns (E:L)
        if ($grandTotalRow >= 5) {
            $sheet->getStyle("E5:L{$grandTotalRow}")->getNumberFormat()->setFormatCode('#,##0;(#,##0);"-"');
        }

        // Auto column width
        foreach (range('A', 'M') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $tempPath = storage_path('app/temp_export_'.uniqid().'.xlsx');
        $writer = new Xlsx($spreadsheet);
        $writer->save($tempPath);

        return $tempPath;
    }
}
