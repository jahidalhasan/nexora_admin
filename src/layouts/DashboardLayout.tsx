import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { GlobalSearchModal } from '@/components/layout/GlobalSearchModal';
import { SupabaseSetupBanner } from '@/components/common/SupabaseSetupBanner';

export function DashboardLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-bg-canvas">
      <SupabaseSetupBanner />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <div className="flex flex-1 flex-col min-w-0">
          <Topbar />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
      <GlobalSearchModal />
    </div>
  );
}
