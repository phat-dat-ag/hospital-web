'use client';

import { useState } from 'react';

import { buttonStyles, notice } from '@/components/ui-styles';
import type { Result, WorkError } from '@/features/outpatient/contracts';
import {
  fieldStyle,
  formStyle,
  inputStyle,
  useWorkRequest,
  WorkNotice,
} from '@/features/outpatient/work-controls';

import { AccountReview, accountStatus, type Proposal } from './account-review';
import {
  applyAccountChange,
  findAccounts,
  readAccount,
  readOperationalAccess,
} from './actions';
import {
  roleLabels,
  type Access,
  type Account,
  type AccountPage,
  type AccountSearch,
} from './contracts';
import { OperationalAccess } from './operational-access';

type Props = { initial: Result<AccountPage>; initialSearch: AccountSearch };

export function AdminWorkbench({ initial, initialSearch }: Props) {
  const [criteria, setCriteria] = useState(initialSearch);
  const [matches, setMatches] = useState(initial.data);
  const [listError, setListError] = useState(initial.error);
  const [selectedId, setSelectedId] = useState<string>();
  const [account, setAccount] = useState<Account>();
  const [access, setAccess] = useState<Access>();
  const [accessError, setAccessError] = useState<WorkError>();
  const [proposal, setProposal] = useState<Proposal>();
  const [messages, setMessages] = useState<{
    User?: string;
    Hospital?: string;
  }>({});
  const [reviewVersion, setReviewVersion] = useState(0);
  const { error, pending, run, setError } = useWorkRequest();

  async function loadList(search: AccountSearch) {
    setListError(undefined);

    let page = search;
    let result = await findAccounts(page);

    if (result.data && page.page >= result.data.totalPages && page.page > 0) {
      page = { ...page, page: Math.max(0, result.data.totalPages - 1) };
      result = await findAccounts(page);
    }

    setMatches(result.data);
    setListError(result.error);
    setCriteria(page);
  }

  async function loadReview(id: string) {
    setAccount(undefined);
    setAccess(undefined);
    setAccessError(undefined);

    const [user, hospital] = await Promise.all([
      readAccount(id),
      readOperationalAccess(id),
    ]);

    setAccount(user.data);
    setAccess(hospital.data);
    setAccessError(hospital.error);
    setReviewVersion((current) => current + 1);

    return user.error;
  }

  function showReview(id: string) {
    run(async () => {
      setSelectedId(id);
      setMessages({});
      setProposal(undefined);
      setError(await loadReview(id));
    });
  }

  function confirm(id: string, proposal: Proposal) {
    run(async () => {
      setProposal(undefined);

      const { command, description } = proposal;
      const owner =
        command.type === 'activation' || command.type === 'role'
          ? 'User'
          : 'Hospital';
      let failure: WorkError | undefined;

      try {
        failure = (await applyAccountChange(id, command)).error;
      } catch {
        failure = {
          message:
            'Chưa nhận được kết quả. Hãy đối chiếu trạng thái thực tế trước khi thử lại.',
          uncertain: true,
        };
      }

      setMessages((previous) => ({
        ...previous,
        [owner]: `${owner} · ${failure ? 'Chưa xác nhận thay đổi' : 'Đã ghi nhận'} · ${description}`,
      }));

      const [readError] = await Promise.all([
        loadReview(id),
        loadList(criteria),
      ]);

      setError(failure ?? readError);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <form
        className={formStyle}
        onSubmit={(event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          const field =
            values.get('field') === 'emailPattern'
              ? 'emailPattern'
              : 'usernamePattern';

          run(async () => {
            setSelectedId(undefined);
            setProposal(undefined);
            setMessages({});
            await loadList({
              field,
              page: 0,
              text: String(values.get('query') ?? ''),
              isActivated: values.get('status') === 'active',
            });
          });
        }}
      >
        <div className={fieldStyle}>
          <label htmlFor="account-status">Trạng thái</label>
          <select
            id="account-status"
            name="status"
            className={inputStyle}
            defaultValue={initialSearch.isActivated ? 'active' : 'inactive'}
          >
            <option value="inactive">Chưa kích hoạt</option>
            <option value="active">Đã kích hoạt</option>
          </select>
        </div>

        <div className={fieldStyle}>
          <label htmlFor="account-search-field">Tìm theo</label>
          <select
            id="account-search-field"
            name="field"
            className={inputStyle}
            defaultValue={initialSearch.field}
          >
            <option value="usernamePattern">Tên đăng nhập</option>
            <option value="emailPattern">Email</option>
          </select>
        </div>

        <label className={fieldStyle}>
          Từ khóa
          <input
            className={inputStyle}
            name="query"
            maxLength={100}
            autoComplete="off"
          />
        </label>

        <button className={buttonStyles.primary} disabled={pending}>
          Tìm tài khoản
        </button>
      </form>

      {!criteria.isActivated && (
        <p>
          Danh sách chưa kích hoạt gồm tài khoản đăng ký làm nhân viên và tài
          khoản đã ngừng kích hoạt.
        </p>
      )}

      {matches?.content.length === 0 && (
        <p role="status">Không có tài khoản phù hợp.</p>
      )}

      {!!matches?.content.length && (
        <ul
          aria-label="Danh sách tài khoản"
          className="m-0 grid list-none gap-2 p-0"
        >
          {matches.content.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3"
            >
              <span className="min-w-0 wrap-anywhere">
                <strong>{item.username}</strong> · {item.email} ·{' '}
                {accountStatus(item)} · {roleLabels[item.role]}
              </span>

              <button
                className={buttonStyles.secondary}
                aria-label={`Rà soát tài khoản ${item.username}`}
                type="button"
                disabled={pending}
                onClick={() => showReview(item.id)}
              >
                Rà soát
              </button>
            </li>
          ))}
        </ul>
      )}

      {matches && matches.totalPages > 0 && (
        <nav
          aria-label="Phân trang tài khoản"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            className={buttonStyles.secondary}
            type="button"
            disabled={pending || criteria.page === 0}
            onClick={() =>
              run(() => loadList({ ...criteria, page: criteria.page - 1 }))
            }
          >
            Trang trước
          </button>
          <span>
            Trang {matches.page + 1} / {matches.totalPages}
          </span>
          <button
            className={buttonStyles.secondary}
            type="button"
            disabled={pending || criteria.page + 1 >= matches.totalPages}
            onClick={() =>
              run(() => loadList({ ...criteria, page: criteria.page + 1 }))
            }
          >
            Trang sau
          </button>
        </nav>
      )}

      <WorkNotice error={listError} />

      {selectedId && (
        <section aria-label="Rà soát tài khoản và quyền">
          {account && (
            <AccountReview
              key={`identity-${reviewVersion}`}
              account={account}
              pending={pending || !!proposal}
              propose={setProposal}
            />
          )}

          {account && access && (
            <OperationalAccess
              key={`access-${reviewVersion}`}
              account={account}
              access={access}
              pending={pending || !!proposal}
              propose={setProposal}
            />
          )}

          {accessError && (
            <WorkNotice
              error={{
                ...accessError,
                message: `Hospital · ${accessError.message}`,
              }}
            />
          )}

          {account && proposal && (
            <section
              className={notice}
              aria-labelledby="confirm-account-heading"
            >
              <h3 id="confirm-account-heading">
                Xác nhận cho {account.username}
              </h3>

              <p>{proposal.description}</p>

              <div className="flex flex-wrap gap-2">
                <button
                  className={buttonStyles.primary}
                  type="button"
                  disabled={pending}
                  onClick={() => confirm(account.id, proposal)}
                >
                  Xác nhận thay đổi
                </button>
                <button
                  className={buttonStyles.secondary}
                  type="button"
                  disabled={pending}
                  onClick={() => setProposal(undefined)}
                >
                  Hủy
                </button>
              </div>
            </section>
          )}

          <button
            className={'mt-3 ' + buttonStyles.secondary}
            type="button"
            disabled={pending}
            onClick={() => showReview(selectedId)}
          >
            Tải lại tài khoản và quyền
          </button>
        </section>
      )}

      {(messages.User || messages.Hospital) && (
        <div role="status" className="wrap-anywhere">
          {messages.User && <p>{messages.User}</p>}
          {messages.Hospital && <p>{messages.Hospital}</p>}
        </div>
      )}

      <WorkNotice error={error} pending={pending} />
    </div>
  );
}
