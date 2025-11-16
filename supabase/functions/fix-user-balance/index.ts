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

    const { user_id, amount } = await req.json();

    console.log('Fixing user balance:', { user_id, amount });

    // Move amount from referral_balance to credits
    const { data: profile, error: fetchError } = await supabase
      .from('profiles')
      .select('credits, referral_balance')
      .eq('user_id', user_id)
      .single();

    if (fetchError || !profile) {
      throw new Error('User profile not found');
    }

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        credits: profile.credits + amount,
        referral_balance: Math.max(0, profile.referral_balance - amount)
      })
      .eq('user_id', user_id);

    if (updateError) {
      throw updateError;
    }

    // Add transaction record
    await supabase
      .from('credit_transactions')
      .insert({
        user_id,
        type: 'purchase',
        amount,
        description: 'Signup bonus correction - moved from referral balance to main credits',
        package_type: 'signup_bonus'
      });

    const { data: updatedProfile } = await supabase
      .from('profiles')
      .select('user_id, email, credits, referral_balance')
      .eq('user_id', user_id)
      .single();

    return new Response(
      JSON.stringify({ success: true, profile: updatedProfile }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error: any) {
    console.error('Error fixing balance:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});