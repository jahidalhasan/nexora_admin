import { cn, getInitials } from '@/lib/utils';

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizes = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
  xl: 'h-16 w-16 text-lg',
};

export function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={name ?? 'User avatar'}
        className={cn(
          'rounded-full object-cover ring-1 ring-border-subtle shrink-0',
          sizes[size],
          className,
        )}
      />
    );
  }

  return (
    <div
      aria-label={name ?? 'User avatar'}
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 font-semibold text-white shrink-0 select-none',
        sizes[size],
        className,
      )}
    >
      {getInitials(name)}
    </div>
  );
}
