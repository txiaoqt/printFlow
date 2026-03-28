import React from 'react';
import { Printer } from 'lucide-react';
import { cn } from '../utils';

type BrandMarkProps = {
  className?: string;
  iconClassName?: string;
};

export const BrandMark: React.FC<BrandMarkProps> = ({ className, iconClassName }) => {
  return (
    <div
      className={cn(
        'ui-brand-shadow flex items-center justify-center rounded-xl bg-[var(--site-primary)] ring-1 ring-[var(--site-border)]',
        className,
      )}
    >
      <Printer className={cn('text-white', iconClassName)} strokeWidth={2.2} />
    </div>
  );
};
