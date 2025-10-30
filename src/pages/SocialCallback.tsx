import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

export const SocialCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const error = searchParams.get('error');
    const success = searchParams.get('success');

    if (error) {
      const errorMessage = decodeURIComponent(error);
      if (errorMessage.includes('No YouTube channel found')) {
        toast.error('Please create a YouTube channel at youtube.com first, then reconnect.');
      } else {
        toast.error(`Failed to connect: ${errorMessage}`);
      }
      navigate('/');
    } else if (success) {
      toast.success('Social media account connected successfully!');
      navigate('/');
    } else {
      navigate('/');
    }
  }, [searchParams, navigate]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4" />
        <p className="text-muted-foreground">Processing connection...</p>
      </div>
    </div>
  );
};
