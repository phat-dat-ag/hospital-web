import { PatientVisitPage } from '@/features/patient/portal';

export const metadata = { title: 'Tóm tắt lượt khám' };

type VisitRouteProps = {
  params: Promise<{ visitId: string }>;
};

export default async function VisitRoute({ params }: VisitRouteProps) {
  const { visitId } = await params;

  return <PatientVisitPage visitId={visitId} />;
}
