'use client';

import { useMemo, useState } from 'react';
import { CONSULTATION_STATUSES } from '@/lib/catalog';
import { formatDateIN } from '@/lib/formatters';
import { paginateArray } from '@/lib/pagination';
import PaginationControls from '../PaginationControls';

export default function ConsultationsManager({ consultations, subscribers, onMutated, onNotify }) {
  const [consultPage, setConsultPage] = useState(1);
  const [consultLimit, setConsultLimit] = useState(6);
  const [subPage, setSubPage] = useState(1);

  const { items: pagedConsultations, pagination: consultPagination } = useMemo(
    () => paginateArray(consultations, consultPage, consultLimit),
    [consultations, consultPage, consultLimit]
  );

  const { items: pagedSubscribers, pagination: subPagination } = useMemo(
    () => paginateArray(subscribers, subPage, 10),
    [subscribers, subPage]
  );

  const handleStatusChange = async (id, status) => {
    try {
      const res = await fetch(`/api/consultations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Could not update consultation status');
      await onMutated();
      onNotify(`Consultation ${id} marked ${status}.`);
    } catch (err) {
      onNotify(err.message);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 space-y-4">
        <h2 className="font-serif text-2xl text-luxury-ivory">
          Bridal &amp; Bespoke Appointments ({consultations.length})
        </h2>

        <div className="space-y-3">
          {pagedConsultations.map((item) => (
            <article key={item.id} className="luxury-card p-5 rounded-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-gold-400">
                    <span>{item.id}</span>
                    <span>·</span>
                    <span>{item.occasion}</span>
                  </div>
                  <h3 className="font-serif text-xl text-luxury-ivory mt-0.5">{item.name}</h3>
                  <p className="text-xs text-luxury-muted">
                    {item.email} · {item.phone}
                  </p>
                </div>

                <div>
                  <label htmlFor={`status-${item.id}`} className="visually-hidden">
                    Appointment status for {item.name}
                  </label>
                  <select
                    id={`status-${item.id}`}
                    value={item.status}
                    onChange={(e) => handleStatusChange(item.id, e.target.value)}
                    className="min-h-9 px-3 bg-luxury-card border border-[#b89f78] text-xs text-luxury-ivory rounded-sm"
                  >
                    {CONSULTATION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-sm text-luxury-ivory/90 leading-relaxed">{item.message}</p>

              <div className="flex flex-wrap gap-4 text-[11px] text-luxury-muted pt-2 border-t border-luxury-border/70">
                <span>Salon: {item.atelier}</span>
                <span>Preferred Date: {item.preferredDate || 'Flexible'}</span>
                <span>Requested: {formatDateIN(item.createdAt)}</span>
              </div>
            </article>
          ))}
        </div>

        <PaginationControls
          pagination={consultPagination}
          onPageChange={setConsultPage}
          onLimitChange={(next) => {
            setConsultLimit(next);
            setConsultPage(1);
          }}
          limitOptions={[5, 6, 10, 25]}
          itemLabel="appointments"
        />
      </div>

      <aside className="lg:col-span-4 luxury-card p-5 rounded-sm space-y-4">
        <h3 className="font-serif text-xl text-gold-300">
          Royal Circle Subscribers ({subscribers.length})
        </h3>
        <ul className="divide-y divide-luxury-border/70 text-xs">
          {pagedSubscribers.map((sub) => (
            <li key={sub.email} className="py-2.5 flex justify-between gap-2">
              <span className="text-luxury-ivory truncate">{sub.email}</span>
              <span className="text-luxury-muted shrink-0 tabular-nums">
                {formatDateIN(sub.subscribedAt)}
              </span>
            </li>
          ))}
        </ul>
        <PaginationControls
          pagination={subPagination}
          onPageChange={setSubPage}
          itemLabel="subscribers"
        />
      </aside>
    </div>
  );
}
