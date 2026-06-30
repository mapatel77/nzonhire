'use client';

import { useState } from 'react';
import { StarRating } from './StarRating';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/lib/supabase/client';

interface ReviewFormProps {
  bookingId: string;
  direction: 'renter_to_lister' | 'lister_to_renter';
  onSuccess?: () => void;
}

export function ReviewForm({ bookingId, direction, onSuccess }: ReviewFormProps) {
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) { setError('Please select a rating'); return; }
    if (body.trim().length < 20) { setError('Review must be at least 20 characters'); return; }
    setSubmitting(true);
    setError('');
    try {
      const { error: err } = await supabase.from('reviews').insert({
        booking_id: bookingId,
        direction,
        rating,
        body: body.trim(),
      });
      if (err) throw err;
      onSuccess?.();
    } catch (err: any) {
      setError(err.message ?? 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700">Your Rating</label>
        <StarRating rating={rating} size="lg" interactive onChange={setRating} />
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700">
          Your Review <span className="text-slate-400">(min 20 chars)</span>
        </label>
        <Textarea
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Share your experience..."
          className="resize-none"
        />
        <p className="mt-1 text-xs text-slate-500">{body.length}/20 min</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={submitting} className="bg-brand-500 hover:bg-brand-600">
        {submitting ? 'Submitting...' : 'Submit Review'}
      </Button>
    </form>
  );
}