'use client';

import { useState } from 'react';

import { buttonStyles, notice } from '@/components/ui-styles';
import { fieldStyle, inputStyle } from '@/features/outpatient/work-controls';

import {
  managedRole,
  roleLabels,
  type Account,
  type Command,
} from './contracts';

export type Proposal = { command: Command; description: string };

export function accountStatus(account: Account) {
  return account.isActivated ? 'Đã kích hoạt' : 'Chưa kích hoạt';
}

export function AccountReview({
  account,
  pending,
  propose,
}: {
  account: Account;
  pending: boolean;
  propose: (proposal: Proposal) => void;
}) {
  const [role, setRole] = useState(account.role);
  const activationLabel = account.isActivated
    ? 'Ngừng kích hoạt'
    : 'Kích hoạt tài khoản';

  return (
    <section className={notice} aria-labelledby="account-review-heading">
      <h3 id="account-review-heading">Tài khoản {account.username}</h3>

      <p className="wrap-anywhere">
        {account.email} · {accountStatus(account)} · {roleLabels[account.role]}
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <button
          className={buttonStyles.secondary}
          type="button"
          disabled={pending}
          onClick={() =>
            propose({
              command: {
                type: 'activation',
                isActivated: !account.isActivated,
              },
              description: activationLabel,
            })
          }
        >
          {activationLabel}
        </button>

        {account.role !== 5 && (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const current = managedRole.safeParse(account.role);
              const next = managedRole.safeParse(role);

              if (
                current.success &&
                next.success &&
                current.data !== next.data
              ) {
                propose({
                  command: {
                    type: 'role',
                    role: next.data,
                    expectedRole: current.data,
                  },
                  description: `Đổi vai trò từ ${roleLabels[current.data]} sang ${roleLabels[next.data]}`,
                });
              }
            }}
          >
            <div className={fieldStyle}>
              <label htmlFor="account-role">Vai trò mới</label>
              <select
                id="account-role"
                className={inputStyle}
                disabled={pending}
                value={role}
                onChange={(event) => {
                  const next = managedRole.safeParse(
                    Number(event.target.value),
                  );

                  if (next.success) {
                    setRole(next.data);
                  }
                }}
              >
                {managedRole.options.map(({ value }) => (
                  <option key={value} value={value}>
                    {roleLabels[value]}
                  </option>
                ))}
              </select>
            </div>

            <button
              className={buttonStyles.secondary}
              disabled={pending || role === account.role}
            >
              Đổi vai trò
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
