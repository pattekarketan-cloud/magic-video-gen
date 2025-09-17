import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const body = await req.json();
    console.log('Cashfree webhook received:', body);

    const { order_id, order_status, payment_id, order_amount } = body.data || body;

    if (order_status === 'PAID') {
      // Get the transaction (changed from 'pending_purchase' to 'purchase')
      const { data: pendingTransaction, error: fetchError } = await supabaseClient
        .from('credit_transactions')
        .select('*')
        .eq('razorpay_payment_id', order_id)
        .eq('type', 'purchase')
        .single();

      if (fetchError || !pendingTransaction) {
        console.error('Pending transaction not found:', fetchError);
        throw new Error('Transaction not found');
      }

      // Update the transaction to success
      const { error: updateError } = await supabaseClient
        .from('credit_transactions')
        .update({
          type: 'purchase',
          razorpay_payment_id: payment_id || order_id
        })
        .eq('id', pendingTransaction.id);

      if (updateError) {
        console.error('Failed to update transaction:', updateError);
        throw new Error('Failed to update transaction');
      }

      // Add credits to user profile with debug info
      const { data: creditResult, error: creditError } = await supabaseClient.rpc('update_user_credits_debug', {
        p_user_id: pendingTransaction.user_id,
        p_amount: pendingTransaction.amount,
        p_type: 'purchase',
        p_description: `Cashfree payment successful: ${pendingTransaction.description}`,
        p_razorpay_payment_id: payment_id || order_id,
        p_package_type: pendingTransaction.package_type
      });

      console.log('Credit update result:', creditResult);

      if (creditError || !creditResult?.success) {
        console.error('Failed to update user credits:', creditError, creditResult);
        throw new Error(`Failed to update credits: ${creditResult?.error || creditError?.message}`);
      }

      console.log('Payment processed successfully for order:', order_id);
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in cashfree-webhook function:', error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});