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
        'flex items-center justify-center rounded-xl bg-[#356AF6] shadow-lg shadow-blue-200 ring-1 ring-blue-100',
        className,
      )}
    >
      <Printer className={cn('text-white', iconClassName)} strokeWidth={2.2} />
    </div>
  );
};
