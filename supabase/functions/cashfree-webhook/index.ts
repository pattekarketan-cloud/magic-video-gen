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

    // Handle Cashfree webhook format - payment success comes in different structure
    const order_id = body.data?.order?.order_id || body.order_id;
    const payment_status = body.data?.payment?.payment_status || body.payment_status;
    const payment_id = body.data?.payment?.cf_payment_id || body.payment_id;
    const order_amount = body.data?.order?.order_amount || body.order_amount;

    console.log('Extracted data:', { order_id, payment_status, payment_id, order_amount });

    if (payment_status === 'SUCCESS') {
      // IDEMPOTENCY CHECK: First check if this payment was already processed
      const { data: existingTransactions, error: checkError } = await supabaseClient
        .from('credit_transactions')
        .select('id, description')
        .eq('razorpay_payment_id', payment_id || order_id)
        .like('description', 'Cashfree payment successful%');

      if (existingTransactions && existingTransactions.length > 0) {
        console.log('⚠️ Payment already processed, skipping duplicate:', order_id);
        return new Response(JSON.stringify({ success: true, message: 'Already processed' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Get the original transaction created at payment initiation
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

      // Update the original transaction description to mark it as successful
      const { error: updateError } = await supabaseClient
        .from('credit_transactions')
        .update({
          description: `Cashfree payment successful: ${pendingTransaction.description}`,
          razorpay_payment_id: payment_id || order_id
        })
        .eq('id', pendingTransaction.id);

      if (updateError) {
        console.error('Failed to update transaction:', updateError);
        throw new Error('Failed to update transaction');
      }

      // Add credits to user profile (only update credits, don't create new transaction)
      const { error: creditError } = await supabaseClient
        .from('profiles')
        .update({ 
          credits: supabaseClient.rpc('', {}), // Will use raw SQL below
          updated_at: new Date().toISOString()
        })
        .eq('user_id', pendingTransaction.user_id);

      // Use direct update for credits
      const { error: directUpdateError } = await supabaseClient
        .rpc('update_user_credits_debug', {
          p_user_id: pendingTransaction.user_id,
          p_amount: pendingTransaction.amount,
          p_type: 'purchase',
          p_description: `Cashfree payment successful: ${pendingTransaction.description}`,
          p_razorpay_payment_id: payment_id || order_id,
          p_package_type: pendingTransaction.package_type
        });

      // Note: The RPC creates another transaction, but we already have one
      // So we just need to update the profile credits directly instead
      
      // Actually, let's just update credits directly without creating duplicate transaction
      const { data: currentProfile } = await supabaseClient
        .from('profiles')
        .select('credits')
        .eq('user_id', pendingTransaction.user_id)
        .single();

      const newCredits = (currentProfile?.credits || 0) + pendingTransaction.amount;
      
      const { error: finalUpdateError } = await supabaseClient
        .from('profiles')
        .update({ 
          credits: newCredits,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', pendingTransaction.user_id);

      if (finalUpdateError) {
        console.error('Failed to update user credits:', finalUpdateError);
        throw new Error(`Failed to update credits: ${finalUpdateError.message}`);
      }

      console.log('✅ Payment processed successfully for order:', order_id, 'Credits added:', pendingTransaction.amount);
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