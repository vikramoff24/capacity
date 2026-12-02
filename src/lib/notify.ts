/**
 * Toasts without sonner in any page's first-load JS (engineering standards § 5): sonner is imported when the
 * first toast is shown, which only ever follows a user action. Use this instead of importing `toast` directly.
 */
const load = () => import('sonner').then((mod) => mod.toast);

export const notify = {
  success: (message: string): Promise<void> => load().then((toast) => void toast.success(message)),
  error: (message: string): Promise<void> => load().then((toast) => void toast.error(message)),
  info: (message: string): Promise<void> => load().then((toast) => void toast(message)),
};
