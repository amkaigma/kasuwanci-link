import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  MessageCircle,
  ShoppingCart,
  X,
  XCircle,
} from 'lucide-react';
import { updateOrderStatus } from '../../services/platformService';
import type { OrderStatus, StoreOrder } from '../../types/store';
import { buildWhatsAppUrl, formatNaira } from '../../utils/formatters';

interface OrdersTabProps {
  businessId: string;
  orders: StoreOrder[];
}

const STATUS_FILTERS: Array<{ key: 'all' | OrderStatus; label: string }> = [
  { key: 'all', label: 'All Orders' },
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  switch (status) {
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A5B13]">
          <Clock className="w-3.5 h-3.5" />
          Pending
        </span>
      );
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2E22]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Confirmed
        </span>
      );
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Completed
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9E3B2B]">
          <XCircle className="w-3.5 h-3.5" />
          Cancelled
        </span>
      );
  }
}

export function OrdersTab({ businessId, orders }: OrdersTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<StoreOrder | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const handleStatusUpdate = async (order: StoreOrder, nextStatus: OrderStatus) => {
    setStatusError('');
    setUpdatingStatus(true);
    try {
      await updateOrderStatus(businessId, order.orderId, nextStatus);
      setSelectedOrder((prev) =>
        prev && prev.orderId === order.orderId ? { ...prev, status: nextStatus } : prev
      );
    } catch (error) {
      setStatusError(error instanceof Error ? error.message : 'Could not update order status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2E22]">
          Customer Orders ({orders.length})
        </h2>
        <p className="mt-1 text-sm text-[#475950]">
          Track storefront orders placed by customers and update order statuses from pending to
          completed.
        </p>
      </div>

      {/* Status Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#EDE6D6] w-fit">
        {STATUS_FILTERS.map((tab) => {
          const count =
            tab.key === 'all'
              ? orders.length
              : orders.filter((o) => o.status === tab.key).length;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`min-h-9 px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                statusFilter === tab.key
                  ? 'bg-[#0F2E22] text-[#FAF7F0]'
                  : 'text-[#354B41] hover:text-[#0F2E22]'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Empty State vs Orders Table */}
      {orders.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white border border-[#0F2E22]/12 text-center">
          <ShoppingCart className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
          <h3 className="mt-4 font-display text-xl font-semibold text-[#0F2E22]">
            No storefront orders yet
          </h3>
          <p className="mt-2 text-sm text-[#475950] max-w-md mx-auto">
            Share your public storefront link with customers. When they place an order via WhatsApp
            checkout, it will appear right here for tracking.
          </p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-10 rounded-xl bg-white border border-[#0F2E22]/12 text-center text-sm text-[#475950]">
          No {statusFilter} orders found.
        </div>
      ) : (
        <div className="rounded-xl bg-white border border-[#0F2E22]/12 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#0F2E22]/10 bg-[#FAF7F0] text-xs font-semibold text-[#5E6E66]">
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Items</th>
                  <th className="py-3 px-4 text-right">Subtotal</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F2E22]/10 text-sm">
                {filteredOrders.map((order) => {
                  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0);
                  return (
                    <tr
                      key={order.orderId}
                      className="hover:bg-[#FAF7F0]/60 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono-num font-semibold text-[#0F2E22] whitespace-nowrap">
                        {order.orderNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#0F2E22]">{order.customerName}</div>
                        <div className="text-xs font-mono-num text-[#6B7A72]">
                          {order.customerPhone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 hidden sm:table-cell text-[#475950] font-mono-num">
                        {totalQty} item{totalQty === 1 ? '' : 's'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#0F2E22] whitespace-nowrap">
                        {formatNaira(order.subtotal)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setStatusError('');
                            setSelectedOrder(order);
                          }}
                          className="min-h-9 px-3 py-1.5 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/18 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2118]/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-white border border-[#0F2E22]/15 p-6 sm:p-7 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#0F2E22]/10">
              <div>
                <p className="font-mono-num text-xs font-semibold text-[#8A631D]">
                  {selectedOrder.orderNumber}
                </p>
                <h3 id="order-detail-title" className="mt-1 font-display text-2xl font-semibold text-[#0F2E22]">
                  Order Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="w-9 h-9 rounded-lg text-[#0F2E22] hover:bg-[#0F2E22]/5 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/10 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#5E6E66]">Status</span>
                <OrderStatusBadge status={selectedOrder.status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#5E6E66]">Payment</span>
                <span className="text-xs font-semibold text-[#8A631D]">
                  Unpaid · Confirm via WhatsApp
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#5E6E66]">Customer</span>
                <span className="font-semibold text-[#0F2E22]">{selectedOrder.customerName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#5E6E66]">Phone</span>
                <span className="font-mono-num text-[#0F2E22]">{selectedOrder.customerPhone}</span>
              </div>
              {selectedOrder.deliveryLocation && (
                <div className="flex items-start justify-between gap-4">
                  <span className="text-[#5E6E66] shrink-0">Delivery</span>
                  <span className="text-right text-[#0F2E22]">{selectedOrder.deliveryLocation}</span>
                </div>
              )}
              {selectedOrder.notes && (
                <div className="pt-2 border-t border-[#0F2E22]/10 text-xs text-[#475950]">
                  <span className="font-semibold text-[#0F2E22]">Note: </span>
                  {selectedOrder.notes}
                </div>
              )}
            </div>

            {/* Line Items */}
            <div>
              <h4 className="text-xs font-semibold text-[#0F2E22] uppercase tracking-wide mb-2.5">
                Items Ordered
              </h4>
              <ul className="divide-y divide-[#0F2E22]/10 border border-[#0F2E22]/10 rounded-xl px-4">
                {selectedOrder.items.map((item, idx) => (
                  <li key={`${item.productId}-${idx}`} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-medium text-[#0F2E22]">{item.name}</p>
                      <p className="text-xs text-[#6B7A72]">
                        {item.size ? `Option: ${item.size} · ` : ''}
                        {formatNaira(item.price)} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono-num font-semibold text-[#0F2E22]">
                      {formatNaira(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between px-1">
                <span className="text-sm font-medium text-[#475950]">Order Total</span>
                <span className="font-mono-num text-xl font-semibold text-[#0F2E22]">
                  {formatNaira(selectedOrder.subtotal)}
                </span>
              </div>
            </div>

            {statusError && (
              <div role="alert" className="p-3 rounded-lg bg-[#FDF2F0] border border-[#9E3B2B]/30 text-xs text-[#7A271A]">
                {statusError}
              </div>
            )}

            {/* Status Update Actions */}
            <div className="pt-4 border-t border-[#0F2E22]/10 space-y-3">
              {selectedOrder.status === 'pending' || selectedOrder.status === 'confirmed' ? (
                <>
                  <p className="text-xs font-semibold text-[#0F2E22] uppercase tracking-wide">
                    Update Order Status
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedOrder.status === 'pending' && (
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => void handleStatusUpdate(selectedOrder, 'confirmed')}
                        className="min-h-10 px-4 py-2 text-xs font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        Mark Confirmed
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusUpdate(selectedOrder, 'completed')}
                      className="min-h-10 px-4 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      Mark Completed
                    </button>
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusUpdate(selectedOrder, 'cancelled')}
                      className="min-h-10 px-4 py-2 text-xs font-semibold text-[#7A271A] bg-[#FDF2F0] hover:bg-[#F9E3DF] border border-[#9E3B2B]/25 rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      Cancel Order
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#5E6E66]">
                  This order is in a final <span className="font-semibold">{selectedOrder.status}</span>{' '}
                  state and cannot be modified further.
                </p>
              )}

              <a
                href={buildWhatsAppUrl(
                  selectedOrder.customerPhone,
                  `Hello ${selectedOrder.customerName}, regarding your order ${selectedOrder.orderNumber} (${formatNaira(selectedOrder.subtotal)}): `
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-11 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/20 rounded-lg"
              >
                <MessageCircle className="w-4 h-4 text-[#8A631D]" />
                Message Customer on WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
