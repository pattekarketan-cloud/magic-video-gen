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

    const { referralCode, newUserId } = await req.json();

    console.log('Processing referral signup:', { referralCode, newUserId });

    // Find the referrer by referral code
    const { data: referrerProfile, error: referrerError } = await supabase
      .from('profiles')
      .select('user_id, referral_code')
      .eq('referral_code', referralCode)
      .single();

    if (referrerError || !referrerProfile) {
      console.log('Referral code not found or invalid');
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid referral code' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    // Check if this user is already referred
    const { data: existingReferral } = await supabase
      .from('user_referrals')
      .select('id')
      .eq('referred_user_id', newUserId)
      .single();

    if (existingReferral) {
      console.log('User already has a referrer');
      return new Response(
        JSON.stringify({ success: false, error: 'User already referred' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    // Create referral relationship
    const { error: referralError } = await supabase
      .from('user_referrals')
      .insert({
        referrer_user_id: referrerProfile.user_id,
        referred_user_id: newUserId,
        referral_code: referralCode,
        signup_bonus_paid: true
      });

    if (referralError) {
      console.error('Error creating referral relationship:', referralError);
      throw referralError;
    }

    // Add 10rs signup bonus to NEW USER (the one who signed up)
    const { error: creditError } = await supabase
      .from('referral_credits')
      .insert({
        user_id: newUserId,
        amount: 10,
        earned_from_user_id: referrerProfile.user_id,
        transaction_type: 'signup_bonus',
        description: `Signup bonus for joining via referral code ${referralCode}`
      });

    if (creditError) {
      console.error('Error adding signup bonus:', creditError);
      throw creditError;
    }

    console.log('Referral signup processed successfully');

    return new Response(
      JSON.stringify({ success: true, message: 'Referral bonus credited successfully' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error: any) {
    console.error('Error in process-referral-signup:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
