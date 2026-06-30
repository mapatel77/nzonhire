import * as React from 'react';
import * as AvatarPrimitive from '@radix-ui/react-avatar';

interface AvatarProps extends React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root> {
  src?: string;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const sizeClasses = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-lg',
};

function getInitials(name?: string | null) {
  if (!name) return '?';
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

export function Avatar({ src, alt, size = 'md', className = '', children, ...props }: AvatarProps) {
  const [imageError, setImageError] = React.useState(false);

  return (
    <AvatarPrimitive.Root
      className={`relative flex shrink-0 overflow-hidden rounded-full bg-brand-100 ${sizeClasses[size]} ${className}`}
      {...props}
    >
      <AvatarPrimitive.Image
        src={src}
        alt={alt}
        className="h-full w-full object-cover"
        onError={() => setImageError(true)}
      />
      <AvatarPrimitive.Fallback
        className="flex h-full w-full items-center justify-center bg-brand-100 text-brand-700 font-medium"
        delayMs={0}
      >
        {children ?? (alt ? getInitials(alt) : '?')}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}