import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Coins, Zap, Crown, Gift, Star, Settings } from 'lucide-react';

interface CreditPackage {
  id: string;
  name: string;
  credits: number;
  price: number;
  popular?: boolean;
  icon: any;
}

const packages: CreditPackage[] = [
  {
    id: 'starter',
    name: 'Starter Pack',
    credits: 10,
    price: 100,
    icon: Coins,
  },
  {
    id: 'medium',
    name: 'Medium Pack',
    credits: 50,
    price: 500,
    icon: Zap,
  },
  {
    id: 'pro',
    name: 'Pro Pack',
    credits: 100,
    price: 1000,
    popular: true,
    icon: Star,
  },
  {
    id: 'enterprise',
    name: 'Enterprise Pack',
    credits: 500,
    price: 5000,
    icon: Crown,
  },
];

export const CreditPurchase = () => {
  const { user } = useAuth();
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [customCredits, setCustomCredits] = useState(100);
  const [customCreditInput, setCustomCreditInput] = useState('100');

  // Function to round to nearest multiple of 10
  const roundToNearestTen = (value: number): number => {
    return Math.max(10, Math.round(value / 10) * 10);
  };

  // Handle custom credit input changes
  const handleCustomCreditChange = (value: string) => {
    setCustomCreditInput(value);
    const numValue = parseInt(value) || 0;
    if (numValue >= 10) {
      const roundedValue = roundToNearestTen(numValue);
      setCustomCredits(roundedValue);
    }
  };

  // Handle slider changes
  const handleSliderChange = (value: number[]) => {
    const roundedValue = roundToNearestTen(value[0]);
    setCustomCredits(roundedValue);
    setCustomCreditInput(roundedValue.toString());
  };

  // Calculate price (10 rs per credit)
  const calculatePrice = (credits: number): number => {
    return credits * 10;
  };

  // Handle purchase for both regular packages and custom credits
  const handlePurchase = async (pkg: CreditPackage | null, customAmount?: { credits: number; price: number }) => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please log in to purchase credits.",
        variant: "destructive",
      });
      return;
    }

    const packageData = customAmount || pkg;
    const packageId = pkg ? pkg.id : 'custom';
    const packageName = pkg ? pkg.name : `Custom ${packageData!.credits} Credits`;

    setPurchasing(packageId);

    try {
      // Create payment order
      const { data, error } = await supabase.functions.invoke('cashfree-payment', {
        body: {
          amount: packageData!.price,
          credits: packageData!.credits,
          userId: user.id,
          packageType: packageId,
          packageName: packageName
        }
      });

      if (error || !data.success) {
        throw new Error(data?.error || 'Failed to create payment order');
      }

      // Load Cashfree SDK
      const script = document.createElement('script');
      script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      script.onload = () => {
        const cashfree = new (window as any).Cashfree({
          mode: 'production' // Use production mode
        });

        const checkoutOptions = {
          paymentSessionId: data.payment_session_id,
          redirectTarget: '_modal'
        };

        cashfree.checkout(checkoutOptions).then((result: any) => {
          if (result.error) {
            console.error('Payment failed:', result.error);
            toast({
              title: "Payment Failed",
              description: result.error.message || "Payment was not completed successfully.",
              variant: "destructive",
            });
          } else if (result.redirect) {
            console.log('Payment successful:', result);
            toast({
              title: "Payment Successful!",
              description: `${packageData!.credits} credits have been added to your account.`,
            });
            // Refresh the page to update credits in header
            window.location.reload();
          }
          setPurchasing(null);
        });
      };
      document.head.appendChild(script);

    } catch (error) {
      console.error('Error creating payment:', error);
      toast({
        title: "Payment Failed",
        description: "There was an error processing your payment. Please try again.",
        variant: "destructive",
      });
      setPurchasing(null);
    }
  };

  // Handle custom package purchase
  const handleCustomPurchase = () => {
    const credits = customCredits;
    const price = calculatePrice(credits);
    handlePurchase(null, { credits, price });
  };

  const handleCouponRedeem = async () => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to redeem coupon",
        variant: "destructive",
      });
      return;
    }

    if (!couponCode.trim()) {
      toast({
        title: "Invalid Coupon",
        description: "Please enter a coupon code",
        variant: "destructive",
      });
      return;
    }

    setRedeeming(true);

    try {
      console.log('Attempting to redeem coupon:', couponCode.trim().toUpperCase(), 'for user:', user.email);
      
      const { data, error } = await supabase.rpc('redeem_coupon', {
        p_email: user.email,
        p_coupon_code: couponCode.trim().toUpperCase(),
        p_user_id: user.id
      });

      console.log('Coupon redemption response:', { data, error });

      if (error) {
        console.error('Coupon redemption error:', error);
        throw error;
      }

      if ((data as any).success) {
        toast({
          title: "Coupon Redeemed!",
          description: `${(data as any).credits} credits have been added to your account.`,
        });
        setCouponCode('');
        // Reload page to refresh credit balance
        window.location.reload();
      } else {
        toast({
          title: "Redemption Failed",
          description: (data as any).message,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error redeeming coupon:', error);
      
      let errorMessage = "There was an error redeeming your coupon. Please try again.";
      
      if (error && typeof error === 'object' && 'message' in error) {
        errorMessage = (error as any).message;
      }
      
      toast({
        title: "Redemption Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-foreground mb-2">Purchase Credits</h2>
        <p className="text-muted-foreground">Choose a credit package to generate amazing videos</p>
      </div>
      
      {/* Coupon Section */}
      <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-4">
            <div className="p-3 rounded-full bg-accent/10">
              <Gift className="h-8 w-8 text-accent" />
            </div>
          </div>
          <CardTitle className="text-foreground">Have a Coupon?</CardTitle>
          <CardDescription className="text-muted-foreground">
            Enter your coupon code to get free credits
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex space-x-2">
            <Input
              type="text"
              placeholder="Enter coupon code (e.g., KETAN10)"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              className="flex-1"
            />
            <Button 
              onClick={handleCouponRedeem}
              disabled={redeeming || !couponCode.trim()}
              className="bg-accent hover:bg-accent/90 text-accent-foreground"
            >
              {redeeming ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Redeeming...
                </>
              ) : (
                'Redeem'
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
      
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        {packages.map((pkg) => {
          const Icon = pkg.icon;
          return (
            <Card 
              key={pkg.id} 
              className={`relative border-border/20 backdrop-blur-sm ${
                pkg.popular ? 'ring-2 ring-accent/50' : ''
              }`}
              style={{ background: 'var(--gradient-card)' }}
            >
              {pkg.popular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-accent text-accent-foreground text-xs font-bold px-3 py-1 rounded-full">
                    POPULAR
                  </span>
                </div>
              )}
              
              <CardHeader className="text-center pb-2">
                <div className="flex justify-center mb-4">
                  <div className="p-3 rounded-full bg-accent/10">
                    <Icon className="h-8 w-8 text-accent" />
                  </div>
                </div>
                <CardTitle className="text-foreground">{pkg.name}</CardTitle>
                <CardDescription className="text-muted-foreground">
                  {pkg.credits} Credits
                </CardDescription>
              </CardHeader>
              
              <CardContent className="text-center">
                <div className="mb-6">
                  <span className="text-3xl font-bold text-foreground">₹{pkg.price}</span>
                </div>
                
                <Button 
                  onClick={() => handlePurchase(pkg, undefined)}
                  disabled={purchasing === pkg.id}
                  className="w-full bg-accent hover:bg-accent/90 text-accent-foreground"
                >
                  {purchasing === pkg.id ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      Processing...
                    </>
                  ) : (
                    'Purchase Now'
                  )}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Custom Credit Selection */}
      <Card className="border-border/20 backdrop-blur-sm" style={{ background: 'var(--gradient-card)' }}>
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-4">
            <div className="p-3 rounded-full bg-accent/10">
              <Settings className="h-8 w-8 text-accent" />
            </div>
          </div>
          <CardTitle className="text-foreground">Custom Credits</CardTitle>
          <CardDescription className="text-muted-foreground">
            Choose your own credit amount (minimum 10, multiples of 10 only)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Select Credits</label>
              <Slider
                value={[customCredits]}
                onValueChange={handleSliderChange}
                max={5000}
                min={10}
                step={10}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>10</span>
                <span>5000</span>
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Or enter manually</label>
              <Input
                type="number"
                value={customCreditInput}
                onChange={(e) => handleCustomCreditChange(e.target.value)}
                placeholder="Enter credit amount"
                min="10"
                step="10"
              />
              <p className="text-xs text-muted-foreground">
                {customCredits !== parseInt(customCreditInput) && parseInt(customCreditInput) > 0 
                  ? `Will be rounded to ${customCredits} credits` 
                  : `Credits selected: ${customCredits}`}
              </p>
            </div>
          </div>

          <div className="text-center space-y-4">
            <div>
              <span className="text-3xl font-bold text-foreground">₹{calculatePrice(customCredits).toLocaleString()}</span>
              <p className="text-sm text-muted-foreground mt-1">
                {customCredits} Credits at ₹10 per credit
              </p>
            </div>
            
            <Button 
              onClick={handleCustomPurchase}
              disabled={purchasing === 'custom' || customCredits < 10}
              className="w-full bg-accent hover:bg-accent/90 text-accent-foreground"
            >
              {purchasing === 'custom' ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Processing...
                </>
              ) : (
                'Purchase Now'
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};