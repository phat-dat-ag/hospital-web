import { PatientPortal } from '@/features/patient/portal';

export const metadata = { title: 'Cổng người bệnh' };

type PatientRouteProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function PatientRoute({
  searchParams,
}: PatientRouteProps) {
  const { page } = await searchParams;
  const parsed =
    typeof page === 'string' && /^\d{1,10}$/.test(page) ? Number(page) : 0;

  return <PatientPortal page={parsed <= 2_147_483_647 ? parsed : 0} />;
}
