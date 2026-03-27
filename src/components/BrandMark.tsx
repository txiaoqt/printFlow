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
        'flex items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-600 shadow-lg shadow-indigo-200',
        className,
      )}
    >
      <Printer className={cn('text-white', iconClassName)} strokeWidth={2.2} />
    </div>
  );
};
