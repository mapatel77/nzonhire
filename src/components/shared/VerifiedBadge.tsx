import { BadgeCheck } from 'lucide-react';

export function VerifiedBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium text-green-700 ${className}`}
      title="Identity verified"
    >
      <BadgeCheck size={14} className="fill-green-100 text-green-600" />
      Verified
    </span>
  );
}