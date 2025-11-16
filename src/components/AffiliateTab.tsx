import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Copy, ExternalLink, DollarSign, Users, TrendingUp, Wallet } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface ReferralCredit {
  id: string;
  amount: number;
  earned_from_user_id: string;
  transaction_type: string;
  description: string;
  created_at: string;
  expires_at: string;
  is_expired: boolean;
}

interface ReferredUser {
  id: string;
  referred_user_id: string;
  created_at: string;
  referred_user_email: string;
  referred_user_name: string;
  total_commission: number;
}

export const AffiliateTab = () => {
  const [referralCode, setReferralCode] = useState("");
  const [referralBalance, setReferralBalance] = useState(0);
  const [referralCredits, setReferralCredits] = useState<ReferralCredit[]>([]);
  const [referredUsers, setReferredUsers] = useState<ReferredUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [upiId, setUpiId] = useState("");
  const [processing, setProcessing] = useState(false);

  const referralLink = referralCode ? `https://ailearners.tech/?ref=${referralCode}` : "";

  useEffect(() => {
    fetchAffiliateData();
  }, []);

  const fetchAffiliateData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch user's referral code and balance
      const { data: profile } = await supabase
        .from("profiles")
        .select("referral_code, referral_balance")
        .eq("user_id", user.id)
        .single();

      if (profile) {
        setReferralCode(profile.referral_code || "");
        setReferralBalance(Number(profile.referral_balance) || 0);
      }

      // Fetch referral credits history
      const { data: credits } = await supabase
        .from("referral_credits")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (credits) {
        setReferralCredits(credits);
      }

      // Fetch referred users with their email and commission totals
      const { data: referrals } = await supabase
        .from("user_referrals")
        .select(`
          id,
          referred_user_id,
          created_at
        `)
        .eq("referrer_user_id", user.id);

      if (referrals) {
        const usersWithCommission = await Promise.all(
          referrals.map(async (ref) => {
            const { data: profile } = await supabase
              .from("profiles")
              .select("email, full_name")
              .eq("user_id", ref.referred_user_id)
              .single();

            const { data: commissions } = await supabase
              .from("referral_credits")
              .select("amount")
              .eq("user_id", user.id)
              .eq("earned_from_user_id", ref.referred_user_id)
              .eq("transaction_type", "commission");

            const totalCommission = commissions?.reduce((sum, c) => sum + parseFloat(c.amount.toString()), 0) || 0;

            return {
              ...ref,
              referred_user_email: profile?.email || "Unknown",
              referred_user_name: profile?.full_name || profile?.email || "Unknown",
              total_commission: totalCommission,
            };
          })
        );

        setReferredUsers(usersWithCommission);
      }
    } catch (error) {
      console.error("Error fetching affiliate data:", error);
      toast.error("Failed to load affiliate data");
    } finally {
      setLoading(false);
    }
  };

  const copyReferralLink = () => {
    navigator.clipboard.writeText(referralLink);
    toast.success("Referral link copied to clipboard!");
  };

  const handleMoveToBalance = async () => {
    if (referralBalance < 100) {
      toast.error("Required at least ₹100 to perform this action");
      return;
    }

    try {
      setProcessing(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const creditsToAdd = Math.floor(referralBalance);

      // Get current credits
      const { data: currentProfile, error: fetchError } = await supabase
        .from("profiles")
        .select("credits")
        .eq("user_id", user.id)
        .single();

      if (fetchError) throw fetchError;

      // Update both balances in one transaction
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          credits: (currentProfile.credits || 0) + creditsToAdd,
          referral_balance: 0
        })
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      // Record the transaction in referral credits
      await supabase.from("referral_credits").insert({
        user_id: user.id,
        amount: -referralBalance,
        transaction_type: "moved_to_balance",
        description: `Moved ₹${referralBalance.toFixed(2)} to main balance`
      });

      // Record in credit transactions
      await supabase.from("credit_transactions").insert({
        user_id: user.id,
        type: "purchase",
        amount: creditsToAdd,
        description: `Moved ₹${referralBalance.toFixed(2)} from referral balance`,
        package_type: "referral_transfer"
      });

      toast.success(`₹${referralBalance.toFixed(2)} moved to your main balance!`);
      fetchAffiliateData();
    } catch (error) {
      console.error("Error moving balance:", error);
      toast.error("Failed to move balance");
    } finally {
      setProcessing(false);
    }
  };

  const handleWithdraw = async () => {
    const amount = parseFloat(withdrawAmount);
    
    if (!amount || amount < 100) {
      toast.error("Minimum withdrawal amount is ₹100");
      return;
    }

    if (amount > referralBalance) {
      toast.error(`Maximum withdrawal amount is ₹${referralBalance.toFixed(2)}`);
      return;
    }

    if (!upiId.trim()) {
      toast.error("Please enter your UPI ID");
      return;
    }

    try {
      setProcessing(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get user profile for email
      const { data: profile } = await supabase
        .from("profiles")
        .select("email, full_name")
        .eq("user_id", user.id)
        .single();

      // Create withdrawal request
      const { error: requestError } = await supabase
        .from("withdrawal_requests")
        .insert({
          user_id: user.id,
          amount: amount,
          upi_id: upiId,
          status: "pending"
        });

      if (requestError) throw requestError;

      // Deduct from referral balance
      await supabase.from("referral_credits").insert({
        user_id: user.id,
        amount: -amount,
        transaction_type: "withdrawal",
        description: `Withdrawal request for ₹${amount} to UPI: ${upiId}`
      });

      // Send email to admin
      await supabase.functions.invoke("send-withdrawal-request", {
        body: {
          userEmail: profile?.email || user.email,
          userName: profile?.full_name,
          amount: amount,
          upiId: upiId
        }
      });

      toast.success(
        "आपकी request accept कर ली गई है और आपको payout 48hr तक मिलेगा। अगर ना मिले तो आप only after 48hr of submission इस WhatsApp no पर contact करिये: 956162042",
        { duration: 8000 }
      );

      setShowWithdrawDialog(false);
      setWithdrawAmount("");
      setUpiId("");
      fetchAffiliateData();
    } catch (error) {
      console.error("Error processing withdrawal:", error);
      toast.error("Failed to process withdrawal request");
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-8">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Referral Balance</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{referralBalance.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">Available for withdrawal</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Referrals</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{referredUsers.length}</div>
            <p className="text-xs text-muted-foreground">Users referred</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Lifetime Earnings</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{referralCredits
                .filter(c => c.transaction_type === 'signup_bonus' || c.transaction_type === 'commission')
                .reduce((sum, c) => sum + parseFloat(c.amount.toString()), 0)
                .toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">Total earned</p>
          </CardContent>
        </Card>
      </div>

      {/* Referral Link */}
      <Card>
        <CardHeader>
          <CardTitle>Your Referral Link</CardTitle>
          <CardDescription>
            Share this link - New users get ₹10 signup bonus + You earn 10% commission on all their generations
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input value={referralLink} readOnly />
            <Button onClick={copyReferralLink} size="icon">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <div className="text-sm text-muted-foreground">
            <p>• New users get ₹10 when they sign up using your link</p>
            <p>• You earn 10% commission on every video/image they generate</p>
            <p>• Credits valid for 1 year from earning date</p>
            <p>• Minimum ₹100 required to withdraw or transfer</p>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="grid gap-4 md:grid-cols-2">
        <Button
          onClick={handleMoveToBalance}
          disabled={referralBalance < 100 || processing}
          size="lg"
          className="w-full"
        >
          <DollarSign className="mr-2 h-4 w-4" />
          Move ₹{referralBalance.toFixed(2)} to Balance
        </Button>

        <Button
          onClick={() => setShowWithdrawDialog(true)}
          disabled={referralBalance < 100 || processing}
          variant="outline"
          size="lg"
          className="w-full"
        >
          <ExternalLink className="mr-2 h-4 w-4" />
          Withdraw to UPI
        </Button>
      </div>

      {/* Referred Users */}
      <Card>
        <CardHeader>
          <CardTitle>Your Referrals ({referredUsers.length})</CardTitle>
          <CardDescription>Users who signed up using your link</CardDescription>
        </CardHeader>
        <CardContent>
          {referredUsers.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No referrals yet. Start sharing your link!</p>
          ) : (
            <div className="space-y-3">
              {referredUsers.map((user) => (
                <div key={user.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium">{user.referred_user_name}</p>
                    <p className="text-sm text-muted-foreground">
                      Joined: {new Date(user.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-green-600">₹{user.total_commission.toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground">Commission earned</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Transaction History */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>Your referral earnings and withdrawals</CardDescription>
        </CardHeader>
        <CardContent>
          {referralCredits.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No transactions yet</p>
          ) : (
            <div className="space-y-2">
              {referralCredits.map((credit) => (
                <div key={credit.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium">{credit.description}</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(credit.created_at).toLocaleString()}
                    </p>
                    {!credit.is_expired && credit.transaction_type !== 'withdrawal' && (
                      <p className="text-xs text-muted-foreground">
                        Expires: {new Date(credit.expires_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className={`text-right font-bold ${
                    credit.transaction_type === 'withdrawal' || credit.transaction_type === 'moved_to_balance'
                      ? 'text-red-600'
                      : 'text-green-600'
                  }`}>
                    {credit.transaction_type === 'withdrawal' || credit.transaction_type === 'moved_to_balance' ? '-' : '+'}
                    ₹{Math.abs(parseFloat(credit.amount.toString())).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Withdrawal Dialog */}
      <Dialog open={showWithdrawDialog} onOpenChange={setShowWithdrawDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Withdraw to UPI</DialogTitle>
            <DialogDescription>
              Enter your UPI ID and withdrawal amount (Min: ₹100, Max: ₹{referralBalance.toFixed(2)})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount (₹)</Label>
              <Input
                id="amount"
                type="number"
                min="100"
                max={referralBalance}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="Enter amount"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="upi">UPI ID</Label>
              <Input
                id="upi"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@upi"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowWithdrawDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleWithdraw} disabled={processing}>
              {processing ? "Processing..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
