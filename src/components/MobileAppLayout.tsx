import { ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { BottomNavigation } from './BottomNavigation';
import { AppHeader } from './AppHeader';

interface MobileAppLayoutProps {
  children: ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export const MobileAppLayout = ({ children, activeTab, onTabChange }: MobileAppLayoutProps) => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* App Header */}
      <AppHeader />
      
      {/* Main Content - with bottom padding for nav */}
      <main className="flex-1 overflow-y-auto pb-20">
        {children}
      </main>
      
      {/* Bottom Navigation - Fixed */}
      {user && (
        <BottomNavigation activeTab={activeTab} onTabChange={onTabChange} />
      )}
    </div>
  );
};
