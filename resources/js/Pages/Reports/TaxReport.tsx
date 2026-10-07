import React, { useState } from 'react';
import AppLayout from '@/Layouts/AppLayout';
import {
    Receipt,
    FileSpreadsheet,
    FileText,
    Filter,
    ShieldCheck,
    Coins,
    Calendar,
    Scale,
    Building2,
    CheckCircle2,
    Pencil,
    Trash2,
    Eye,
    Search,
} from 'lucide-react';
import { router } from '@inertiajs/react';
import { Transaction, Customer } from '@/types';
import ReportEditModal from '@/Components/ReportEditModal';
import OrderDetailModal from '@/Components/OrderDetailModal';

interface MonthlyTax {
    month: string;
    month_name: string;
    total_orders: number;
    dpp: number;
    pph22: number;
    ppn: number;
    total_tax: number;
}

interface TaxReportProps {
    reportData: {
        summary: {
            total_dpp: number;
            total_pph22: number;
            total_ppn: number;
            total_taxes: number;
            transactions_count: number;
        };
        monthly: MonthlyTax[];
        transactions: (Transaction & {
            order?: {
                id?: number;
                siplah_order_id: string;
                order_date?: string;
                total_bruto?: number;
                total_cost?: number;
                status?: string;
                items?: any[];
                customer?: { name: string; npwp?: string };
            };
        })[];
    };
    customers?: Customer[];
    filters: {
        search?: string;
        start_date?: string;
        end_date?: string;
    };
}

export default function TaxReport({ reportData, customers = [], filters }: TaxReportProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [editingOrder, setEditingOrder] = useState<any>(null);
    const [selectedDetailOrder, setSelectedDetailOrder] = useState<any>(null);

    const handleDelete = (tx: any) => {
        const orderId = tx.order_id;
        const orderCode = tx.order?.siplah_order_id || `ID #${orderId}`;
        if (confirm(`Hapus data transaksi pesanan "${orderCode}"? Data terkait di laporan pajak, buku kas, dan jurnal akan disesuaikan.`)) {
            router.delete(`/orders/${orderId}`, {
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
        router.get('/reports/tax', {
            search: search || undefined,
            start_date: startDate || undefined,
            end_date: endDate || undefined,
        }, { preserveState: true });
    };

    const getExportUrl = (format: 'excel' | 'pdf') => {
        const params = new URLSearchParams({
            type: 'tax',
            search: search,
            start_date: startDate,
            end_date: endDate,
        });
        return `/reports/export/${format}?${params.toString()}`;
    };

    return (
        <AppLayout
            title="Laporan Perpajakan Terintegrasi SIPLah"
            subtitle="Rekapitulasi pemotongan PPh Final (0.5%) dan PPN (11%) pengadaan dana BOS"
        >
            {/* Regulatory Tax Notice Banner */}
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 flex items-start gap-3.5 backdrop-blur-xl">
                <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                    <h4 className="font-bold text-white">Dasar Hukum Pemungutan Pajak SIPLah (PMK No. 58 / PMK No. 59)</h4>
                    <p className="text-slate-400 mt-0.5 leading-relaxed">
                        Atas transaksi pengadaan barang melalui SIPLah dengan dana BOS/APBN, pemungutan PPh Final (0.5%) dan PPN (11%) dilakukan langsung oleh sistem marketplace SIPLah sebagai pihak pemungut resmi rekanan belanja pemerintah (PMK No. 58/2022). CV Tihani Mafaza mencatat nilai potongan sebagai kredit pajak / bukti potong resmi.
                    </p>
                </div>
            </div>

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

            {/* Tax KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Dasar Pengenaan Pajak (DPP)</span>
                    <span className="text-2xl font-bold font-mono text-white mt-1 block">
                        {formatRp(reportData.summary.total_dpp)}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">Total Bruto Kena Pajak</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">PPh Final (0.5%)</span>
                    <span className="text-2xl font-bold font-mono text-amber-400 mt-1 block">
                        {formatRp(reportData.summary.total_pph22)}
                    </span>
                    <span className="text-[11px] text-amber-300 mt-1 block">Dipotong Pihak Ketiga</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">PPN (11%)</span>
                    <span className="text-2xl font-bold font-mono text-sky-400 mt-1 block">
                        {formatRp(reportData.summary.total_ppn)}
                    </span>
                    <span className="text-[11px] text-sky-300 mt-1 block">Dipungut SIPLah</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Total Pajak Terpotong</span>
                    <span className="text-2xl font-bold font-mono text-indigo-400 mt-1 block">
                        {formatRp(reportData.summary.total_taxes)}
                    </span>
                    <span className="text-[11px] text-emerald-400 mt-1 block">Rekapitulasi Pajak CV</span>
                </div>
            </div>

            {/* Monthly Tax Breakdown */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur-xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div>
                        <h3 className="text-base font-bold text-white">Rekapitulasi Pajak Bulanan</h3>
                        <p className="text-xs text-slate-400">Ringkasan masa pajak untuk pelaporan SPT Masa / Tahunan</p>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                    {reportData.monthly.map((m) => (
                        <div
                            key={m.month}
                            className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2"
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-white uppercase">{m.month_name}</span>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400">
                                    {m.total_orders} Transaksi
                                </span>
                            </div>

                            <div className="space-y-1 text-xs pt-1">
                                <div className="flex justify-between text-slate-400">
                                    <span>DPP Bruto:</span>
                                    <span className="font-mono text-white font-medium">{formatRp(m.dpp)}</span>
                                </div>
                                <div className="flex justify-between text-slate-400">
                                    <span>PPh (0.5%):</span>
                                    <span className="font-mono text-amber-400">{formatRp(m.pph22)}</span>
                                </div>
                                <div className="flex justify-between text-slate-400">
                                    <span>PPN (11%):</span>
                                    <span className="font-mono text-sky-400">{formatRp(m.ppn)}</span>
                                </div>
                                <div className="flex justify-between text-slate-300 pt-1 border-t border-slate-800 font-bold">
                                    <span>Total Pajak:</span>
                                    <span className="font-mono text-indigo-400">{formatRp(m.total_tax)}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Itemized Transactions Tax Table */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur-xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <h3 className="text-base font-bold text-white">Daftar Pemotongan Pajak per Transaksi</h3>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                            <tr>
                                <th className="px-4 py-3 min-w-[130px]">No Pesanan</th>
                                <th className="px-4 py-3 min-w-[110px] whitespace-nowrap">Tanggal</th>
                                <th className="px-4 py-3 min-w-[180px]">Sekolah Pemungut</th>
                                <th className="px-4 py-3 min-w-[160px] whitespace-nowrap">NPWP Sekolah</th>
                                <th className="px-4 py-3 text-right min-w-[130px]">DPP Bruto (Rp)</th>
                                <th className="px-4 py-3 text-right min-w-[120px]">PPh (0.5%)</th>
                                <th className="px-4 py-3 text-right min-w-[120px]">PPN (11%)</th>
                                <th className="px-4 py-3 text-right min-w-[130px]">Total Pajak</th>
                                <th className="px-4 py-3 text-center min-w-[120px] whitespace-nowrap">Status Pungut</th>
                                <th className="px-4 py-3 text-center min-w-[90px] whitespace-nowrap">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-sans">
                            {reportData.transactions.map((tx) => (
                                <tr key={tx.id} className="hover:bg-slate-800/30 transition-colors">
                                    <td className="px-4 py-3.5 font-mono font-semibold text-indigo-300 whitespace-nowrap">
                                        <div className="flex items-center gap-1.5">
                                            <span>{tx.order?.siplah_order_id}</span>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedDetailOrder(tx.order ? {
                                                    id: tx.order_id,
                                                    siplah_order_id: tx.order.siplah_order_id,
                                                    order_date: (tx.order as any).order_date || (tx.transaction_date as string),
                                                    school_name: tx.order.customer?.name,
                                                    customer: tx.order.customer,
                                                    total_bruto: (tx.order as any).total_bruto ?? tx.bruto,
                                                    total_cost: (tx.order as any).total_cost ?? 0,
                                                    status: (tx.order as any).status ?? 'selesai',
                                                    items: tx.order.items,
                                                } : {
                                                    id: tx.order_id,
                                                    siplah_order_id: 'Pesanan #' + tx.order_id,
                                                    order_date: tx.transaction_date as string,
                                                    total_bruto: tx.bruto,
                                                    total_cost: 0,
                                                    status: 'selesai',
                                                    items: [],
                                                })}
                                                className="p-1 rounded-md bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-white border border-indigo-500/20 transition-all shadow-sm"
                                                title="Lihat Rincian Barang"
                                            >
                                                <Eye className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3.5 text-slate-300 font-mono whitespace-nowrap">
                                        {tx.transaction_date as string}
                                    </td>
                                    <td className="px-4 py-3.5 font-medium text-white max-w-[200px] truncate">
                                        {tx.order?.customer?.name}
                                    </td>
                                    <td className="px-4 py-3.5 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                                        {tx.order?.customer?.npwp || '00.000.000.0-000.000'}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-white whitespace-nowrap">
                                        {formatRp(tx.bruto)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-amber-400 whitespace-nowrap">
                                        {formatRp(tx.tax_pph22)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-sky-400 whitespace-nowrap">
                                        {formatRp(tx.tax_ppn)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono font-bold text-white whitespace-nowrap">
                                        {formatRp(Number(tx.tax_pph22) + Number(tx.tax_ppn))}
                                    </td>
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                            Dipungut SIPLah
                                        </span>
                                    </td>
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1.5">
                                            <button
                                                onClick={() => setEditingOrder(tx.order ? {
                                                    id: tx.order_id,
                                                    siplah_order_id: tx.order.siplah_order_id,
                                                    order_date: (tx.order as any).order_date || (tx.transaction_date as string),
                                                    school_name: tx.order.customer?.name,
                                                    customer: tx.order.customer,
                                                    total_bruto: (tx.order as any).total_bruto ?? tx.bruto,
                                                    total_cost: (tx.order as any).total_cost ?? 0,
                                                    status: (tx.order as any).status ?? 'selesai',
                                                } : {
                                                    id: tx.order_id,
                                                    siplah_order_id: 'Pesanan #' + tx.order_id,
                                                    order_date: tx.transaction_date as string,
                                                    total_bruto: tx.bruto,
                                                    total_cost: 0,
                                                    status: 'selesai',
                                                })}
                                                title="Edit Transaksi Pajak"
                                                className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all shadow-sm"
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(tx)}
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
