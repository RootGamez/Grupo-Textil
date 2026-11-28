import { Link } from 'react-router-dom';
import { homePathForRole } from '../lib/roles';
import { useSessionStore } from '../store/sessionStore';
import { PageHeader } from '../components/ui/PageHeader';

export default function NotFoundPage() {
  const role = useSessionStore((s) => s.user?.role);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="No encontramos esta página" description="Revisa el enlace o vuelve al inicio." />
      <Link
        to={homePathForRole(role)}
        className="inline-flex min-h-11 w-fit items-center font-semibold text-blue-d hover:underline"
      >
        Ir al inicio
      </Link>
    </div>
  );
}
