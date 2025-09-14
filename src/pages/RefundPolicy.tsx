import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const RefundPolicy = () => {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <Link to="/" className="inline-flex items-center text-muted-foreground hover:text-foreground mb-8">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Link>
          
          <Card className="border-border/20 bg-card/50">
            <CardHeader>
              <CardTitle className="text-4xl text-center text-foreground mb-4">
                Refund and Cancellation Policy
              </CardTitle>
              <p className="text-center text-muted-foreground">
                Last updated: {new Date().toLocaleDateString()}
              </p>
            </CardHeader>
            
            <CardContent className="prose prose-lg max-w-none text-muted-foreground">
              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">1. General Policy</h2>
                <p className="mb-4">
                  UGC AI Agent operates on a credit-based system. Once credits are purchased and used 
                  to generate content, they cannot be refunded. However, we understand that exceptional 
                  circumstances may arise, and we are committed to fair customer service.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">2. Refund Eligibility</h2>
                <p className="mb-4">Refunds may be considered in the following circumstances:</p>
                <ul className="list-disc pl-6 mb-4">
                  <li>Technical issues that prevent you from using purchased credits</li>
                  <li>Duplicate charges or billing errors</li>
                  <li>Service unavailability for extended periods</li>
                  <li>Unused credits within 48 hours of purchase (subject to review)</li>
                </ul>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">3. Non-Refundable Items</h2>
                <p className="mb-4">The following are not eligible for refunds:</p>
                <ul className="list-disc pl-6 mb-4">
                  <li>Credits that have been used to generate videos</li>
                  <li>Credits purchased more than 30 days ago</li>
                  <li>Promotional or bonus credits</li>
                  <li>Credits obtained through coupons or discounts</li>
                  <li>Dissatisfaction with generated content quality (subjective)</li>
                </ul>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">4. Refund Process</h2>
                <p className="mb-4">To request a refund:</p>
                <ol className="list-decimal pl-6 mb-4">
                  <li>Contact our support team at support@ugcaiagent.com</li>
                  <li>Include your order number and reason for the refund request</li>
                  <li>Provide any relevant documentation or screenshots</li>
                  <li>Wait for our team to review your request (typically 3-5 business days)</li>
                </ol>
                <p className="mb-4">
                  Approved refunds will be processed within 7-10 business days to your original 
                  payment method.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">5. Cancellation Policy</h2>
                <p className="mb-4">
                  Since we operate on a pay-per-use credit system rather than subscriptions, 
                  there are no recurring charges to cancel. You can stop using the service at any time, 
                  and unused credits will remain in your account.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">6. Credit Expiration</h2>
                <p className="mb-4">
                  Purchased credits do not expire and will remain in your account indefinitely. 
                  However, promotional or bonus credits may have expiration dates as specified 
                  when granted.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">7. Chargeback Policy</h2>
                <p className="mb-4">
                  If you initiate a chargeback through your bank or credit card company without 
                  first contacting us, your account will be suspended pending investigation. 
                  We encourage you to contact us first to resolve any billing issues.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">8. Contact for Refunds</h2>
                <p className="mb-4">
                  For all refund and cancellation inquiries, please contact our support team:
                </p>
                <ul className="list-disc pl-6 mb-4">
                  <li>Email: support@ugcaiagent.com</li>
                  <li>Response time: Within 24 hours on business days</li>
                  <li>Include: Order number, account email, and detailed reason</li>
                </ul>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">9. Policy Updates</h2>
                <p className="mb-4">
                  This refund policy may be updated from time to time. Users will be notified of 
                  significant changes via email or through our platform. Continued use of our 
                  service after changes constitutes acceptance of the updated policy.
                </p>
              </section>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default RefundPolicy;