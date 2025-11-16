import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { userId, generationId, amount, generationType } = await req.json();

    console.log('Processing referral commission:', { userId, generationId, amount, generationType });

    // Check if user was referred by someone
    const { data: referralData, error: referralError } = await supabase
      .from('user_referrals')
      .select('referrer_user_id')
      .eq('referred_user_id', userId)
      .single();

    if (referralError || !referralData) {
      console.log('User was not referred by anyone');
      return new Response(
        JSON.stringify({ success: true, message: 'No referrer found' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // Calculate 10% commission
    const commissionAmount = parseFloat((amount * 0.10).toFixed(2));

    // Add commission to referrer's account
    const { error: creditError } = await supabase
      .from('referral_credits')
      .insert({
        user_id: referralData.referrer_user_id,
        amount: commissionAmount,
        earned_from_user_id: userId,
        earned_from_generation_id: generationId,
        transaction_type: 'commission',
        description: `10% commission from ${generationType} generation (₹${amount})`
      });

    if (creditError) {
      console.error('Error adding commission:', creditError);
      throw creditError;
    }

    console.log(`Commission of ₹${commissionAmount} credited to referrer`);

    return new Response(
      JSON.stringify({ success: true, commission: commissionAmount }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error: any) {
    console.error('Error in process-referral-commission:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
