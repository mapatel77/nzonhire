'use client';

import { Star } from 'lucide-react';
import { formatNZDate } from '@/lib/utils/dates';

interface ReviewCardProps {
  review: {
    rating: number;
    body?: string | null;
    created_at: string;
    reviewer_id: string;
    direction: string;
    users?: { full_name?: string | null; avatar_url?: string | null };
  };
}

export function ReviewCard({ review }: ReviewCardProps) {
  const reviewerName = review.users?.full_name ?? 'Anonymous';

  return (
    <div className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
      <div className="flex items-center gap-3 mb-2">
        {/* Avatar */}
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 text-sm font-medium">
          {reviewerName.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-900">{reviewerName}</p>
          <div className="flex items-center gap-2">
            {/* Stars */}
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={12}
                  className={s <= review.rating ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'}
                />
              ))}
            </div>
            <span className="text-xs text-slate-400">
              {formatNZDate(new Date(review.created_at))}
            </span>
          </div>
        </div>
      </div>
      {review.body && (
        <p className="text-sm text-slate-600 leading-relaxed">{review.body}</p>
      )}
    </div>
  );
}