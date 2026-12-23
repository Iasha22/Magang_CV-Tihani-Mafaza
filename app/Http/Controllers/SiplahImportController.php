<?php

namespace App\Http\Controllers;

use App\Models\ImportLog;
use App\Services\SiplahParserService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class SiplahImportController extends Controller
{
    public function __construct(
        protected SiplahParserService $parserService
    ) {}

    public function index(): Response
    {
        $importLogs = ImportLog::with('user')
            ->orderBy('created_at', 'desc')
            ->take(10)
            ->get();

        return Inertia::render('Integration/Import', [
            'importLogs' => $importLogs,
        ]);
    }

    public function preview(Request $request)
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:xlsx,xls,csv', 'max:10240'],
        ]);

        $file = $request->file('file');
        $tempPath = $file->storeAs('temp_uploads', 'preview_'.uniqid().'.'.$file->getClientOriginalExtension());
        $fullPath = Storage::disk('local')->path($tempPath);

        try {
            $previewResult = $this->parserService->preview($fullPath);

            return response()->json([
                'success' => true,
                'temp_file' => $tempPath,
                'data' => $previewResult,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal membaca file: '.$e->getMessage(),
            ], 422);
        }
    }

    public function commit(Request $request)
    {
        $request->validate([
            'file' => ['nullable', 'file', 'mimes:xlsx,xls,csv', 'max:10240'],
            'temp_file' => ['nullable', 'string'],
        ]);

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $tempPath = $file->storeAs('temp_uploads', 'import_'.uniqid().'.'.$file->getClientOriginalExtension());
            $fullPath = Storage::disk('local')->path($tempPath);
        } elseif ($request->filled('temp_file')) {
            $fullPath = Storage::disk('local')->path($request->input('temp_file'));
        } else {
            return back()->with('error', 'Tidak ada file yang dipilih untuk diimpor.');
        }

        if (! file_exists($fullPath)) {
            return back()->with('error', 'File tidak ditemukan di server.');
        }

        $result = $this->parserService->import($fullPath, Auth::id());

        // Clean up temp file
        @unlink($fullPath);

        if ($result['success']) {
            return redirect()->route('dashboard')->with(
                'success',
                "Berhasil mengimpor {$result['success_count']} transaksi SIPLah ke pembukuan! Total Bruto: Rp ".number_format($result['total_bruto'], 0, ',', '.')
            );
        }

        return back()->with('error', $result['message'] ?? 'Terjadi kesalahan saat memproses data.');
    }

    /**
     * Download template Excel untuk pengisian transaksi SIPLah CV Tihani Mafaza
     */
    public function downloadTemplate(): BinaryFileResponse
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Rekap Transaksi');

        // Header Title
        $sheet->setCellValue('D1', 'DATA TRANSAKSI SPJ SIPLAH BULAN SEPTEMBER 2026');
        $sheet->getStyle('D1')->getFont()->setBold(true)->setSize(12);

        $sheet->setCellValue('D2', 'TIHANI MAFAZA GROUP');
        $sheet->getStyle('D2')->getFont()->setBold(true)->setSize(11)->setUnderline(true);

        // Status Legend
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

        // Column Headers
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

        // Group 1: POS PAUD Anggrek Biru XI
        $sheet->setCellValue('A5', 1);
        $sheet->setCellValue('B5', '11-Aug-26');
        $sheet->setCellValue('C5', '7-Sep-26');
        $sheet->setCellValue('D5', 'POS PAUD Anggrek Biru XI');
        $sheet->getStyle('A5:M5')->applyFromArray([
            'font' => ['bold' => true],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'F8FAFC']],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
        ]);
        $sheet->getStyle('A5:C5')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        $items1 = [
            ['', '11-Aug-26', '7-Sep-26', '1 SPJ SIPLah Alat Peraga', 1500000, 1200000, 148649, 6756, 5000, 2500, 1262095, 75000, 'Alat Peraga Sekolah'],
            ['', '11-Aug-26', '7-Sep-26', '2 SPJ SIPLah Buku Cerita TK/PAUD', 2244000, 1795200, 0, 11220, 5000, 0, 2115580, 112200, 'Banpem Sarana Keterampilan Menulis'],
            ['', '11-Aug-26', '7-Sep-26', '3 SPJ SIPLah Printer', 2550000, 2040000, 252703, 11486, 5000, 0, 2153311, 127500, 'Elektronik'],
        ];
        $sheet->fromArray($items1, null, 'A6');
        $sheet->getStyle('A6:M8')->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);
        $sheet->getStyle('B6:C8')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        // Subtotal Group 1
        $sheet->setCellValue('D9', 'Total POS PAUD Anggrek Biru XI');
        $sheet->setCellValue('E9', '=SUM(E6:E8)');
        $sheet->setCellValue('F9', '=SUM(F6:F8)');
        $sheet->setCellValue('G9', '=SUM(G6:G8)');
        $sheet->setCellValue('H9', '=SUM(H6:H8)');
        $sheet->setCellValue('I9', '=SUM(I6:I8)');
        $sheet->setCellValue('J9', '=SUM(J6:J8)');
        $sheet->setCellValue('K9', '=SUM(K6:K8)');
        $sheet->setCellValue('L9', '=SUM(L6:L8)');
        $sheet->setCellValue('M9', 'Sudah Diteruskan');
        $sheet->getStyle('A9:M9')->applyFromArray([
            'font' => ['bold' => true],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'F1F5F9']],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
        ]);
        $sheet->getStyle('K9')->applyFromArray([
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '86EFAC']],
            'font' => ['bold' => true, 'color' => ['rgb' => '14532D']],
        ]);

        // Group 2: SMPN 29 Bandung
        $sheet->setCellValue('A10', 2);
        $sheet->setCellValue('B10', '8-Sep-26');
        $sheet->setCellValue('C10', '15-Sep-26');
        $sheet->setCellValue('D10', 'SMPN 29 Bandung');
        $sheet->getStyle('A10:M10')->applyFromArray([
            'font' => ['bold' => true],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'F8FAFC']],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
        ]);
        $sheet->getStyle('A10:C10')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        $items2 = [
            ['', '8-Sep-26', '15-Sep-26', '1 SPJ SIPLah Sound System', 12400000, 9920000, 1228830, 55855, 5000, 2500, 10487815, 620000, 'Elektronik'],
            ['', '8-Sep-26', '15-Sep-26', '2 SPJ SIPLah Lampu & Alat Listrik', 8610900, 6888720, 853387, 38787, 5000, 0, 7283181, 430545, 'Pertukangan'],
        ];
        $sheet->fromArray($items2, null, 'A11');
        $sheet->getStyle('A11:M12')->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);
        $sheet->getStyle('B11:C12')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        // Subtotal Group 2
        $sheet->setCellValue('D13', 'Total SMPN 29 Bandung');
        $sheet->setCellValue('E13', '=SUM(E11:E12)');
        $sheet->setCellValue('F13', '=SUM(F11:F12)');
        $sheet->setCellValue('G13', '=SUM(G11:G12)');
        $sheet->setCellValue('H13', '=SUM(H11:H12)');
        $sheet->setCellValue('I13', '=SUM(I11:I12)');
        $sheet->setCellValue('J13', '=SUM(J11:J12)');
        $sheet->setCellValue('K13', '=SUM(K11:K12)');
        $sheet->setCellValue('L13', '=SUM(L11:L12)');
        $sheet->setCellValue('M13', 'Kang Adhi');
        $sheet->getStyle('A13:M13')->applyFromArray([
            'font' => ['bold' => true],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'F1F5F9']],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
        ]);
        $sheet->getStyle('K13')->applyFromArray([
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '86EFAC']],
            'font' => ['bold' => true, 'color' => ['rgb' => '14532D']],
        ]);

        // GRAND TOTAL
        $sheet->setCellValue('D14', 'GRAND TOTAL');
        foreach (['E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'] as $col) {
            $sheet->setCellValue("{$col}14", "=SUM({$col}9,{$col}13)");
        }
        $sheet->getStyle('A14:M14')->applyFromArray([
            'font' => ['bold' => true, 'size' => 11],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'BDD7EE']],
            'borders' => [
                'allBorders' => ['borderStyle' => Border::BORDER_THIN],
                'bottom' => ['borderStyle' => Border::BORDER_DOUBLE],
            ],
        ]);
        $sheet->getStyle('D14')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        // Format Currency / Number
        $sheet->getStyle('E5:L14')->getNumberFormat()->setFormatCode('#,##0;(#,##0);"-"');

        // Auto width
        foreach (range('A', 'M') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $tempPath = storage_path('app/Template_SIPLah_CV_Tihani_Mafaza.xlsx');
        $writer = new Xlsx($spreadsheet);
        $writer->save($tempPath);

        return response()->download($tempPath, 'Template_SIPLah_CV_Tihani_Mafaza.xlsx')->deleteFileAfterSend(true);
    }
}
