'use client';

import { useState, type ReactNode } from 'react';

import { buttonStyles, panel } from '@/components/ui-styles';
import type { Result } from '@/features/outpatient/contracts';
import {
  fieldStyle,
  inputStyle,
  useWorkRequest,
  WorkNotice,
} from '@/features/outpatient/work-controls';

export function useClinicalRead<T>(read: () => Promise<Result<T>>) {
  const [data, setData] = useState<T>();
  const { error, pending, run, setError } = useWorkRequest();

  function load() {
    run(async () => {
      const result = await read();

      if (result.error) {
        setError(result.error);
      } else {
        setData(result.data);
      }
    });
  }

  return { data, load, setData, error, pending };
}

export function ClinicalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={panel + ' grid min-w-0 gap-3 wrap-anywhere'}>
      <h3 className="m-0">{title}</h3>

      {children}
    </section>
  );
}

export function RefreshButton({
  load,
  pending,
  children,
}: {
  load: () => void;
  pending: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={buttonStyles.secondary + ' justify-self-start'}
      disabled={pending}
      onClick={load}
    >
      {children}
    </button>
  );
}

export function CommandForm<T>({
  label,
  prepare,
  onSuccess,
  replayable,
  children,
}: {
  label: string;
  prepare: (form: FormData) => () => Promise<Result<T>>;
  onSuccess: (data: T) => void;
  replayable?: boolean;
  children?: ReactNode;
}) {
  const [attempt, setAttempt] = useState<() => Promise<Result<T>>>();
  const [message, setMessage] = useState<string>();
  const { error, pending, run, setError } = useWorkRequest();

  function submit(command: () => Promise<Result<T>>) {
    run(async () => {
      setMessage(undefined);

      if (replayable) {
        setAttempt(() => command);
      }

      const result = await command();

      if (result.error) {
        if (!result.error.uncertain) {
          setAttempt(undefined);
        }

        setError(result.error);
        return;
      }

      setAttempt(undefined);
      setMessage('Đã ghi nhận.');
      onSuccess(result.data);
    });
  }

  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit(attempt ?? prepare(new FormData(event.currentTarget)));
      }}
    >
      {children && (
        <fieldset
          className="m-0 grid min-w-0 gap-2 border-0 p-0"
          disabled={pending || !!attempt}
        >
          {children}
        </fieldset>
      )}

      {attempt && !pending && (
        <p>Chưa xác nhận được kết quả. Gửi lại đúng yêu cầu đã gửi.</p>
      )}

      <button
        className={buttonStyles.primary + ' justify-self-start'}
        disabled={pending}
      >
        {attempt && !pending ? 'Gửi lại đúng yêu cầu' : label}
      </button>

      <WorkNotice error={error} pending={pending} message={message} />
    </form>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className={fieldStyle}>
      {label}
      {children}
    </label>
  );
}

export function Narrative({
  label,
  name,
  limit,
  value,
  required = true,
}: {
  label: string;
  name: string;
  limit: number;
  value?: string | null;
  required?: boolean;
}) {
  return (
    <Field label={label}>
      <textarea
        name={name}
        className={inputStyle}
        maxLength={limit}
        required={required}
        defaultValue={value ?? ''}
        rows={3}
      />
    </Field>
  );
}

export function value(form: FormData, name: string) {
  return String(form.get(name) ?? '').trim();
}

export function optionalValue(form: FormData, name: string) {
  return value(form, name) || undefined;
}
