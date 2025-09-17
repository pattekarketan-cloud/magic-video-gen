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

    // Get user details from profiles table
    const { data: userProfile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('email, full_name')
      .eq('user_id', userId)
      .maybeSingle();

    if (profileError) {
      console.error('Error fetching user profile:', profileError);
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Failed to fetch user profile' 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const customerEmail = userProfile?.email || 'customer@example.com';
    const customerName = userProfile?.full_name || 'Customer';

    const orderId = `order_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Create payment order with Cashfree
    const cashfreePayload = {
      order_id: orderId,
      order_amount: amount,
      order_currency: "INR",
      customer_details: {
        customer_id: userId,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: "9999999999" // Default phone as it's required by Cashfree
      },
      order_meta: {
        return_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/cashfree-webhook`,
        notify_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/cashfree-webhook`,
        payment_methods: ""
      }
    };

    const cashfreeResponse = await fetch('https://api.cashfree.com/pg/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-version': '2025-01-01',
        'x-client-id': Deno.env.get('CASHFREE_APP_ID') || '',
        'x-client-secret': Deno.env.get('CASHFREE_SECRET_KEY') || ''
      },
      body: JSON.stringify(cashfreePayload)
    });

    const cashfreeData = await cashfreeResponse.json();
    console.log('Cashfree response:', cashfreeData);

    if (!cashfreeResponse.ok) {
      throw new Error(`Cashfree API error: ${JSON.stringify(cashfreeData)}`);
    }

    // Store pending payment in database
    console.log('Inserting transaction record:', {
      user_id: userId,
      type: 'pending_purchase',
      amount: credits,
      description: `Pending purchase: ${packageName}`,
      package_type: packageType,
      razorpay_payment_id: orderId
    });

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
      console.error('Database error details:', JSON.stringify(dbError, null, 2));
      throw new Error(`Failed to create transaction record: ${dbError.message}`);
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