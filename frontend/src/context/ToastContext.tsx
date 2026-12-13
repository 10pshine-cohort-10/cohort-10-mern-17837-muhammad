import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode
} from 'react';
import PropTypes from 'prop-types';
import type { ToastItem, ToastType } from '../types';

export interface ToastContextValue {
  toasts: ToastItem[];
  addToast: (message: string, type?: ToastType, duration?: number) => string;
  dismissToast: (id: string) => void;
  showSuccess: (message: string, duration?: number) => string;
  showError: (message: string, duration?: number) => string;
  showInfo: (message: string, duration?: number) => string;
}

export interface ToastProviderProps {
  children: ReactNode;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: ToastProviderProps): ReactElement {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idCounter = useRef<number>(0);

  const dismissToast = useCallback((id: string): void => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastType = 'info', duration = 4000): string => {
      idCounter.current += 1;
      const id = `toast-${idCounter.current}-${Date.now()}`;
      setToasts((prev) => [...prev, { id, message, type }]);

      if (duration > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, duration);
      }

      return id;
    },
    [dismissToast]
  );

  const showSuccess = useCallback(
    (message: string, duration?: number): string => addToast(message, 'success', duration),
    [addToast]
  );

  const showError = useCallback(
    (message: string, duration?: number): string => addToast(message, 'error', duration),
    [addToast]
  );

  const showInfo = useCallback(
    (message: string, duration?: number): string => addToast(message, 'info', duration),
    [addToast]
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      toasts,
      addToast,
      dismissToast,
      showSuccess,
      showError,
      showInfo
    }),
    [toasts, addToast, dismissToast, showSuccess, showError, showInfo]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

ToastProvider.propTypes = {
  children: PropTypes.node.isRequired
};

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

export default ToastContext;
