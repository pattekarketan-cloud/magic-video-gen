import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageCircle, Mail, Phone, MapPin } from "lucide-react";
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';

const ContactUs = () => {
  const handleWhatsAppClick = () => {
    const whatsappNumber = "+919561620042";
    const message = "Hi! I would like to know more about UGC AI Agent services.";
    const whatsappUrl = `https://wa.me/${whatsappNumber.replace('+', '')}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
  };

  return (
    <div className="min-h-screen bg-gradient-hero">
      <Header />
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-foreground">
            Contact Us
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Have questions about our UGC AI Agent? We'd love to hear from you. 
            Get in touch with us through any of the channels below.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {/* WhatsApp Contact */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader className="text-center">
              <MessageCircle className="w-12 h-12 mx-auto mb-4 text-primary" />
              <CardTitle>WhatsApp Support</CardTitle>
              <CardDescription>
                Get instant support through WhatsApp
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <p className="text-lg font-semibold mb-4 text-foreground">+91 95616 20042</p>
              <Button onClick={handleWhatsAppClick} className="w-full">
                <MessageCircle className="w-4 h-4 mr-2" />
                Message on WhatsApp
              </Button>
              <p className="text-sm text-muted-foreground mt-2">
                Available 24/7 for quick support
              </p>
            </CardContent>
          </Card>

          {/* Email Contact */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader className="text-center">
              <Mail className="w-12 h-12 mx-auto mb-4 text-primary" />
              <CardTitle>Email Support</CardTitle>
              <CardDescription>
                Send us detailed queries via email
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <p className="text-lg font-semibold mb-4 text-foreground">support@ailearners.tech</p>
              <Button 
                variant="outline" 
                className="w-full"
                onClick={() => window.location.href = 'mailto:support@ailearners.tech'}
              >
                <Mail className="w-4 h-4 mr-2" />
                Send Email
              </Button>
              <p className="text-sm text-muted-foreground mt-2">
                We respond within 24 hours
              </p>
            </CardContent>
          </Card>

          {/* Business Hours */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader className="text-center">
              <Phone className="w-12 h-12 mx-auto mb-4 text-primary" />
              <CardTitle>Business Hours</CardTitle>
              <CardDescription>
                When you can reach us
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-center">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Monday - Friday:</span>
                  <span className="text-foreground font-medium">9:00 AM - 6:00 PM IST</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Saturday:</span>
                  <span className="text-foreground font-medium">10:00 AM - 4:00 PM IST</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sunday:</span>
                  <span className="text-foreground font-medium">Closed</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Office Location */}
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader className="text-center">
              <MapPin className="w-12 h-12 mx-auto mb-4 text-primary" />
              <CardTitle>Office Location</CardTitle>
              <CardDescription>
                Visit us at our office
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <p className="text-foreground mb-2">
                UGC AI Agent Technologies
              </p>
              <p className="text-muted-foreground mb-4">
                Latur, Maharashtra 413512
              </p>
              <Button variant="outline" className="w-full">
                <MapPin className="w-4 h-4 mr-2" />
                View on Map
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* FAQ Section */}
        <div className="mt-16 text-center">
          <h2 className="text-2xl font-bold mb-4 text-foreground">
            Frequently Asked Questions
          </h2>
          <p className="text-muted-foreground mb-8">
            Check out our common questions and answers below
          </p>
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            <Card>
              <CardHeader>
                <CardTitle className="text-left text-lg">How does the AI video generation work?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-left text-muted-foreground">
                  Our AI analyzes your uploaded images and captions to create engaging UGC-style videos 
                  using advanced machine learning algorithms.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="text-left text-lg">What formats do you support?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-left text-muted-foreground">
                  We support JPG, PNG images and generate videos in MP4 format, 
                  optimized for social media platforms.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="text-left text-lg">How long does video generation take?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-left text-muted-foreground">
                  Typically 2-5 minutes depending on complexity. You'll receive a notification 
                  when your video is ready.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="text-left text-lg">Can I get a refund?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-left text-muted-foreground">
                  Yes, we offer refunds under certain conditions. Please check our 
                  Refund Policy for detailed terms.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default ContactUs;