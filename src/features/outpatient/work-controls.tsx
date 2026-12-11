'use client';

import { useRef, useState, useTransition } from 'react';

import { errorNotice } from '@/components/ui-styles';

import type { WorkError } from './contracts';

export const inputStyle =
  'box-border min-h-11 w-full rounded-lg border border-solid border-muted px-3 py-2 text-ink [font:inherit]';

export const fieldStyle = 'grid content-start gap-1 font-semibold';

export const formStyle =
  'grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] sm:items-end';

export function useWorkRequest() {
  const [error, setError] = useState<WorkError>();
  const [pending, startTransition] = useTransition();
  const inFlight = useRef(false);

  function run(operation: () => Promise<void>, onFailure?: () => void) {
    if (inFlight.current) {
      return;
    }

    inFlight.current = true;
    setError(undefined);

    startTransition(async () => {
      try {
        await operation();
      } catch {
        onFailure?.();

        setError({
          message: 'Mất kết nối. Hãy kiểm tra lại kết quả trước khi tiếp tục.',
          uncertain: true,
        });
      } finally {
        inFlight.current = false;
      }
    });
  }

  return { error, pending, run, setError };
}

type WorkNoticeProps = {
  error?: WorkError;
  pending?: boolean;
  message?: string;
};

export function WorkNotice({ error, pending, message }: WorkNoticeProps) {
  return (
    <>
      <div role="status" aria-live="polite">
        {pending ? 'Đang xử lý…' : message}
      </div>

      {error && (
        <div role="alert" className={errorNotice}>
          {error.message}
          {error.reference && (
            <>
              {' '}
              Mã hỗ trợ <code>{error.reference}</code>.
            </>
          )}
          {!!error.details?.length && (
            <ul className="mb-0 wrap-anywhere">
              {error.details.map(({ code, resourceId }) => (
                <li key={code + (resourceId ?? '')}>
                  <code>
                    {code}
                    {resourceId && ' · ' + resourceId}
                  </code>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
