import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const TermsAndConditions = () => {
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
                Terms and Conditions
              </CardTitle>
              <p className="text-center text-muted-foreground">
                Last updated: {new Date().toLocaleDateString()}
              </p>
            </CardHeader>
            
            <CardContent className="prose prose-lg max-w-none text-muted-foreground">
              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">1. Acceptance of Terms</h2>
                <p className="mb-4">
                  By accessing and using UGC AI Agent, you accept and agree to be bound by the terms 
                  and provision of this agreement. If you do not agree to abide by the above, 
                  please do not use this service.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">2. Service Description</h2>
                <p className="mb-4">
                  UGC AI Agent provides AI-powered video generation services that allow users to create 
                  user-generated content (UGC) videos. Our service is provided "as is" and we reserve 
                  the right to modify or discontinue the service at any time.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">3. User Accounts</h2>
                <p className="mb-4">
                  To access certain features of our service, you must register for an account. 
                  You are responsible for:
                </p>
                <ul className="list-disc pl-6 mb-4">
                  <li>Maintaining the confidentiality of your account credentials</li>
                  <li>All activities that occur under your account</li>
                  <li>Providing accurate and complete information</li>
                  <li>Notifying us immediately of any unauthorized use</li>
                </ul>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">4. Acceptable Use</h2>
                <p className="mb-4">You agree not to use our service to:</p>
                <ul className="list-disc pl-6 mb-4">
                  <li>Create content that is illegal, harmful, or violates third-party rights</li>
                  <li>Generate content that is discriminatory, hateful, or offensive</li>
                  <li>Infringe on intellectual property rights</li>
                  <li>Attempt to reverse engineer or compromise our systems</li>
                  <li>Use the service for spam or unauthorized marketing</li>
                </ul>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">5. Content Ownership</h2>
                <p className="mb-4">
                  You retain ownership of the input you provide to our service. You grant us a license 
                  to use your input to provide the service. The generated content is yours to use, 
                  subject to these terms and applicable laws.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">6. Payment and Credits</h2>
                <p className="mb-4">
                  Our service operates on a credit-based system. Credits are required to generate videos. 
                  All purchases are final and non-refundable except as specified in our refund policy.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">7. Limitation of Liability</h2>
                <p className="mb-4">
                  UGC AI Agent shall not be liable for any indirect, incidental, special, consequential, 
                  or punitive damages, including without limitation, loss of profits, data, use, goodwill, 
                  or other intangible losses.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">8. Termination</h2>
                <p className="mb-4">
                  We may terminate or suspend your account and access to the service immediately, 
                  without prior notice, for conduct that we believe violates these terms or is harmful 
                  to other users, us, or third parties.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">9. Changes to Terms</h2>
                <p className="mb-4">
                  We reserve the right to modify these terms at any time. We will notify users of 
                  significant changes. Continued use of the service after changes constitutes 
                  acceptance of the new terms.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">10. Contact Information</h2>
                <p className="mb-4">
                  For questions about these Terms and Conditions, please contact us at 
                  legal@ugcaiagent.com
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

export default TermsAndConditions;