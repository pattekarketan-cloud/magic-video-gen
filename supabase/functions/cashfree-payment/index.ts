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

    const { amount, credits, userId, packageType, packageName } = await req.json();

    console.log('Creating Cashfree payment order:', { amount, credits, userId, packageType });

    const orderId = `order_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Create payment order with Cashfree
    const cashfreePayload = {
      order_id: orderId,
      order_amount: amount,
      order_currency: "INR",
      customer_details: {
        customer_id: userId,
        customer_email: "",
        customer_phone: ""
      },
      order_meta: {
        return_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/cashfree-webhook`,
        notify_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/cashfree-webhook`,
        payment_methods: ""
      }
    };

    const authString = btoa(`${Deno.env.get('CASHFREE_APP_ID')}:${Deno.env.get('CASHFREE_SECRET_KEY')}`);

    const cashfreeResponse = await fetch('https://api.cashfree.com/pg/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${authString}`,
        'Content-Type': 'application/json',
        'x-api-version': '2023-08-01',
        'x-client-id': Deno.env.get('CASHFREE_APP_ID') || '',
        'x-webhook-version': '2022-09-01'
      },
      body: JSON.stringify(cashfreePayload)
    });

    const cashfreeData = await cashfreeResponse.json();
    console.log('Cashfree response:', cashfreeData);

    if (!cashfreeResponse.ok) {
      throw new Error(`Cashfree API error: ${JSON.stringify(cashfreeData)}`);
    }

    // Store pending payment in database
    const { error: dbError } = await supabaseClient
      .from('credit_transactions')
      .insert({
        user_id: userId,
        type: 'pending_purchase',
        amount: credits,
        description: `Pending purchase: ${packageName}`,
        package_type: packageType,
        razorpay_payment_id: orderId // Reusing this field for Cashfree order ID
      });

    if (dbError) {
      console.error('Database error:', dbError);
      throw new Error('Failed to create transaction record');
    }

    return new Response(JSON.stringify({
      success: true,
      order_id: orderId,
      payment_session_id: cashfreeData.payment_session_id,
      order_token: cashfreeData.order_token
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in cashfree-payment function:', error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});