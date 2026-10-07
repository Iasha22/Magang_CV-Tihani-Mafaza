import React, { useState } from 'react';
import AppLayout from '@/Layouts/AppLayout';
import {
    Wallet,
    FileSpreadsheet,
    FileText,
    Filter,
    ArrowDownRight,
    ArrowUpRight,
    Coins,
    CheckCircle2,
    Clock,
    Scale,
    Pencil,
    Trash2,
    Eye,
    Search,
} from 'lucide-react';
import { router } from '@inertiajs/react';
import { Customer } from '@/types';
import ReportEditModal from '@/Components/ReportEditModal';
import OrderDetailModal from '@/Components/OrderDetailModal';

interface CashFlowRow {
    order_id: number;
    siplah_order_id: string;
    order_date: string;
    disbursement_date?: string;
    school_name: string;
    items?: any[];
    bruto: number;
    belanja_modal: number;
    pph22: number;
    ppn: number;
    fees: number;
    net_expected: number;
    actual_cair: number;
    is_cair: boolean;
}

interface CashFlowReportProps {
    reportData: {
        summary: {
            total_disbursed: number;
            total_pending_receivable: number;
            total_belanja_modal: number;
            net_cash_flow: number;
            total_pph22: number;
            total_ppn: number;
            total_fees: number;
        };
        rows: CashFlowRow[];
    };
    customers?: Customer[];
    filters: {
        search?: string;
        start_date?: string;
        end_date?: string;
    };
}

export default function CashFlowReport({ reportData, customers = [], filters }: CashFlowReportProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [editingOrder, setEditingOrder] = useState<any>(null);
    const [selectedDetailOrder, setSelectedDetailOrder] = useState<any>(null);

    const handleDelete = (row: CashFlowRow) => {
        if (confirm(`Hapus data transaksi pesanan "${row.siplah_order_id}"? Data terkait di buku kas dan jurnal akan disesuaikan.`)) {
            router.delete(`/orders/${row.order_id}`, {
                preserveScroll: true,
            });
        }
    };

    const formatRp = (val: number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(val);
    };

    const handleFilter = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/reports/cash-flow', {
            search: search || undefined,
            start_date: startDate || undefined,
            end_date: endDate || undefined,
        }, { preserveState: true });
    };

    const getExportUrl = (format: 'excel' | 'pdf') => {
        const params = new URLSearchParams({
            type: 'cash_flow',
            search: search,
            start_date: startDate,
            end_date: endDate,
        });
        return `/reports/export/${format}?${params.toString()}`;
    };

    return (
        <AppLayout
            title="Laporan Arus Kas & Serah Terima Dana"
            subtitle="Pelacakan pencairan kas dana BOS dari rekening SIPLah ke rekening CV Tihani Mafaza"
        >
            {/* Filter Bar */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 backdrop-blur-xl">
                <form onSubmit={handleFilter} className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
                    <div className="sm:col-span-2">
                        <label className="block text-slate-400 mb-1">Cari Transaksi / Komoditas</label>
                        <div className="relative">
                            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari ID SIPLah, sekolah, komoditas..."
                                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-8 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                                >
                                    ×
                                </button>
                            )}
                        </div>
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Tanggal Mulai</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Tanggal Akhir</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="flex items-end">
                        <button
                            type="submit"
                            className="w-full rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500 transition-all flex items-center justify-center gap-1.5"
                        >
                            <Filter className="w-3.5 h-3.5" />
                            <span>Filter</span>
                        </button>
                    </div>
                </form>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Kas Masuk Cair</span>
                    <span className="text-2xl font-bold font-mono text-emerald-400 mt-1 block">
                        {formatRp(reportData.summary.total_disbursed)}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">Realisasi Rekening BJB</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Pengeluaran Belanja Modal</span>
                    <span className="text-2xl font-bold font-mono text-rose-400 mt-1 block">
                        {formatRp(reportData.summary.total_belanja_modal)}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">Kas Keluar Pengadaan</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Posisi Arus Kas Bersih</span>
                    <span className="text-2xl font-bold font-mono text-indigo-400 mt-1 block">
                        {formatRp(reportData.summary.net_cash_flow)}
                    </span>
                    <span className="text-[11px] text-emerald-400 mt-1 block">Kas Masuk - Modal</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Piutang Dana BOS Tertunda</span>
                    <span className="text-2xl font-bold font-mono text-amber-400 mt-1 block">
                        {formatRp(reportData.summary.total_pending_receivable)}
                    </span>
                    <span className="text-[11px] text-amber-300 mt-1 block">Menunggu Pencairan</span>
                </div>
            </div>

            {/* Deductions Breakdown Banner */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <span className="text-slate-400">Total Potongan Selama Periode:</span>
                <div className="flex items-center gap-6">
                    <div>
                        <span className="text-slate-400 block text-[10px]">PPh (0.5%):</span>
                        <span className="font-mono font-bold text-amber-400">
                            {formatRp(reportData.summary.total_pph22)}
                        </span>
                    </div>
                    <div>
                        <span className="text-slate-400 block text-[10px]">PPN (11%):</span>
                        <span className="font-mono font-bold text-sky-400">
                            {formatRp(reportData.summary.total_ppn)}
                        </span>
                    </div>
                    <div>
                        <span className="text-slate-400 block text-[10px]">Fee Admin & VA SIPLah:</span>
                        <span className="font-mono font-bold text-slate-300">
                            {formatRp(reportData.summary.total_fees)}
                        </span>
                    </div>
                </div>
            </div>

            {/* Cash Flow Detailed Table */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur-xl space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-800">
                    <div>
                        <h3 className="text-base font-bold text-white">Buku Serah Terima & Mutasi Kas Masuk</h3>
                        <p className="text-xs text-slate-400">Pencocokan nilai bruto, potongan biaya/pajak, dan dana bersih</p>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <a
                            href={getExportUrl('excel')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-slate-700"
                        >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Export Excel</span>
                        </a>
                        <a
                            href={getExportUrl('pdf')}
                            target="_blank"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-slate-700"
                        >
                            <FileText className="w-3.5 h-3.5 text-rose-400" />
                            <span>Cetak PDF</span>
                        </a>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-950/40">
                            <tr>
                                <th className="px-4 py-3 min-w-[130px]">No Pesanan</th>
                                <th className="px-4 py-3 min-w-[130px]">Tgl Pesan / Cair</th>
                                <th className="px-4 py-3 min-w-[180px]">Sekolah</th>
                                <th className="px-4 py-3 text-right min-w-[125px]">Nilai Bruto</th>
                                <th className="px-4 py-3 text-right min-w-[125px]">Belanja Modal</th>
                                <th className="px-4 py-3 text-right min-w-[110px]">PPh 22</th>
                                <th className="px-4 py-3 text-right min-w-[110px]">PPN</th>
                                <th className="px-4 py-3 text-right min-w-[115px]">Biaya Admin/VA</th>
                                <th className="px-4 py-3 text-right min-w-[130px]">Net Cair Diterima</th>
                                <th className="px-4 py-3 text-center min-w-[110px]">Status Kas</th>
                                <th className="px-4 py-3 text-center min-w-[90px]">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-sans">
                            {reportData.rows.map((row) => (
                                <tr key={row.order_id} className="hover:bg-slate-800/30 transition-colors">
                                    <td className="px-4 py-3.5 font-mono font-semibold text-indigo-300 whitespace-nowrap">
                                        <div className="flex items-center gap-1.5">
                                            <span>{row.siplah_order_id}</span>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedDetailOrder({
                                                    id: row.order_id,
                                                    siplah_order_id: row.siplah_order_id,
                                                    order_date: row.order_date,
                                                    school_name: row.school_name,
                                                    total_bruto: row.bruto,
                                                    total_cost: row.belanja_modal,
                                                    status: row.is_cair ? 'selesai' : 'menunggu_pencairan',
                                                    items: row.items,
                                                })}
                                                className="p-1 rounded-md bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-white border border-indigo-500/20 transition-all shadow-sm"
                                                title="Lihat Rincian Barang"
                                            >
                                                <Eye className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3.5 text-slate-300 font-mono whitespace-nowrap">
                                        <span>{row.order_date}</span>
                                        {row.disbursement_date && (
                                            <span className="block text-[10px] text-emerald-400 whitespace-nowrap">
                                                Cair: {row.disbursement_date}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3.5 font-medium text-white max-w-[180px] truncate">
                                        {row.school_name}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-white whitespace-nowrap">
                                        {formatRp(row.bruto)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-rose-400 whitespace-nowrap">
                                        {formatRp(row.belanja_modal)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-amber-400 text-[11px] whitespace-nowrap">
                                        {formatRp(row.pph22)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-sky-400 text-[11px] whitespace-nowrap">
                                        {formatRp(row.ppn)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-slate-300 text-[11px] whitespace-nowrap">
                                        {formatRp(row.fees)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                                        {formatRp(row.is_cair ? row.actual_cair : row.net_expected)}
                                    </td>
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <span
                                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${row.is_cair
                                                    ? 'bg-emerald-500/15 text-emerald-300'
                                                    : 'bg-amber-500/15 text-amber-300'
                                                }`}
                                        >
                                            {row.is_cair ? 'Cair (BJB)' : 'Piutang'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1.5">
                                            <button
                                                onClick={() => setEditingOrder({
                                                    id: row.order_id,
                                                    siplah_order_id: row.siplah_order_id,
                                                    order_date: row.order_date,
                                                    school_name: row.school_name,
                                                    total_bruto: row.bruto,
                                                    total_cost: row.belanja_modal,
                                                    status: row.is_cair ? 'selesai' : 'menunggu_pencairan',
                                                })}
                                                title="Edit Transaksi Kas"
                                                className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all shadow-sm"
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(row)}
                                                title="Hapus Transaksi"
                                                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/20 transition-all shadow-sm"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <ReportEditModal
                isOpen={!!editingOrder}
                onClose={() => setEditingOrder(null)}
                order={editingOrder}
                customers={customers}
            />

            <OrderDetailModal
                isOpen={!!selectedDetailOrder}
                onClose={() => setSelectedDetailOrder(null)}
                order={selectedDetailOrder}
                customers={customers}
                onUpdated={(updated) => {
                    if (selectedDetailOrder && selectedDetailOrder.id === updated.id) {
                        setSelectedDetailOrder({ ...selectedDetailOrder, ...updated });
                    }
                }}
            />
        </AppLayout>
    );
}
