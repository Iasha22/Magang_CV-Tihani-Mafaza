import React, { useState } from 'react';
import AppLayout from '@/Layouts/AppLayout';
import {
    TrendingUp,
    FileSpreadsheet,
    FileText,
    Calendar,
    School,
    Layers,
    Filter,
    ArrowUpRight,
    Coins,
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

interface SalesReportProps {
    reportData: {
        summary: {
            total_orders: number;
            total_revenue: number;
            total_cost: number;
            avg_order_value: number;
        };
        orders: Order[];
    };
    customers: Customer[];
    filters: {
        search?: string;
        start_date?: string;
        end_date?: string;
        customer_id?: string;
        category?: string;
    };
}

export default function SalesReport({ reportData, customers, filters }: SalesReportProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [customerId, setCustomerId] = useState(filters.customer_id || '');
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
        router.get('/reports/sales', {
            search: search || undefined,
            start_date: startDate || undefined,
            end_date: endDate || undefined,
            customer_id: customerId || undefined,
            category: category || undefined,
        }, { preserveState: true });
    };

    const getExportUrl = (format: 'excel' | 'pdf') => {
        const params = new URLSearchParams({
            type: 'sales',
            search: search,
            start_date: startDate,
            end_date: endDate,
            customer_id: customerId,
            category: category,
        });
        return `/reports/export/${format}?${params.toString()}`;
    };

    return (
        <AppLayout
            title="Laporan Penjualan Pengadaan SIPLah"
            subtitle="Rekapitulasi omset penjualan barang ke sekolah mitra CV Tihani Mafaza"
        >
            {/* Filter Bar */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 backdrop-blur-xl">
                <form onSubmit={handleFilter} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
                    <div className="sm:col-span-2 lg:col-span-2">
                        <label className="block text-slate-400 mb-1">Cari Pesanan / Komoditas</label>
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
                        <label className="block text-slate-400 mb-1">Sekolah</label>
                        <select
                            value={customerId}
                            onChange={(e) => setCustomerId(e.target.value)}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                        >
                            <option value="">Semua Sekolah</option>
                            {customers.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Kategori</label>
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
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Total Pesanan</span>
                    <span className="text-2xl font-bold font-mono text-white mt-1 block">
                        {reportData.summary.total_orders}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">Transaksi SIPLah</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Total Penjualan Bruto</span>
                    <span className="text-2xl font-bold font-mono text-indigo-400 mt-1 block">
                        {formatRp(reportData.summary.total_revenue)}
                    </span>
                    <span className="text-[11px] text-emerald-400 mt-1 block">Omset Tercatat</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Total HPP / Modal</span>
                    <span className="text-2xl font-bold font-mono text-rose-400 mt-1 block">
                        {formatRp(reportData.summary.total_cost)}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">Belanja Modal</span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Rata-rata per Pesanan</span>
                    <span className="text-2xl font-bold font-mono text-white mt-1 block">
                        {formatRp(reportData.summary.avg_order_value)}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">Nilai Transaksi Rata-rata</span>
                </div>
            </div>

            {/* Sales Table Card */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur-xl space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-800">
                    <div>
                        <h3 className="text-base font-bold text-white">Rincian Buku Penjualan</h3>
                        <p className="text-xs text-slate-400">Daftar transaksi pengadaan belanja dana BOS</p>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <a
                            href={getExportUrl('excel')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-slate-700 transition-all"
                        >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Export Excel</span>
                        </a>
                        <a
                            href={getExportUrl('pdf')}
                            target="_blank"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-slate-700 transition-all"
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
                                <th className="px-4 py-3 text-center min-w-[50px]">No</th>
                                <th className="px-4 py-3 min-w-[130px]">No Pesanan</th>
                                <th className="px-4 py-3 min-w-[110px]">Tanggal</th>
                                <th className="px-4 py-3 min-w-[180px]">Sekolah Pembeli</th>
                                <th className="px-4 py-3 min-w-[200px]">Rincian Barang</th>
                                <th className="px-4 py-3 text-right min-w-[125px]">Nilai Bruto</th>
                                <th className="px-4 py-3 text-right min-w-[125px]">Belanja Modal</th>
                                <th className="px-4 py-3 text-right min-w-[125px]">Laba Kotor</th>
                                <th className="px-4 py-3 text-center min-w-[90px]">Margin</th>
                                <th className="px-4 py-3 text-center min-w-[100px]">Status</th>
                                <th className="px-4 py-3 text-center min-w-[90px]">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-sans">
                            {reportData.orders.map((order, idx) => (
                                <tr key={order.id} className="hover:bg-slate-800/30 transition-colors">
                                    <td className="px-4 py-3.5 text-center text-slate-400 font-mono">{idx + 1}</td>
                                    <td className="px-4 py-3.5 font-mono font-semibold text-indigo-300 whitespace-nowrap">
                                        {order.siplah_order_id}
                                    </td>
                                    <td className="px-4 py-3.5 text-slate-300 font-mono whitespace-nowrap">
                                        {order.order_date as string}
                                    </td>
                                    <td className="px-4 py-3.5 font-medium text-white max-w-[180px] truncate">
                                        {order.customer?.name}
                                    </td>
                                    <td className="px-4 py-3.5 text-slate-300 min-w-[220px] max-w-[260px]">
                                        <div className="flex items-center justify-between gap-2">
                                            <span
                                                className="truncate text-xs flex-1"
                                                title={order.items && order.items.length > 0
                                                    ? order.items.map((it) => it.product_name).join(', ')
                                                    : 'Pengadaan SIPLah'}
                                            >
                                                {order.items && order.items.length > 0
                                                    ? order.items.map((it) => it.product_name).join(', ')
                                                    : 'Pengadaan SIPLah'}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedDetailOrder(order)}
                                                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 hover:text-white px-2 py-1 text-[11px] font-medium border border-indigo-500/20 transition-all shadow-sm"
                                                title="Lihat Rincian Barang Lengkap"
                                            >
                                                <Eye className="w-3 h-3 text-indigo-400" />
                                                <span>Detail</span>
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono font-bold text-white whitespace-nowrap">
                                        {formatRp(order.total_bruto)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-rose-400 whitespace-nowrap">
                                        {formatRp(order.total_cost)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-emerald-400 whitespace-nowrap">
                                        {formatRp(order.gross_profit)}
                                    </td>
                                    <td className="px-4 py-3.5 text-center font-mono text-slate-300 whitespace-nowrap">
                                        {order.margin_percentage}%
                                    </td>
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <span
                                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${order.status === 'selesai'
                                                    ? 'bg-emerald-500/15 text-emerald-300'
                                                    : 'bg-amber-500/15 text-amber-300'
                                                }`}
                                        >
                                            {order.status === 'selesai' ? 'Cair' : 'Pending'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1.5">
                                            <button
                                                onClick={() => setEditingOrder(order)}
                                                title="Edit Transaksi Pesanan"
                                                className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all shadow-sm"
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(order)}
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
