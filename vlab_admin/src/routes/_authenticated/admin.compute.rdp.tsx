import { createFileRoute, redirect } from '@tanstack/react-router';
import { getSimulationRouteByCode } from '@/lib/virtual-labs';
import { RemoteDesktop } from '@/pages/compute/RemoteDesktop';

export const Route = createFileRoute('/_authenticated/admin/compute/rdp')({
  // A simulation lab has no desktop: old links and running sessions go to its simulation page.
  beforeLoad: ({ location }) => {
    const route = getSimulationRouteByCode((location.search as { labId?: unknown }).labId);
    if (route) throw redirect({ to: route as '/student/biology-lab', replace: true });
  },
  component: RemoteDesktopRoute,
});

function RemoteDesktopRoute() {
  return <RemoteDesktop />;
}
