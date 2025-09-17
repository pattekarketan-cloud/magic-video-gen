import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { useAuth } from '@/hooks/useAuth';
import { AuthDialog } from './AuthDialog';
import { Video, LogOut, User, Coins } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Link } from 'react-router-dom';

export const Header = () => {
  const { user, signOut } = useAuth();
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [userCredits, setUserCredits] = useState<number>(0);

  useEffect(() => {
    if (user) {
      fetchUserCredits();
    }
  }, [user]);

  // Refresh credits every 10 seconds when user is logged in
  useEffect(() => {
    if (!user) return;
    
    const interval = setInterval(() => {
      fetchUserCredits();
    }, 10000);

    return () => clearInterval(interval);
  }, [user]);

  const fetchUserCredits = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('credits')
        .eq('user_id', user!.id)
        .single();

      if (error) throw error;
      setUserCredits(data?.credits || 0);
    } catch (error) {
      console.error('Error fetching user credits:', error);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    const { error } = await signOut();
    setSigningOut(false);
    
    if (error) {
      toast({
        title: "Sign Out Failed",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Signed Out",
        description: "You have been signed out successfully.",
      });
    }
  };

  return (
    <>
      <header className="border-b border-border/20 bg-background/10 backdrop-blur supports-[backdrop-filter]:bg-background/10">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
            <Video className="h-6 w-6 text-foreground" />
            <span className="text-xl font-bold text-foreground">UGC</span>
          </Link>
          
          <div className="flex items-center space-x-2 sm:space-x-4">
            <Button variant="outline" size="sm" className="text-xs sm:text-sm px-2 sm:px-4" asChild>
              <Link to="/video-samples">Video Samples</Link>
            </Button>
            {user ? (
              <>
                <div className="flex items-center space-x-2 px-3 py-1 bg-background/20 rounded-lg border border-border/30">
                  <Coins className="h-4 w-4 text-accent" />
                  <span className="text-sm font-medium text-foreground">{userCredits}</span>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="flex items-center space-x-2">
                      <User className="h-4 w-4" />
                      <span className="hidden sm:inline">{user.email}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={handleSignOut} disabled={signingOut}>
                      <LogOut className="mr-2 h-4 w-4" />
                      {signingOut ? 'Signing out...' : 'Sign Out'}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button onClick={() => setAuthDialogOpen(true)} size="sm" className="bg-accent hover:bg-accent/90 text-accent-foreground text-xs sm:text-sm px-2 sm:px-4">
                Login / Sign Up
              </Button>
            )}
          </div>
        </div>
      </header>
      
      <AuthDialog open={authDialogOpen} onOpenChange={setAuthDialogOpen} />
    </>
  );
};