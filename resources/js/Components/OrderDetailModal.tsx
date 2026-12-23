import React, { useState, useEffect } from 'react';
import { router } from '@inertiajs/react';
import {
    X,
    Package,
    School,
    Calendar,
    DollarSign,
    Layers,
    TrendingUp,
    Info,
    Pencil,
    Plus,
    Trash2,
    Save,
    RotateCcw,
    Search,
    AlertCircle,
    CheckCircle2
} from 'lucide-react';
import { OrderItem, Customer, PRODUCT_CATEGORIES } from '@/types';

interface OrderDetailModalProps {
    isOpen: boolean;
    onClose: () => void;
    order: {
        id?: number;
        siplah_order_id?: string;
        order_date?: string;
        school_name?: string;
        customer_id?: number;
        customer?: { id?: number; name: string; npwp?: string };
        status?: string;
        total_bruto?: number;
        total_cost?: number;
        gross_profit?: number;
        margin_percentage?: number;
        notes?: string | null;
        items?: OrderItem[];
    } | null;
    customers?: Customer[];
    initialEditMode?: boolean;
    onUpdated?: (updatedOrder: any) => void;
}

interface EditableItem {
    id?: number;
    product_name: string;
    category: string;
    qty: number;
    unit_price: number;
    cost_price: number;
}

export default function OrderDetailModal({
    isOpen,
    onClose,
    order,
    customers = [],
    initialEditMode = false,
    onUpdated,
}: OrderDetailModalProps) {
    if (!isOpen || !order) return null;

    // View vs Edit Mode state
    const [isEditing, setIsEditing] = useState(initialEditMode);
    const [itemFilter, setItemFilter] = useState('');

    // Edit form fields
    const [siplahOrderId, setSiplahOrderId] = useState('');
    const [orderDate, setOrderDate] = useState('');
    const [customerId, setCustomerId] = useState<number | string>('');
    const [status, setStatus] = useState('diproses');
    const [notes, setNotes] = useState('');
    const [editItems, setEditItems] = useState<EditableItem[]>([]);
    const [manualBruto, setManualBruto] = useState<number>(0);
    const [manualCost, setManualCost] = useState<number>(0);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    // Initialize state when order changes
    useEffect(() => {
        if (order) {
            setIsEditing(initialEditMode);
            setItemFilter('');
            setErrorMessage('');
            setSuccessMessage('');

            setSiplahOrderId(order.siplah_order_id || '');

            // Clean date to YYYY-MM-DD
            const rawDate = order.order_date ? String(order.order_date).split('T')[0] : '';
            setOrderDate(rawDate);

            setCustomerId(order.customer_id || order.customer?.id || '');
            setStatus(order.status || 'diproses');
            setNotes(order.notes || '');

            const currentItems: EditableItem[] = (order.items || []).map((it) => ({
                id: it.id,
                product_name: it.product_name || '',
                category: it.category || 'Alat Tulis Kantor',
                qty: Number(it.qty) || 1,
                unit_price: Number(it.unit_price) || 0,
                cost_price: Number(it.cost_price) || 0,
            }));

            setEditItems(currentItems);
            setManualBruto(Number(order.total_bruto || 0));
            setManualCost(Number(order.total_cost || 0));
        }
    }, [order, isOpen, initialEditMode]);

    const formatRp = (val: number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(val || 0);
    };

    const formatDateIndo = (dateStr?: string) => {
        if (!dateStr) return '-';
        const cleaned = String(dateStr).split('T')[0];
        try {
            const d = new Date(cleaned);
            if (isNaN(d.getTime())) return cleaned;
            return new Intl.DateTimeFormat('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            }).format(d);
        } catch {
            return cleaned;
        }
    };

    // Calculate totals for Edit Mode
    const hasItemsInEdit = editItems.length > 0;
    const calcTotalQty = hasItemsInEdit
        ? editItems.reduce((acc, it) => acc + (Number(it.qty) || 0), 0)
        : 1;

    const calcBruto = hasItemsInEdit
        ? editItems.reduce((acc, it) => acc + (Number(it.qty) * Number(it.unit_price) || 0), 0)
        : Number(manualBruto || 0);

    const calcCost = hasItemsInEdit
        ? editItems.reduce((acc, it) => acc + (Number(it.qty) * Number(it.cost_price) || 0), 0)
        : Number(manualCost || 0);

    const calcProfit = calcBruto - calcCost;
    const calcMarginPct = calcBruto > 0 ? ((calcProfit / calcBruto) * 100).toFixed(1) : '0';

    // View mode calculations
    const viewItems = order.items || [];
    const filteredViewItems = itemFilter.trim()
        ? viewItems.filter((it) =>
              (it.product_name || '').toLowerCase().includes(itemFilter.toLowerCase()) ||
              (it.category || '').toLowerCase().includes(itemFilter.toLowerCase())
          )
        : viewItems;

    const viewTotalQty = viewItems.reduce((acc, it) => acc + (Number(it.qty) || 0), 0);
    const viewSumBruto = viewItems.length > 0
        ? viewItems.reduce((acc, it) => acc + (Number(it.subtotal_bruto) || (Number(it.qty) * Number(it.unit_price)) || 0), 0)
        : Number(order.total_bruto || 0);
    const viewSumCost = viewItems.length > 0
        ? viewItems.reduce((acc, it) => acc + (Number(it.subtotal_cost) || (Number(it.qty) * Number(it.cost_price)) || 0), 0)
        : Number(order.total_cost || 0);
    const viewSumProfit = viewSumBruto - viewSumCost;

    const schoolName =
        order.school_name ||
        order.customer?.name ||
        (customers.find((c) => String(c.id) === String(customerId))?.name) ||
        'Sekolah Mitra SIPLah';

    // Edit Item handlers
    const handleAddItem = () => {
        setEditItems((prev) => [
            ...prev,
            {
                product_name: '',
                category: 'Alat Tulis Kantor',
                qty: 1,
                unit_price: 0,
                cost_price: 0,
            },
        ]);
    };

    const handleUpdateItem = (index: number, field: keyof EditableItem, value: any) => {
        setEditItems((prev) => {
            const next = [...prev];
            next[index] = { ...next[index], [field]: value };
            return next;
        });
    };

    const handleRemoveItem = (index: number) => {
        setEditItems((prev) => prev.filter((_, idx) => idx !== index));
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        if (!order.id) return;

        setIsSubmitting(true);
        setErrorMessage('');
        setSuccessMessage('');

        const payload: Record<string, any> = {
            siplah_order_id: siplahOrderId,
            order_date: orderDate,
            customer_id: customerId ? Number(customerId) : undefined,
            status,
            notes,
            total_bruto: calcBruto,
            total_cost: calcCost,
        };

        if (editItems.length > 0) {
            payload.items = editItems.map((it) => ({
                id: it.id,
                product_name: it.product_name.trim() || 'Komoditas SIPLah',
                category: it.category || 'Alat Tulis Kantor',
                qty: Math.max(1, Number(it.qty) || 1),
                unit_price: Math.max(0, Number(it.unit_price) || 0),
                cost_price: Math.max(0, Number(it.cost_price) || 0),
            }));
        }

        router.put(`/orders/${order.id}`, payload, {
            preserveScroll: true,
            onSuccess: () => {
                setIsSubmitting(false);
                setSuccessMessage('Data transaksi dan rincian barang berhasil diperbarui!');
                // Update local order object so the view updates immediately
                if (order) {
                    order.siplah_order_id = siplahOrderId;
                    order.order_date = orderDate;
                    order.status = status;
                    order.notes = notes;
                    order.total_bruto = calcBruto;
                    order.total_cost = calcCost;
                    order.gross_profit = calcProfit;
                    order.margin_percentage = Number(calcMarginPct);
                    if (payload.items) {
                        const updatedItems = payload.items.map((it: any, idx: number) => ({
                            ...it,
                            subtotal_bruto: it.qty * it.unit_price,
                            subtotal_cost: it.qty * it.cost_price,
                            gross_profit: (it.qty * it.unit_price) - (it.qty * it.cost_price),
                            id: it.id || idx + 1,
                            order_id: order.id!,
                        }));
                        order.items = updatedItems;
                        setEditItems(updatedItems);
                    }
                    if (customerId && customers.length > 0) {
                        const matchedCust = customers.find((c) => String(c.id) === String(customerId));
                        if (matchedCust) {
                            order.customer = { name: matchedCust.name, npwp: matchedCust.npwp };
                        }
                    }
                }
                onUpdated?.(order);
                setTimeout(() => {
                    setIsEditing(false);
                    setSuccessMessage('');
                    if (initialEditMode) {
                        onClose();
                    }
                }, 800);
            },
            onError: (errs) => {
                setIsSubmitting(false);
                const firstErr = Object.values(errs)[0];
                setErrorMessage(typeof firstErr === 'string' ? firstErr : 'Gagal menyimpan perubahan transaksi.');
            },
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
            <div className="relative w-full max-w-5xl rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
                
                {/* Modal Header */}
                <div className="flex items-start justify-between p-4 sm:p-6 border-b border-slate-800 bg-slate-950/70">
                    <div className="flex items-start gap-3.5">
                        <div className={`p-3 rounded-2xl border shrink-0 ${
                            isEditing
                                ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                                : 'bg-indigo-500/15 border-indigo-500/25 text-indigo-400'
                        }`}>
                            {isEditing ? <Pencil className="w-5 h-5" /> : <Package className="w-5 h-5" />}
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h3 className="text-base sm:text-lg font-bold text-white font-mono">
                                    {isEditing ? (
                                        <span>Edit Transaksi: {order.siplah_order_id || `#${order.id}`}</span>
                                    ) : (
                                        <span>{order.siplah_order_id || `ID #${order.id}`}</span>
                                    )}
                                </h3>
                                {!isEditing && (
                                    <span
                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                            order.status === 'selesai'
                                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                                : order.status === 'menunggu_pencairan'
                                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                                : order.status === 'dibatalkan'
                                                ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                                : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30'
                                        }`}
                                    >
                                        {order.status === 'selesai'
                                            ? 'Cair'
                                            : order.status === 'menunggu_pencairan'
                                            ? 'Menunggu Cair'
                                            : order.status === 'dibatalkan'
                                            ? 'Dibatalkan'
                                            : 'Diproses'}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 mt-1">
                                <span className="flex items-center gap-1.5 text-slate-300">
                                    <School className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <strong className="font-medium text-white">{schoolName}</strong>
                                </span>
                                <span className="flex items-center gap-1.5 font-mono text-slate-400">
                                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                                    {formatDateIndo(order.order_date)}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {!isEditing ? (
                            <button
                                type="button"
                                onClick={() => setIsEditing(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/30 text-indigo-300 hover:text-white text-xs font-semibold transition-all shadow-sm"
                                title="Edit Data & Rincian Barang"
                            >
                                <Pencil className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Edit Transaksi</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    setIsEditing(false);
                                    setErrorMessage('');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-medium transition-all"
                                title="Batal Edit"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Lihat Rincian</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                            title="Tutup Modal"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Notifications in Modal */}
                {errorMessage && (
                    <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2.5 animate-in fade-in">
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>{errorMessage}</span>
                    </div>
                )}
                {successMessage && (
                    <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2.5 animate-in fade-in">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{successMessage}</span>
                    </div>
                )}

                {/* Quick KPI Summary Mini Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 sm:px-6 bg-slate-900/90 border-b border-slate-800 text-xs">
                    <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                        <span className="text-slate-400 block text-[11px]">Total Item / Qty</span>
                        <span className="font-bold text-sm sm:text-base text-white font-mono mt-0.5 block truncate">
                            {isEditing ? editItems.length : viewItems.length} Barang{' '}
                            <span className="text-xs text-indigo-400 font-sans font-normal">
                                ({isEditing ? calcTotalQty : viewTotalQty} unit)
                            </span>
                        </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                        <span className="text-slate-400 block text-[11px]">Nilai Jual Bruto</span>
                        <span className="font-bold text-sm sm:text-base text-white font-mono mt-0.5 block truncate">
                            {formatRp(isEditing ? calcBruto : viewSumBruto)}
                        </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                        <span className="text-slate-400 block text-[11px]">Belanja Modal (HPP)</span>
                        <span className="font-bold text-sm sm:text-base text-rose-400 font-mono mt-0.5 block truncate">
                            {formatRp(isEditing ? calcCost : viewSumCost)}
                        </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                        <span className="text-slate-400 block text-[11px]">Laba Kotor Pesanan</span>
                        <span className="font-bold text-sm sm:text-base text-emerald-400 font-mono mt-0.5 block truncate">
                            {formatRp(isEditing ? calcProfit : viewSumProfit)}{' '}
                            <span className="text-[10px] text-slate-400 font-sans font-normal">
                                ({isEditing ? calcMarginPct : (order.margin_percentage || 0)}%)
                            </span>
                        </span>
                    </div>
                </div>

                {/* MODAL CONTENT: VIEW MODE vs EDIT MODE */}
                {!isEditing ? (
                    /* ==================== VIEW MODE ==================== */
                    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                                    <Info className="w-3.5 h-3.5 text-indigo-400" />
                                    Daftar Rincian Komoditas / Barang
                                </h4>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                    {viewItems.length} rincian produk tercatat pada pesanan ini
                                </p>
                            </div>

                            {/* Search inside items table */}
                            {viewItems.length > 2 && (
                                <div className="relative w-full sm:w-64">
                                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                                    <input
                                        type="text"
                                        value={itemFilter}
                                        onChange={(e) => setItemFilter(e.target.value)}
                                        placeholder="Cari komoditas barang..."
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
                                    />
                                    {itemFilter && (
                                        <button
                                            type="button"
                                            onClick={() => setItemFilter('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                        {viewItems.length > 0 ? (
                            <div className="rounded-2xl border border-slate-800 bg-slate-950/50 overflow-hidden shadow-inner">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-900/60">
                                            <tr>
                                                <th className="px-4 py-3 text-center w-12">No</th>
                                                <th className="px-4 py-3 min-w-[200px]">Nama Produk / Barang</th>
                                                <th className="px-4 py-3 min-w-[100px]">Kategori</th>
                                                <th className="px-4 py-3 text-center min-w-[70px]">Qty</th>
                                                <th className="px-4 py-3 text-right min-w-[125px] whitespace-nowrap">Harga Jual (Rp)</th>
                                                <th className="px-4 py-3 text-right min-w-[125px] whitespace-nowrap">Modal / HPP (Rp)</th>
                                                <th className="px-4 py-3 text-right min-w-[130px] whitespace-nowrap">Subtotal Bruto</th>
                                                <th className="px-4 py-3 text-right min-w-[125px] whitespace-nowrap">Laba Kotor</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-800/60 font-sans">
                                            {filteredViewItems.map((item, idx) => {
                                                const itemBruto =
                                                    Number(item.subtotal_bruto) ||
                                                    (Number(item.qty) * Number(item.unit_price)) ||
                                                    0;
                                                const itemCost =
                                                    Number(item.subtotal_cost) ||
                                                    (Number(item.qty) * Number(item.cost_price)) ||
                                                    0;
                                                const itemProfit = itemBruto - itemCost;

                                                return (
                                                    <tr key={item.id || idx} className="hover:bg-slate-800/30 transition-colors">
                                                        <td className="px-4 py-3 text-center text-slate-500 font-mono">
                                                            {idx + 1}
                                                        </td>
                                                        <td className="px-4 py-3 font-medium text-white">
                                                            <span>{item.product_name}</span>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-800 text-indigo-300 border border-slate-700">
                                                                {item.category || 'Alat Tulis Kantor'}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3 text-center font-mono font-bold text-white whitespace-nowrap">
                                                            {item.qty}
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-mono text-slate-300 whitespace-nowrap">
                                                            {formatRp(item.unit_price)}
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-mono text-rose-300 whitespace-nowrap">
                                                            {formatRp(item.cost_price)}
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-mono font-semibold text-white whitespace-nowrap">
                                                            {formatRp(itemBruto)}
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                                                            {formatRp(itemProfit)}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                        <tfoot className="border-t border-slate-800 bg-slate-900/80 font-semibold text-white">
                                            <tr>
                                                <td colSpan={3} className="px-4 py-3 text-right font-bold text-slate-300">
                                                    Total Keseluruhan:
                                                </td>
                                                <td className="px-4 py-3 text-center font-mono font-extrabold text-indigo-300 whitespace-nowrap">
                                                    {viewTotalQty}
                                                </td>
                                                <td colSpan={2} className="px-4 py-3 text-slate-400 text-right"></td>
                                                <td className="px-4 py-3 text-right font-mono font-bold text-white whitespace-nowrap">
                                                    {formatRp(viewSumBruto)}
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono font-extrabold text-emerald-400 whitespace-nowrap">
                                                    {formatRp(viewSumProfit)}
                                                </td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-slate-800/80 bg-slate-950/40 p-8 text-center space-y-3">
                                <Package className="w-10 h-10 text-slate-600 mx-auto" />
                                <h5 className="font-semibold text-slate-200 text-sm">Tidak Ada Rincian Barang Individual</h5>
                                <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                                    Pesanan ini tercatat secara global sebagai satu paket transaksi pengadaan barang SIPLah dengan nilai bruto sebesar <span className="font-mono text-white font-semibold">{formatRp(Number(order.total_bruto || 0))}</span> dan belanja modal sebesar <span className="font-mono text-rose-300 font-semibold">{formatRp(Number(order.total_cost || 0))}</span>.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(true)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shadow-md shadow-indigo-600/20"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Tambah / Input Rincian Komoditas Sekarang</span>
                                </button>
                            </div>
                        )}

                        {order.notes && (
                            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs">
                                <span className="text-slate-400 font-medium block mb-1">Catatan Transaksi:</span>
                                <p className="text-slate-300 leading-relaxed">{order.notes}</p>
                            </div>
                        )}
                    </div>
                ) : (
                    /* ==================== EDIT MODE ==================== */
                    <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                        {/* Order Metadata Grid */}
                        <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-4">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                                <Info className="w-3.5 h-3.5" />
                                Informasi Utama Pesanan & Rekanan
                            </h4>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                {/* Nomor Pesanan SIPLah */}
                                <div>
                                    <label className="block text-slate-300 mb-1 font-medium">
                                        No. Pesanan SIPLah
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={siplahOrderId}
                                        onChange={(e) => setSiplahOrderId(e.target.value)}
                                        placeholder="SIP-202609-0111"
                                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-indigo-500"
                                    />
                                </div>

                                {/* Tanggal Transaksi */}
                                <div>
                                    <label className="block text-slate-300 mb-1 font-medium flex items-center gap-1">
                                        <Calendar className="w-3 h-3 text-indigo-400" />
                                        <span>Tanggal Transaksi</span>
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={orderDate}
                                        onChange={(e) => setOrderDate(e.target.value)}
                                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-indigo-500"
                                    />
                                </div>

                                {/* Status Pesanan */}
                                <div>
                                    <label className="block text-slate-300 mb-1 font-medium">
                                        Status Transaksi
                                    </label>
                                    <select
                                        value={status}
                                        onChange={(e) => setStatus(e.target.value)}
                                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                                    >
                                        <option value="diproses">Sedang Diproses</option>
                                        <option value="menunggu_pencairan">Menunggu Pencairan</option>
                                        <option value="selesai">Selesai / Cair</option>
                                        <option value="dibatalkan">Dibatalkan</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                {/* Sekolah Pembeli / Customer */}
                                <div>
                                    <label className="block text-slate-300 mb-1 font-medium flex items-center gap-1">
                                        <School className="w-3 h-3 text-indigo-400" />
                                        <span>Sekolah Pembeli (Mitra SIPLah)</span>
                                    </label>
                                    {customers.length > 0 ? (
                                        <select
                                            value={customerId}
                                            onChange={(e) => setCustomerId(e.target.value)}
                                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                                        >
                                            <option value="">Pilih Sekolah...</option>
                                            {customers.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.name} {c.npsn ? `(${c.npsn})` : ''}
                                                </option>
                                            ))}
                                        </select>
                                    ) : (
                                        <input
                                            type="text"
                                            readOnly
                                            value={schoolName}
                                            className="w-full bg-slate-900/60 border border-slate-800 rounded-xl px-3 py-2 text-slate-400 cursor-not-allowed"
                                        />
                                    )}
                                </div>

                                {/* Catatan Transaksi */}
                                <div>
                                    <label className="block text-slate-300 mb-1 font-medium">
                                        Catatan / Keterangan Transaksi
                                    </label>
                                    <input
                                        type="text"
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        placeholder="Sumber dana BOS, no rekening, atau info lainnya..."
                                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Editable Rincian Barang Table */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                                        <Package className="w-3.5 h-3.5 text-indigo-400" />
                                        Rincian Komoditas / Barang Pesanan
                                    </h4>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                        Subtotal dan laba kotor dihitung otomatis secara langsung
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleAddItem}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shadow-md shadow-indigo-600/20"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Tambah Barang</span>
                                </button>
                            </div>

                            {editItems.length > 0 ? (
                                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 overflow-hidden shadow-inner">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs">
                                            <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-900/80">
                                                <tr>
                                                    <th className="px-3 py-2.5 text-center w-10">No</th>
                                                    <th className="px-3 py-2.5 min-w-[220px]">Nama Produk / Barang</th>
                                                    <th className="px-3 py-2.5 min-w-[110px]">Kategori</th>
                                                    <th className="px-3 py-2.5 text-center min-w-[70px]">Qty</th>
                                                    <th className="px-3 py-2.5 text-right min-w-[130px]">Harga Jual (Rp)</th>
                                                    <th className="px-3 py-2.5 text-right min-w-[130px]">Modal HPP (Rp)</th>
                                                    <th className="px-3 py-2.5 text-right min-w-[125px]">Subtotal Bruto</th>
                                                    <th className="px-3 py-2.5 text-center w-12">Aksi</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-800/60">
                                                {editItems.map((item, idx) => {
                                                    const subBruto = (Number(item.qty) || 0) * (Number(item.unit_price) || 0);

                                                    return (
                                                        <tr key={idx} className="hover:bg-slate-800/30">
                                                            <td className="px-3 py-2 text-center text-slate-400 font-mono">
                                                                {idx + 1}
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                <input
                                                                    type="text"
                                                                    required
                                                                    value={item.product_name}
                                                                    onChange={(e) => handleUpdateItem(idx, 'product_name', e.target.value)}
                                                                    placeholder="Nama komoditas barang..."
                                                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                                                />
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                <select
                                                                    value={item.category}
                                                                    onChange={(e) => handleUpdateItem(idx, 'category', e.target.value)}
                                                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                                                >
                                                                    {PRODUCT_CATEGORIES.map((cat) => (
                                                                        <option key={cat} value={cat}>
                                                                            {cat}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                <input
                                                                    type="number"
                                                                    min="1"
                                                                    required
                                                                    value={item.qty}
                                                                    onChange={(e) => handleUpdateItem(idx, 'qty', Math.max(1, parseInt(e.target.value) || 1))}
                                                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-center font-mono font-bold text-white text-xs focus:outline-none focus:border-indigo-500"
                                                                />
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    step="any"
                                                                    required
                                                                    value={item.unit_price}
                                                                    onChange={(e) => handleUpdateItem(idx, 'unit_price', parseFloat(e.target.value) || 0)}
                                                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-right font-mono text-white text-xs focus:outline-none focus:border-indigo-500"
                                                                />
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    step="any"
                                                                    required
                                                                    value={item.cost_price}
                                                                    onChange={(e) => handleUpdateItem(idx, 'cost_price', parseFloat(e.target.value) || 0)}
                                                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-right font-mono text-rose-300 text-xs focus:outline-none focus:border-indigo-500"
                                                                />
                                                            </td>
                                                            <td className="px-3 py-2 text-right font-mono font-semibold text-white whitespace-nowrap">
                                                                {formatRp(subBruto)}
                                                            </td>
                                                            <td className="px-3 py-2 text-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRemoveItem(idx)}
                                                                    className="p-1 rounded-lg text-rose-400 hover:text-rose-200 hover:bg-rose-500/20 transition"
                                                                    title="Hapus baris barang"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot className="border-t border-slate-800 bg-slate-900/90 font-semibold text-white">
                                                <tr>
                                                    <td colSpan={3} className="px-3 py-2.5 text-right text-slate-300 font-bold">
                                                        Total Dihitung:
                                                    </td>
                                                    <td className="px-3 py-2.5 text-center font-mono font-extrabold text-indigo-300">
                                                        {calcTotalQty}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-right font-mono text-slate-400"></td>
                                                    <td className="px-3 py-2.5 text-right font-mono text-rose-300 font-bold">
                                                        {formatRp(calcCost)}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-right font-mono font-extrabold text-white">
                                                        {formatRp(calcBruto)}
                                                    </td>
                                                    <td></td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </div>
                            ) : (
                                <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950/50 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs text-slate-400">
                                            Tidak ada rincian barang individual. Anda dapat mengisi nilai transaksi global di bawah:
                                        </span>
                                        <button
                                            type="button"
                                            onClick={handleAddItem}
                                            className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 underline"
                                        >
                                            + Tambah Barang Rincian
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-medium text-slate-300 mb-1">
                                                Total Penjualan Bruto (Rp)
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="any"
                                                required
                                                value={manualBruto}
                                                onChange={(e) => setManualBruto(parseFloat(e.target.value) || 0)}
                                                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono text-white text-xs focus:outline-none focus:border-indigo-500"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-slate-300 mb-1">
                                                Total Belanja Modal / HPP (Rp)
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="any"
                                                required
                                                value={manualCost}
                                                onChange={(e) => setManualCost(parseFloat(e.target.value) || 0)}
                                                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-mono text-rose-300 text-xs focus:outline-none focus:border-indigo-500"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Submit Button Triggered inside form */}
                        <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsEditing(false);
                                    setErrorMessage('');
                                }}
                                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-lg shadow-indigo-600/25 disabled:opacity-50"
                            >
                                <Save className="w-4 h-4" />
                                <span>{isSubmitting ? 'Menyimpan Perubahan...' : 'Simpan Perubahan'}</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* Modal Footer in View Mode */}
                {!isEditing && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 sm:px-6 border-t border-slate-800 bg-slate-950/80">
                        <span className="text-[11px] text-slate-400">
                            Data diambil dari sistem sinkronisasi SIPLah CV Tihani Mafaza
                        </span>
                        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                            <button
                                type="button"
                                onClick={() => setIsEditing(true)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-600/20 px-4 py-2 text-xs font-semibold text-indigo-300 hover:bg-indigo-600 hover:text-white transition-all shadow-sm"
                            >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit Transaksi</span>
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-all shadow-sm"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
}
