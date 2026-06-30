'use client';

import { Check } from 'lucide-react';

const timelineSteps = [
  { key: 'requested', label: 'Requested' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Completed' },
] as const;

const statusOrder = ['pending', 'confirmed', 'active', 'completed'];

interface BookingTimelineProps {
  status: string;
  confirmedAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
}

export function BookingTimeline({ status, confirmedAt, completedAt }: BookingTimelineProps) {
  if (status === 'cancelled') {
    return (
      <div className="flex items-center justify-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-red-700">
        <span className="text-sm font-medium">Booking Cancelled</span>
      </div>
    );
  }

  const currentIndex = statusOrder.indexOf(status);

  return (
    <div className="flex items-center justify-between">
      {timelineSteps.map((step, i) => {
        const done = i < currentIndex || status === 'completed';
        const active = i === currentIndex && status !== 'completed';
        return (
          <div key={step.key} className="flex flex-1 flex-col items-center">
            <div
              className={`mb-2 flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors ${
                done
                  ? 'border-brand-500 bg-brand-500 text-white'
                  : active
                  ? 'border-brand-500 bg-brand-50 text-brand-600'
                  : 'border-slate-200 bg-slate-50 text-slate-400'
              }`}
            >
              {done ? <Check size={14} /> : <span className="text-xs font-bold">{i + 1}</span>}
            </div>
            <span className={`text-xs font-medium ${done || active ? 'text-slate-700' : 'text-slate-400'}`}>
              {step.label}
            </span>
            {/* Connector line */}
            {i < timelineSteps.length - 1 && (
              <div className={`absolute h-0.5 w-full -z-10 ${
                i < currentIndex ? 'bg-brand-500' : 'bg-slate-200'
              }`} style={{ display: 'none' }} />
            )}
          </div>
        );
      })}
    </div>
  );
}