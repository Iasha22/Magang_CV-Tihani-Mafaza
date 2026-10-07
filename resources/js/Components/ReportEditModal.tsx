import React from 'react';
import OrderDetailModal from '@/Components/OrderDetailModal';
import { Customer } from '@/types';

interface ReportEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    order: any;
    customers?: Customer[];
    onUpdated?: (updatedOrder: any) => void;
}

export default function ReportEditModal({
    isOpen,
    onClose,
    order,
    customers,
    onUpdated,
}: ReportEditModalProps) {
    if (!isOpen || !order) return null;

    return (
        <OrderDetailModal
            isOpen={isOpen}
            onClose={onClose}
            order={order}
            customers={customers}
            initialEditMode={true}
            onUpdated={onUpdated}
        />
    );
}
