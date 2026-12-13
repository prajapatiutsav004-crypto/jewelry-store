'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ORDER_STATUSES } from '@/lib/catalog';
import { formatDateIN, formatINR } from '@/lib/formatters';
import { paginateArray } from '@/lib/pagination';
import PaginationControls from '../PaginationControls';
import { CloseIcon, SortIcon } from '../Icons';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export default function OrdersManager({ orders, onMutated, onNotify }) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortCol, setSortCol] = useState('createdAt');
  const [sortDir, setSortDir] = useState('descending');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const detailDialogRef = useRef(null);

  const handleSort = (col) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'ascending' ? 'descending' : 'ascending'));
    } else {
      setSortCol(col);
      setSortDir('ascending');
    }
  };

  const visibleOrders = useMemo(() => {
    const filtered = statusFilter === 'All' ? orders : orders.filter((o) => o.status === statusFilter);
    const factor = sortDir === 'ascending' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortCol === 'total') return factor * (a.totals.total - b.totals.total);
      if (sortCol === 'createdAt') return factor * (new Date(a.createdAt) - new Date(b.createdAt));
      return factor * collator.compare(String(a[sortCol] || ''), String(b[sortCol] || ''));
    });
  }, [orders, statusFilter, sortCol, sortDir]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, sortCol, sortDir, pageSize]);

  const { items: pagedOrders, pagination } = useMemo(
    () => paginateArray(visibleOrders, currentPage, pageSize),
    [visibleOrders, currentPage, pageSize]
  );

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error('Could not update order status');
      await onMutated();
      onNotify(`Order ${orderId} updated to ${nextStatus}.`);
    } catch (err) {
      onNotify(err.message);
    }
  };

  const openDetails = (order) => {
    setSelectedOrder(order);
    detailDialogRef.current?.showModal();
  };

  const closeDetails = () => {
    detailDialogRef.current?.close();
    setSelectedOrder(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter orders by fulfillment stage">
          {['All', ...ORDER_STATUSES].map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs rounded-sm border cursor-pointer ${
                  active
                    ? 'bg-gold-500 text-[#1d1610] border-gold-400 font-semibold'
                    : 'bg-luxury-card border-luxury-border text-luxury-muted hover:text-luxury-ivory'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3">
          <p className="text-xs text-luxury-muted tabular-nums">
            {visibleOrders.length} orders displayed
          </p>
          <a
            href="/api/admin/export?type=orders"
            className="px-3 py-1.5 text-xs border border-gold-500/40 text-gold-300 hover:bg-gold-500/15 rounded-sm whitespace-nowrap"
          >
            Export CSV
          </a>
        </div>
      </div>

      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-3">
        {pagedOrders.length === 0 ? (
          <div className="luxury-card p-6 text-center text-sm text-luxury-muted rounded-sm">
            No orders in this status.
          </div>
        ) : (
          pagedOrders.map((order) => (
            <article key={order.id} className="luxury-card p-4 rounded-sm space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-gold-300">{order.id}</p>
                  <p className="text-sm font-medium text-luxury-ivory">{order.customerName}</p>
                  <p className="text-xs text-luxury-muted tabular-nums">{order.phone}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-sm font-semibold text-gold-300">{formatINR(order.totals.total)}</p>
                  <p className="text-[11px] text-luxury-muted">{formatDateIN(order.createdAt)}</p>
                </div>
              </div>
              <div className="text-xs text-luxury-muted space-y-0.5">
                {order.items.map((item, idx) => (
                  <p key={idx} className="truncate">
                    {item.name} × {item.quantity}
                  </p>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-luxury-border/70">
                <select
                  value={order.status}
                  aria-label={`Fulfillment status for order ${order.id} (mobile)`}
                  onChange={(e) => handleStatusChange(order.id, e.target.value)}
                  className="min-h-10 px-2.5 bg-luxury-surface border border-luxury-border text-xs text-luxury-ivory rounded-sm flex-1"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => openDetails(order)}
                  className="min-h-10 px-3 text-xs border border-luxury-border hover:border-gold-400 text-gold-300 rounded-sm cursor-pointer"
                >
                  Inspect
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <div tabIndex={0} role="region" aria-labelledby="orders-caption" className="hidden md:block admin-table-region">
        <table className="admin-table">
          <caption id="orders-caption" className="visually-hidden">
            Customer jewelry orders ({visibleOrders.length} rows)
          </caption>
          <thead>
            <tr>
              <th scope="col" aria-sort={sortCol === 'id' ? sortDir : undefined}>
                <button type="button" aria-description="Sortable" onClick={() => handleSort('id')}>
                  <span>Order ID</span>
                  <SortIcon />
                </button>
              </th>
              <th scope="col" aria-sort={sortCol === 'customerName' ? sortDir : undefined}>
                <button type="button" aria-description="Sortable" onClick={() => handleSort('customerName')}>
                  <span>Patron</span>
                  <SortIcon />
                </button>
              </th>
              <th scope="col">Pieces</th>
              <th scope="col" aria-sort={sortCol === 'total' ? sortDir : undefined}>
                <button type="button" aria-description="Sortable" onClick={() => handleSort('total')}>
                  <span>Total (INR)</span>
                  <SortIcon />
                </button>
              </th>
              <th scope="col" aria-sort={sortCol === 'createdAt' ? sortDir : undefined}>
                <button type="button" aria-description="Sortable" onClick={() => handleSort('createdAt')}>
                  <span>Date</span>
                  <SortIcon />
                </button>
              </th>
              <th scope="col">Fulfillment</th>
              <th scope="col">Details</th>
            </tr>
          </thead>
          <tbody>
            {pagedOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-10 text-sm text-luxury-muted">
                  No orders in this status.
                </td>
              </tr>
            ) : (
              pagedOrders.map((order) => (
                <tr key={order.id}>
                  <th scope="row" className="font-mono text-xs text-gold-300 text-left">
                    {order.id}
                  </th>
                  <td>
                    <p className="text-sm text-luxury-ivory font-medium">{order.customerName}</p>
                    <p className="text-[11px] text-luxury-muted tabular-nums">{order.phone}</p>
                  </td>
                  <td className="text-xs text-luxury-muted max-w-[210px]">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="truncate">
                        {item.name} × {item.quantity}
                      </div>
                    ))}
                  </td>
                  <td className="text-sm font-semibold text-gold-300">
                    {formatINR(order.totals.total)}
                    <span className="block text-[10px] font-normal text-luxury-muted">
                      {order.paymentMethod}
                    </span>
                    <span
                      className={`inline-block mt-0.5 text-[10px] font-medium ${
                        order.paymentStatus === 'Paid'
                          ? 'text-emerald-heritage'
                          : 'text-gold-400'
                      }`}
                    >
                      {order.paymentStatus || 'Pending Verification'}
                    </span>
                  </td>
                  <td className="text-xs text-luxury-muted">{formatDateIN(order.createdAt)}</td>
                  <td>
                    <select
                      value={order.status}
                      aria-label={`Fulfillment status for order ${order.id}`}
                      onChange={(e) => handleStatusChange(order.id, e.target.value)}
                      className="min-h-9 px-2.5 bg-luxury-card border border-luxury-border text-xs text-luxury-ivory rounded-sm"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => openDetails(order)}
                      className="px-3 py-1.5 text-xs border border-luxury-border hover:border-gold-400 text-gold-300 rounded-sm cursor-pointer"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PaginationControls
        pagination={pagination}
        onPageChange={setCurrentPage}
        onLimitChange={(next) => setPageSize(next)}
        limitOptions={[5, 10, 25, 50]}
        itemLabel="orders"
      />

      {/* Order Inspection Dialog */}
      <dialog
        ref={detailDialogRef}
        aria-labelledby="order-detail-title"
        className="modal-dialog !max-w-lg"
        onCancel={(e) => {
          e.preventDefault();
          closeDetails();
        }}
        onClick={(e) => {
          if (e.target === detailDialogRef.current) closeDetails();
        }}
      >
        {selectedOrder && (
          <div className="p-6 bg-luxury-surface text-luxury-ivory max-h-[calc(100dvh-2rem)] overflow-y-auto space-y-5">
            <div className="flex items-start justify-between border-b border-luxury-border pb-4">
              <div>
                <p className="text-xs font-mono text-gold-400">{selectedOrder.id}</p>
                <h2 id="order-detail-title" className="font-serif text-2xl text-luxury-ivory">
                  {selectedOrder.customerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDetails}
                aria-label="Close order details"
                className="min-w-10 min-h-10 inline-flex items-center justify-center text-luxury-muted hover:text-luxury-ivory cursor-pointer"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="text-xs space-y-1.5 text-luxury-muted">
              <p>
                <strong className="text-luxury-ivory">Phone:</strong> {selectedOrder.phone}
              </p>
              {selectedOrder.email && (
                <p>
                  <strong className="text-luxury-ivory">Email:</strong> {selectedOrder.email}
                </p>
              )}
              <p>
                <strong className="text-luxury-ivory">Address:</strong> {selectedOrder.address}
              </p>
              <p>
                <strong className="text-luxury-ivory">Payment:</strong> {selectedOrder.paymentMethod} ·{' '}
                <span
                  className={
                    selectedOrder.paymentStatus === 'Paid'
                      ? 'text-emerald-heritage font-medium'
                      : 'text-gold-300'
                  }
                >
                  {selectedOrder.paymentStatus || 'Pending Verification'}
                </span>
              </p>
              {selectedOrder.razorpayPaymentId && (
                <p className="font-mono">
                  <strong className="text-luxury-ivory font-sans">Razorpay ID:</strong>{' '}
                  {selectedOrder.razorpayPaymentId}
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-luxury-border pt-4 text-xs tabular-nums">
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {item.name} ({item.size}) × {item.quantity}
                  </span>
                  <span className="text-gold-300">{formatINR(item.price * item.quantity)}</span>
                </div>
              ))}
              <div className="flex justify-between text-luxury-muted pt-2 border-t border-luxury-border/60">
                <span>GST (3%)</span>
                <span>{formatINR(selectedOrder.totals.gstAmount)}</span>
              </div>
              <div className="flex justify-between font-semibold text-sm text-gold-300">
                <span>Grand Total</span>
                <span>{formatINR(selectedOrder.totals.total)}</span>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
