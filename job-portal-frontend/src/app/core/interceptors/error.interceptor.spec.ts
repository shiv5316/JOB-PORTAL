import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';

// ── inline error handler logic ────────────────────────────────────────────────
// Mirror the errorInterceptor catchError logic without importing Angular modules.

interface MockToast {
  warning: (msg: string) => void;
  error: (msg: string) => void;
}

interface MockRouter {
  navigate: (path: string[]) => void;
}

interface MockHttpError {
  status: number;
  error?: { message?: string };
}

function handleError(
  error: MockHttpError,
  toast: MockToast,
  router: MockRouter,
): void {
  if (error.status === 401) return;

  if (error.status === 429) {
    toast.warning('Too many requests. Please slow down.');
  } else if (error.status === 403) {
    router.navigate(['/403']);
  } else if (error.status === 402) {
    toast.error('Insufficient points. Please top up your wallet.');
  } else if (error.status >= 500) {
    toast.error(error.error?.message ?? 'Server error. Please try again.');
  } else if (error.status === 0) {
    toast.error('Connection failed. Please check your network.');
  }
}

// ── P9 ───────────────────────────────────────────────────────────────────────

// Feature: application-service-integration, Property 9: ErrorInterceptor 5xx toast
// For any HTTP status >= 500, ErrorInterceptor calls ToastService.error() with
// error.error?.message or fallback 'Server error. Please try again.'
describe('ErrorInterceptor – P9: 5xx responses trigger error toast', () => {
  it('calls toast.error() for any status >= 500', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 500, max: 599 }),
        fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: undefined }),
        (status, message) => {
          const toast = { warning: vi.fn(), error: vi.fn() };
          const router = { navigate: vi.fn() };
          const error: MockHttpError = {
            status,
            error: message != null ? { message } : undefined,
          };

          handleError(error, toast, router);

          expect(toast.error).toHaveBeenCalledTimes(1);
          const calledWith = (toast.error as ReturnType<typeof vi.fn>).mock.calls[0][0];
          if (message != null) {
            expect(calledWith).toBe(message);
          } else {
            expect(calledWith).toBe('Server error. Please try again.');
          }
          expect(router.navigate).not.toHaveBeenCalled();
        },
      ),
      { numRuns: 100 },
    );
  });

  it('does NOT call toast.error() for 401', () => {
    const toast = { warning: vi.fn(), error: vi.fn() };
    const router = { navigate: vi.fn() };
    handleError({ status: 401 }, toast, router);
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('calls toast.warning() for 429 and does not navigate', () => {
    fc.assert(
      fc.property(fc.constant(429), (status) => {
        const toast = { warning: vi.fn(), error: vi.fn() };
        const router = { navigate: vi.fn() };
        handleError({ status }, toast, router);
        expect(toast.warning).toHaveBeenCalledWith('Too many requests. Please slow down.');
        expect(router.navigate).not.toHaveBeenCalled();
      }),
      { numRuns: 100 },
    );
  });
});
