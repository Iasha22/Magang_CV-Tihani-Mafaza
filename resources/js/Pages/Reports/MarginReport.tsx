import React, { useState } from 'react';
import AppLayout from '@/Layouts/AppLayout';
import {
    PieChart,
    FileSpreadsheet,
    FileText,
    Filter,
    Percent,
    TrendingUp,
    Layers,
    DollarSign,
    Pencil,
    Trash2,
    Eye,
    Search,
} from 'lucide-react';
import { router } from '@inertiajs/react';
import { Order, Customer, PRODUCT_CATEGORIES } from '@/types';
import ReportEditModal from '@/Components/ReportEditModal';
import OrderDetailModal from '@/Components/OrderDetailModal';

interface CategoryMargin {
    category: string;
    total_qty: number;
    total_bruto: number;
    total_cost: number;
    gross_profit: number;
    margin_percentage: number;
}

interface MarginReportProps {
    reportData: {
        summary: {
            total_bruto: number;
            total_cost: number;
            total_gross_profit: number;
            avg_margin_percentage: number;
        };
        category_breakdown: CategoryMargin[];
        orders: Order[];
    };
    customers?: Customer[];
    filters: {
        search?: string;
        start_date?: string;
        end_date?: string;
        category?: string;
    };
}

export default function MarginReport({ reportData, customers = [], filters }: MarginReportProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [category, setCategory] = useState(filters.category || '');
    const [editingOrder, setEditingOrder] = useState<any>(null);
    const [selectedDetailOrder, setSelectedDetailOrder] = useState<Order | null>(null);

    const handleDelete = (order: Order) => {
        if (confirm(`Hapus data transaksi pesanan "${order.siplah_order_id}"? Data terkait di buku kas dan jurnal akan disesuaikan.`)) {
            router.delete(`/orders/${order.id}`, {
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
        router.get('/reports/margin', {
            search: search || undefined,
            start_date: startDate || undefined,
            end_date: endDate || undefined,
            category: category || undefined,
        }, { preserveState: true });
    };

    const getExportUrl = (format: 'excel' | 'pdf') => {
        const params = new URLSearchParams({
            type: 'margin',
            search: search,
            start_date: startDate,
            end_date: endDate,
            category: category,
        });
        return `/reports/export/${format}?${params.toString()}`;
    };

    return (
        <AppLayout
            title="Laporan Margin & Profitabilitas (HPP)"
            subtitle="Analisis perbandingan Belanja Modal vs Harga Jual dan Laba Kotor CV Tihani Mafaza"
        >
            {/* Filter Bar */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 backdrop-blur-xl">
                <form onSubmit={handleFilter} className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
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

                    <div>
                        <label className="block text-slate-400 mb-1">Kategori Produk</label>
                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                        >
                            <option value="">Semua Kategori</option>
                            {PRODUCT_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>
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
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Harga Jual Bruto</span>
                    <span className="text-2xl font-bold font-mono text-indigo-400 mt-1 block">
                        {formatRp(reportData.summary.total_bruto)}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">Omset Kotor</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Belanja Modal (HPP)</span>
                    <span className="text-2xl font-bold font-mono text-rose-400 mt-1 block">
                        {formatRp(reportData.summary.total_cost)}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">Biaya Pengadaan Barang</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Laba Kotor Bersih</span>
                    <span className="text-2xl font-bold font-mono text-emerald-400 mt-1 block">
                        {formatRp(reportData.summary.total_gross_profit)}
                    </span>
                    <span className="text-[11px] text-emerald-300 mt-1 block">Bruto - Belanja Modal</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Rasio Margin Rata-rata</span>
                    <span className="text-2xl font-bold font-mono text-white mt-1 block">
                        {reportData.summary.avg_margin_percentage}%
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">(Laba Kotor / Bruto)</span>
                </div>
            </div>

            {/* Category Breakdown Table */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur-xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div>
                        <h3 className="text-base font-bold text-white">Profitabilitas per Kategori Produk</h3>
                        <p className="text-xs text-slate-400">Efisiensi margin belanja modal pada tiap lini komoditas</p>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                    {reportData.category_breakdown.map((cat) => (
                        <div
                            key={cat.category}
                            className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2"
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                                    {cat.category}
                                </span>
                                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                    {cat.margin_percentage}%
                                </span>
                            </div>

                            <div className="space-y-1 text-xs pt-1">
                                <div className="flex justify-between text-slate-400">
                                    <span>Penjualan:</span>
                                    <span className="font-mono text-white font-medium">{formatRp(cat.total_bruto)}</span>
                                </div>
                                <div className="flex justify-between text-slate-400">
                                    <span>Modal (HPP):</span>
                                    <span className="font-mono text-rose-400">{formatRp(cat.total_cost)}</span>
                                </div>
                                <div className="flex justify-between text-slate-400 pt-1 border-t border-slate-800">
                                    <span>Laba Kotor:</span>
                                    <span className="font-mono text-emerald-400 font-bold">{formatRp(cat.gross_profit)}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Itemized Order Margin Table */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur-xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <h3 className="text-base font-bold text-white">Rincian Margin per Transaksi</h3>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-950/40">
                            <tr>
                                <th className="px-4 py-3 min-w-[130px]">No Pesanan</th>
                                <th className="px-4 py-3 min-w-[180px]">Sekolah</th>
                                <th className="px-4 py-3 min-w-[200px]">Rincian Barang</th>
                                <th className="px-4 py-3 text-right min-w-[125px]">Harga Jual Bruto</th>
                                <th className="px-4 py-3 text-right min-w-[125px]">Belanja Modal (HPP)</th>
                                <th className="px-4 py-3 text-right min-w-[125px]">Laba Kotor (Rp)</th>
                                <th className="px-4 py-3 text-center min-w-[90px]">Margin (%)</th>
                                <th className="px-4 py-3 text-center min-w-[120px]">Status Keuntungan</th>
                                <th className="px-4 py-3 text-center min-w-[90px]">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-sans">
                            {reportData.orders.map((o) => (
                                <tr key={o.id} className="hover:bg-slate-800/30 transition-colors">
                                    <td className="px-4 py-3.5 font-mono font-semibold text-indigo-300 whitespace-nowrap">
                                        {o.siplah_order_id}
                                    </td>
                                    <td className="px-4 py-3.5 font-medium text-white max-w-[200px] truncate">
                                        {o.customer?.name}
                                    </td>
                                    <td className="px-4 py-3.5 text-slate-300 min-w-[200px] max-w-[240px]">
                                        <div className="flex items-center justify-between gap-2">
                                            <span
                                                className="truncate text-xs flex-1"
                                                title={o.items && o.items.length > 0
                                                    ? o.items.map((it) => it.product_name).join(', ')
                                                    : 'Pengadaan SIPLah'}
                                            >
                                                {o.items && o.items.length > 0
                                                    ? o.items.map((it) => it.product_name).join(', ')
                                                    : 'Pengadaan SIPLah'}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedDetailOrder(o)}
                                                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 hover:text-white px-2 py-1 text-[11px] font-medium border border-indigo-500/20 transition-all shadow-sm"
                                                title="Lihat Rincian Barang Lengkap"
                                            >
                                                <Eye className="w-3 h-3 text-indigo-400" />
                                                <span>Detail</span>
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-white whitespace-nowrap">
                                        {formatRp(o.total_bruto)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-rose-400 whitespace-nowrap">
                                        {formatRp(o.total_cost)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                                        {formatRp(o.gross_profit)}
                                    </td>
                                    <td className="px-4 py-3.5 text-center font-mono font-semibold text-white whitespace-nowrap">
                                        {o.margin_percentage}%
                                    </td>
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <span
                                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${o.margin_percentage >= 20
                                                    ? 'bg-emerald-500/15 text-emerald-300'
                                                    : o.margin_percentage >= 10
                                                        ? 'bg-sky-500/15 text-sky-300'
                                                        : 'bg-amber-500/15 text-amber-300'
                                                }`}
                                        >
                                            {o.margin_percentage >= 20
                                                ? 'Sangat Baik'
                                                : o.margin_percentage >= 10
                                                    ? 'Standar'
                                                    : 'Rendah'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1.5">
                                            <button
                                                onClick={() => setEditingOrder(o)}
                                                title="Edit Data Transaksi"
                                                className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all shadow-sm"
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(o)}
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
                onUpdated={() => {
                    setEditingOrder(null);
                }}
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
