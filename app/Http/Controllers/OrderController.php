<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\Order;
use App\Models\PaymentDisbursement;
use App\Services\TaxCalculationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class OrderController extends Controller
{
    public function __construct(
        protected TaxCalculationService $taxService
    ) {}

    public function index(Request $request): Response
    {
        $query = Order::with(['customer', 'items', 'transaction', 'disbursement']);

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('siplah_order_id', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('items', fn ($it) => $it->where('product_name', 'like', "%{$search}%"));
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('customer_id')) {
            $query->where('customer_id', $request->input('customer_id'));
        }

        $orders = $query->orderBy('order_date', 'desc')->paginate(15)->withQueryString();
        $customers = Customer::orderBy('name')->get(['id', 'name']);

        return Inertia::render('Orders/Index', [
            'orders' => $orders,
            'customers' => $customers,
            'filters' => $request->only(['search', 'status', 'customer_id']),
        ]);
    }

    public function update(Request $request, Order $order): RedirectResponse
    {
        $validated = $request->validate([
            'siplah_order_id' => ['nullable', 'string', 'max:100', 'unique:orders,siplah_order_id,'.$order->id],
            'customer_id' => ['nullable', 'exists:customers,id'],
            'order_date' => ['required', 'date'],
            'status' => ['required', 'string', 'in:diproses,menunggu_pencairan,selesai,dibatalkan'],
            'total_bruto' => ['required', 'numeric', 'min:0'],
            'total_cost' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string'],
            'items' => ['nullable', 'array'],
            'items.*.id' => ['nullable', 'integer'],
            'items.*.product_name' => ['required_with:items', 'string', 'max:255'],
            'items.*.category' => ['nullable', 'string', 'max:100'],
            'items.*.qty' => ['required_with:items', 'numeric', 'min:1'],
            'items.*.unit_price' => ['required_with:items', 'numeric', 'min:0'],
            'items.*.cost_price' => ['required_with:items', 'numeric', 'min:0'],
        ]);

        $hasItems = ! empty($validated['items']) && is_array($validated['items']);

        if ($hasItems) {
            $bruto = 0.0;
            $cost = 0.0;
            foreach ($validated['items'] as $item) {
                $q = max(1, (int) $item['qty']);
                $bruto += $q * (float) $item['unit_price'];
                $cost += $q * (float) $item['cost_price'];
            }
        } else {
            $bruto = (float) $validated['total_bruto'];
            $cost = (float) $validated['total_cost'];
        }

        $grossProfit = $bruto - $cost;
        $marginPct = $bruto > 0 ? round(($grossProfit / $bruto) * 100, 2) : 0;

        DB::transaction(function () use ($order, $validated, $hasItems, $bruto, $cost, $grossProfit, $marginPct) {
            $updateData = [
                'order_date' => $validated['order_date'],
                'status' => $validated['status'],
                'total_bruto' => $bruto,
                'total_cost' => $cost,
                'gross_profit' => $grossProfit,
                'margin_percentage' => $marginPct,
                'notes' => $validated['notes'] ?? null,
            ];

            if (! empty($validated['siplah_order_id'])) {
                $updateData['siplah_order_id'] = $validated['siplah_order_id'];
            }

            if (! empty($validated['customer_id'])) {
                $updateData['customer_id'] = $validated['customer_id'];
            }

            $order->update($updateData);

            if ($hasItems) {
                $keepItemIds = [];
                foreach ($validated['items'] as $itemData) {
                    $qty = max(1, (int) $itemData['qty']);
                    $unitPrice = (float) $itemData['unit_price'];
                    $costPrice = (float) $itemData['cost_price'];
                    $itemBruto = $qty * $unitPrice;
                    $itemCost = $qty * $costPrice;
                    $itemProfit = $itemBruto - $itemCost;

                    if (! empty($itemData['id'])) {
                        $existingItem = $order->items()->find($itemData['id']);
                        if ($existingItem) {
                            $existingItem->update([
                                'product_name' => $itemData['product_name'],
                                'category' => $itemData['category'] ?? 'Alat Tulis Kantor',
                                'qty' => $qty,
                                'unit_price' => $unitPrice,
                                'cost_price' => $costPrice,
                                'subtotal_bruto' => $itemBruto,
                                'subtotal_cost' => $itemCost,
                                'gross_profit' => $itemProfit,
                            ]);
                            $keepItemIds[] = $existingItem->id;

                            if ($existingItem->product_id && ! empty($itemData['category'])) {
                                $existingItem->product?->update(['category' => $itemData['category']]);
                            }

                            continue;
                        }
                    }

                    $newItem = $order->items()->create([
                        'product_name' => $itemData['product_name'],
                        'category' => $itemData['category'] ?? 'Alat Tulis Kantor',
                        'qty' => $qty,
                        'unit_price' => $unitPrice,
                        'cost_price' => $costPrice,
                        'subtotal_bruto' => $itemBruto,
                        'subtotal_cost' => $itemCost,
                        'gross_profit' => $itemProfit,
                    ]);
                    $keepItemIds[] = $newItem->id;
                }

                $order->items()->whereNotIn('id', $keepItemIds)->delete();
            }

            if ($order->transaction) {
                $pph22 = $this->taxService->calculatePPh22($bruto);
                $ppn = $this->taxService->calculatePPN($bruto);
                $adminFee = (float) $order->transaction->admin_fee;
                $vaFee = (float) $order->transaction->va_fee;
                $netDisb = $this->taxService->calculateNetDisbursement($bruto, $pph22, $ppn, $adminFee, $vaFee);

                $order->transaction->update([
                    'bruto' => $bruto,
                    'tax_pph22' => $pph22,
                    'tax_ppn' => $ppn,
                    'net_disbursement' => $netDisb,
                ]);
            }

            if ($validated['status'] === 'selesai') {
                if ($order->disbursement) {
                    $order->disbursement->update(['status' => 'cair']);
                } else {
                    $netAmount = $order->transaction ? (float) $order->transaction->net_disbursement : $bruto;
                    PaymentDisbursement::create([
                        'order_id' => $order->id,
                        'disbursement_date' => $validated['order_date'],
                        'amount' => $netAmount,
                        'bank_name' => 'BJB (CV Tihani Mafaza)',
                        'reference_number' => 'CAIR-'.$order->siplah_order_id,
                        'status' => 'cair',
                        'notes' => 'Status otomatis disesuaikan saat transaksi ditandai selesai',
                    ]);
                }
            }
        });

        return back()->with('success', "Transaksi pesanan {$order->siplah_order_id} berhasil diperbarui.");
    }

    public function destroy(Order $order): RedirectResponse
    {
        $orderId = $order->siplah_order_id;

        DB::transaction(function () use ($order) {
            $order->items()->delete();
            $order->transaction()?->delete();
            $order->disbursement()?->delete();
            $order->delete();
        });

        return back()->with('success', "Transaksi pesanan {$orderId} berhasil dihapus.");
    }

    public function updateDisbursement(Request $request, Order $order)
    {
        $validated = $request->validate([
            'disbursement_date' => ['required', 'date'],
            'amount' => ['required', 'numeric', 'min:0'],
            'bank_name' => ['nullable', 'string'],
            'reference_number' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
        ]);

        PaymentDisbursement::updateOrCreate(
            ['order_id' => $order->id],
            [
                'disbursement_date' => $validated['disbursement_date'],
                'amount' => $validated['amount'],
                'bank_name' => $validated['bank_name'] ?? 'BJB',
                'reference_number' => $validated['reference_number'] ?? 'CAIR-'.$order->siplah_order_id,
                'status' => 'cair',
                'notes' => $validated['notes'],
            ]
        );

        $order->update([
            'disbursement_date' => $validated['disbursement_date'],
            'status' => 'selesai',
        ]);

        return back()->with('success', 'Status pencairan dana BOS berhasil dicatat!');
    }
}
