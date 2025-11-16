import { Resend } from 'npm:resend@2.0.0';

const resend = new Resend(Deno.env.get('RESEND_API_KEY'));

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userEmail, userName, amount, upiId } = await req.json();

    console.log('Sending withdrawal request email:', { userEmail, userName, amount, upiId });

    const emailResponse = await resend.emails.send({
      from: 'Withdrawals <onboarding@resend.dev>',
      to: ['pattekarketan@gmail.com'],
      subject: `New Withdrawal Request - ₹${amount}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 30px;
              border-radius: 10px 10px 0 0;
              text-align: center;
            }
            .content {
              background: #f9f9f9;
              padding: 30px;
              border: 1px solid #ddd;
              border-top: none;
            }
            .info-row {
              margin: 15px 0;
              padding: 15px;
              background: white;
              border-radius: 5px;
              border-left: 4px solid #667eea;
            }
            .label {
              font-weight: bold;
              color: #667eea;
              margin-bottom: 5px;
            }
            .value {
              font-size: 16px;
              color: #333;
            }
            .upi-box {
              background: #fff3cd;
              border: 2px dashed #ffc107;
              padding: 15px;
              margin: 20px 0;
              border-radius: 5px;
              text-align: center;
            }
            .upi-id {
              font-size: 20px;
              font-weight: bold;
              color: #856404;
              font-family: 'Courier New', monospace;
              user-select: all;
            }
            .amount-box {
              background: #d4edda;
              border: 2px solid #28a745;
              padding: 20px;
              margin: 20px 0;
              border-radius: 5px;
              text-align: center;
            }
            .amount {
              font-size: 32px;
              font-weight: bold;
              color: #155724;
            }
            .footer {
              text-align: center;
              margin-top: 20px;
              color: #666;
              font-size: 12px;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 style="margin: 0;">💰 New Withdrawal Request</h1>
          </div>
          <div class="content">
            <p style="font-size: 16px; margin-bottom: 25px;">
              A user has requested a withdrawal from their referral earnings.
            </p>
            
            <div class="amount-box">
              <div style="font-size: 14px; color: #155724; margin-bottom: 5px;">WITHDRAWAL AMOUNT</div>
              <div class="amount">₹${amount}</div>
            </div>

            <div class="info-row">
              <div class="label">User Name:</div>
              <div class="value">${userName || 'Not provided'}</div>
            </div>

            <div class="info-row">
              <div class="label">User Email:</div>
              <div class="value">${userEmail}</div>
            </div>

            <div class="upi-box">
              <div style="font-size: 14px; color: #856404; margin-bottom: 10px;">📱 UPI ID (Click to copy):</div>
              <div class="upi-id">${upiId}</div>
            </div>

            <div style="background: #fff; padding: 20px; border-radius: 5px; margin-top: 25px; border: 1px solid #ddd;">
              <h3 style="margin-top: 0; color: #667eea;">⏰ Action Required</h3>
              <p style="margin: 10px 0;">Please process this withdrawal within 48 hours.</p>
              <p style="margin: 10px 0; font-size: 14px; color: #666;">
                If you need to contact the user, reply to this email or reach out via WhatsApp at 956162042.
              </p>
            </div>
          </div>
          <div class="footer">
            <p>This is an automated notification from your referral system.</p>
          </div>
        </body>
        </html>
      `,
    });

    console.log('Email sent successfully:', emailResponse);

    return new Response(
      JSON.stringify({ success: true, messageId: emailResponse }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error: any) {
    console.error('Error in send-withdrawal-request:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
