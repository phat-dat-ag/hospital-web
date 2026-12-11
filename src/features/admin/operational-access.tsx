'use client';

import { useState } from 'react';

import { buttonStyles, notice } from '@/components/ui-styles';
import {
  fieldStyle,
  inputStyle,
  useWorkRequest,
  WorkNotice,
} from '@/features/outpatient/work-controls';

import type { Proposal } from './account-review';
import { listAccessOptions } from './actions';
import {
  assignmentKind,
  assignmentLabels,
  type Access,
  type Account,
  type AssignmentKind,
  type OptionKind,
  type Scope,
} from './contracts';

const verifierLabel = 'Được xác minh kết quả';

function scopeLabel(scope?: Scope | null) {
  return scope
    ? `${scope.code} · ${scope.name}${scope.active ? '' : ' (ngừng hoạt động)'}`
    : 'Toàn bộ nghiệp vụ';
}

type Props = {
  account: Account;
  access: Access;
  pending: boolean;
  propose: (proposal: Proposal) => void;
};

function AccessPicker({ account, access, pending, propose }: Props) {
  const [kind, setKind] = useState<AssignmentKind | 'DOCTOR'>();
  const [options, setOptions] = useState<Scope[]>();
  const [scopeId, setScopeId] = useState('');
  const [canVerify, setCanVerify] = useState(false);
  const request = useWorkRequest();

  const scoped = kind === 'ROOM' || kind === 'ANCILLARY' || kind === 'DOCTOR';
  const selected = options?.find((item) => item.id === scopeId);
  const locked = pending || request.pending;

  function loadOptions(next: OptionKind) {
    request.run(async () => {
      const result = await listAccessOptions(next);

      if (result.error) {
        return request.setError(result.error);
      }

      setOptions(
        result.data.filter(
          (item) =>
            !access.assignments.some(
              (grant) => grant.kind === next && grant.scope?.id === item.id,
            ),
        ),
      );
    });
  }

  return (
    <form
      className="grid grid-cols-1 justify-items-start gap-3"
      onSubmit={(event) => {
        event.preventDefault();

        if (!kind || (scoped && !selected)) {
          return;
        }

        if (kind === 'DOCTOR' && selected) {
          propose({
            command: { type: 'link', doctorId: selected.id },
            description: `Liên kết hồ sơ bác sĩ ${scopeLabel(selected)}`,
          });
        } else if (kind === 'ROOM' && selected) {
          propose({
            command: { type: 'grant', grant: { kind, scopeId: selected.id } },
            description: `Cấp quyền điều phối phòng ${scopeLabel(selected)}`,
          });
        } else if (kind === 'ANCILLARY' && selected) {
          propose({
            command: {
              type: 'grant',
              grant: { kind, scopeId: selected.id, canVerify },
            },
            description: `Cấp quyền cận lâm sàng ${scopeLabel(selected)}${canVerify ? ` · ${verifierLabel}` : ' · Thực hiện dịch vụ'}`,
          });
        } else if (kind === 'CASHIER' || kind === 'PHARMACY') {
          propose({
            command: { type: 'grant', grant: { kind } },
            description: `Cấp quyền ${assignmentLabels[kind]} · Toàn bộ nghiệp vụ`,
          });
        }
      }}
    >
      <div className={`${fieldStyle} max-w-full`}>
        <label htmlFor="assignment-kind">Quyền hoặc hồ sơ cần cấp</label>
        <select
          id="assignment-kind"
          className={inputStyle}
          disabled={locked}
          value={kind ?? ''}
          onChange={(event) => {
            const value = event.target.value;
            const matched = assignmentKind.safeParse(value);
            const next = value === 'DOCTOR' ? value : matched.data;

            setKind(next);
            setOptions(undefined);
            setScopeId('');
            setCanVerify(false);
            request.setError(undefined);

            if (next === 'ROOM' || next === 'ANCILLARY' || next === 'DOCTOR') {
              loadOptions(next);
            }
          }}
        >
          <option value="">Chọn nghiệp vụ</option>
          {account.role === 3 &&
            assignmentKind.options.map((entry) => (
              <option
                key={entry}
                value={entry}
                disabled={
                  (entry === 'CASHIER' || entry === 'PHARMACY') &&
                  access.assignments.some((grant) => grant.kind === entry)
                }
              >
                {assignmentLabels[entry]}
              </option>
            ))}
          {account.role === 4 && <option value="DOCTOR">Hồ sơ bác sĩ</option>}
        </select>
      </div>

      {scoped && (
        <div className={`${fieldStyle} max-w-full`}>
          <label htmlFor="assignment-scope">Phạm vi</label>
          <select
            id="assignment-scope"
            className={inputStyle}
            disabled={locked || !options?.length}
            value={scopeId}
            onChange={(event) => setScopeId(event.target.value)}
          >
            <option value="">Chọn phòng, dịch vụ hoặc hồ sơ</option>
            {options?.map((item) => (
              <option key={item.id} value={item.id}>
                {scopeLabel(item)}
              </option>
            ))}
          </select>
        </div>
      )}

      {options?.length === 0 && (
        <p role="status">Không có phạm vi phù hợp để cấp hoặc liên kết.</p>
      )}

      {scoped && request.error && (
        <button
          className={buttonStyles.secondary}
          type="button"
          disabled={locked}
          onClick={() => loadOptions(kind)}
        >
          Tải lại phạm vi
        </button>
      )}

      {kind === 'ANCILLARY' && (
        <label>
          <input
            type="checkbox"
            checked={canVerify}
            disabled={locked}
            onChange={(event) => setCanVerify(event.target.checked)}
          />{' '}
          {verifierLabel}
        </label>
      )}

      <button
        className={buttonStyles.primary}
        disabled={locked || !kind || (scoped && !selected)}
      >
        Rà soát quyền đã chọn
      </button>

      <WorkNotice error={request.error} pending={request.pending} />
    </form>
  );
}

export function OperationalAccess({
  account,
  access,
  pending,
  propose,
}: Props) {
  const { assignments, doctorProfile } = access;
  const canGrant = account.isActivated && account.role === 3;
  const canLink = account.isActivated && account.role === 4 && !doctorProfile;

  return (
    <section className={notice} aria-labelledby="operational-access-heading">
      <h3 id="operational-access-heading">
        Quyền nghiệp vụ và hồ sơ bệnh viện
      </h3>

      {account.role === 3 && (
        <p>
          Tiếp đón là quyền chung của nhân viên đã kích hoạt. Điều phối phòng
          cần phân công theo phòng.
        </p>
      )}

      {!assignments.length && <p>Chưa có phân công nghiệp vụ.</p>}

      {!!assignments.length && (
        <ul className="grid gap-3 p-0 list-none">
          {assignments.map(({ id, kind, scope, canVerify }) => {
            const description = `${assignmentLabels[kind]} · ${scopeLabel(scope)}`;

            return (
              <li key={id} className="grid justify-items-start gap-2">
                <strong className="wrap-anywhere">{description}</strong>

                {kind === 'ANCILLARY' && (
                  <>
                    <span>
                      {canVerify ? verifierLabel : 'Thực hiện dịch vụ'}
                    </span>

                    {scope?.active && canGrant && (
                      <button
                        className={buttonStyles.secondary}
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          propose({
                            command: {
                              type: 'grant',
                              grant: {
                                kind,
                                scopeId: scope.id,
                                canVerify: !canVerify,
                                expectedAssignmentId: id,
                              },
                            },
                            description: `${canVerify ? 'Bỏ' : 'Thêm'} quyền xác minh kết quả · ${scopeLabel(scope)}`,
                          })
                        }
                      >
                        {canVerify
                          ? 'Bỏ quyền xác minh'
                          : 'Thêm quyền xác minh'}
                      </button>
                    )}
                  </>
                )}

                <button
                  className={buttonStyles.secondary}
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    propose({
                      command: { type: 'revoke', assignmentId: id },
                      description: `Thu hồi quyền ${description}`,
                    })
                  }
                >
                  Thu hồi quyền
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {doctorProfile && (
        <p className="wrap-anywhere">
          Hồ sơ bác sĩ đã liên kết · {scopeLabel(doctorProfile)}
        </p>
      )}

      {account.role === 4 && !doctorProfile && (
        <p>Chưa liên kết hồ sơ bác sĩ.</p>
      )}

      {(canGrant || canLink) && (
        <AccessPicker
          account={account}
          access={access}
          pending={pending}
          propose={propose}
        />
      )}
    </section>
  );
}
