import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Star } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";

const Pricing = () => {
  const { user } = useAuth();

  const plans = [
    {
      name: "Starter",
      price: "₹99",
      period: "10 Credits",
      description: "Perfect for trying out our AI video generation",
      features: [
        "10 video generations",
        "HD quality output",
        "Basic templates",
        "Email support",
        "Commercial license"
      ],
      popular: false
    },
    {
      name: "Pro",
      price: "₹499",
      period: "60 Credits",
      description: "Best value for regular content creators",
      features: [
        "60 video generations",
        "4K quality output",
        "Premium templates",
        "Priority support",
        "Commercial license",
        "Custom branding",
        "Bulk processing"
      ],
      popular: true
    },
    {
      name: "Business",
      price: "₹999",
      period: "150 Credits",
      description: "Ideal for agencies and businesses",
      features: [
        "150 video generations",
        "4K quality output",
        "All premium templates",
        "24/7 WhatsApp support",
        "Commercial license",
        "Custom branding",
        "Bulk processing",
        "API access",
        "Team collaboration"
      ],
      popular: false
    }
  ];

  const handlePurchase = (planName: string) => {
    if (!user) {
      // Redirect to signup or show auth dialog
      console.log("User needs to login first");
      return;
    }
    // Handle purchase logic here
    console.log(`Purchasing ${planName} plan`);
  };

  return (
    <div className="min-h-screen bg-gradient-hero">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-foreground">
            Simple, Transparent Pricing
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Choose the perfect plan for your video generation needs. 
            All plans include commercial licensing and premium support.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto mb-16">
          {plans.map((plan, index) => (
            <Card key={index} className={`relative hover:shadow-lg transition-shadow ${plan.popular ? 'ring-2 ring-primary' : ''}`}>
              {plan.popular && (
                <Badge className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-primary text-primary-foreground">
                  <Star className="w-3 h-3 mr-1" />
                  Most Popular
                </Badge>
              )}
              
              <CardHeader className="text-center pb-4">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <CardDescription className="text-sm">{plan.description}</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold text-foreground">{plan.price}</span>
                  <span className="text-muted-foreground ml-2">/ {plan.period}</span>
                </div>
              </CardHeader>
              
              <CardContent>
                <Button 
                  className={`w-full mb-6 ${plan.popular ? 'bg-primary hover:bg-primary/90' : ''}`}
                  variant={plan.popular ? 'default' : 'outline'}
                  onClick={() => handlePurchase(plan.name)}
                >
                  Get Started
                </Button>
                
                <ul className="space-y-3">
                  {plan.features.map((feature, featureIndex) => (
                    <li key={featureIndex} className="flex items-center">
                      <Check className="w-4 h-4 text-primary mr-3 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* FAQ Section */}
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-8 text-foreground">
            Frequently Asked Questions
          </h2>
          
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">How do credits work?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Each video generation consumes 1 credit. Credits never expire and can be used 
                  at your own pace. You can purchase additional credits anytime.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">What payment methods do you accept?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  We accept all major credit cards, debit cards, UPI, net banking, and digital wallets 
                  through our secure Razorpay integration.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Can I upgrade or downgrade my plan?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Yes! You can purchase additional credits anytime. Since credits never expire, 
                  you have full flexibility in managing your usage.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Do you offer refunds?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  We offer refunds for unused credits within 7 days of purchase. 
                  Please check our Refund Policy for complete terms and conditions.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Is there a free trial?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  New users get 2 free credits upon signup to try our service. 
                  This allows you to test the quality before making a purchase.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* CTA Section */}
        <div className="text-center mt-16 p-8 bg-card rounded-lg border">
          <h3 className="text-2xl font-bold mb-4 text-foreground">
            Ready to Transform Your Content?
          </h3>
          <p className="text-muted-foreground mb-6">
            Join thousands of creators who are already using our AI to generate amazing UGC videos.
          </p>
          <Button size="lg" className="px-8">
            Start Creating Now
          </Button>
        </div>
      </div>
      
      {/* Footer */}
      <footer className="border-t py-8 px-4">
        <div className="container text-center text-sm text-muted-foreground">
          <div className="flex flex-wrap justify-center items-center gap-6 mb-4">
            <Link to="/about" className="hover:text-foreground transition-colors">
              About Us
            </Link>
            <Link to="/pricing" className="hover:text-foreground transition-colors">
              Pricing
            </Link>
            <Link to="/contact" className="hover:text-foreground transition-colors">
              Contact Us
            </Link>
            <Link to="/privacy-policy" className="hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms-and-conditions" className="hover:text-foreground transition-colors">
              Terms and Conditions
            </Link>
            <Link to="/refund-policy" className="hover:text-foreground transition-colors">
              Refund and Cancellation Policy
            </Link>
          </div>
          <p>&copy; 2025 UGC Video Generator. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Pricing;