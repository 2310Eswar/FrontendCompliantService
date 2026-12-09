import React from 'react';
import { Toaster, toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';

// eslint-disable-next-line react-refresh/only-export-components
export { toast };

export const AppToaster: React.FC = () => {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme}
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: 'border border-border bg-surface text-ink shadow-floating rounded-lg',
        },
      }}
    />
  );
};
