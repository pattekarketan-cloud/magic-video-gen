import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Video, Zap, Users, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';

const About = () => {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 py-12">
        {/* Hero Section */}
        <section className="text-center mb-16">
          <h1 className="text-4xl md:text-6xl font-bold text-foreground mb-6">
            About UGC AI Agent
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            We're revolutionizing content creation with AI-powered UGC video generation. 
            Create authentic, engaging user-generated content in minutes, not hours.
          </p>
        </section>

        {/* Mission Section */}
        <section className="mb-16">
          <Card className="border-border/20 bg-card/50">
            <CardHeader className="text-center">
              <CardTitle className="text-3xl mb-4">Our Mission</CardTitle>
              <CardDescription className="text-lg">
                To democratize content creation by making professional-quality UGC videos 
                accessible to everyone, from individual creators to enterprise brands.
              </CardDescription>
            </CardHeader>
          </Card>
        </section>

        {/* Features Grid */}
        <section className="mb-16">
          <h2 className="text-3xl font-bold text-center text-foreground mb-12">
            Why Choose UGC AI Agent?
          </h2>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            <Card className="border-border/20 bg-card/50 hover:bg-card/80 transition-colors">
              <CardHeader className="text-center">
                <Video className="h-12 w-12 text-primary mx-auto mb-4" />
                <CardTitle className="text-xl">AI-Powered</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center">
                  Advanced AI algorithms create realistic, engaging UGC videos tailored to your brand.
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/20 bg-card/50 hover:bg-card/80 transition-colors">
              <CardHeader className="text-center">
                <Zap className="h-12 w-12 text-primary mx-auto mb-4" />
                <CardTitle className="text-xl">Lightning Fast</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center">
                  Generate professional videos in minutes, not days. Speed up your content workflow.
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/20 bg-card/50 hover:bg-card/80 transition-colors">
              <CardHeader className="text-center">
                <Users className="h-12 w-12 text-primary mx-auto mb-4" />
                <CardTitle className="text-xl">User-Friendly</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center">
                  No technical skills required. Simple interface designed for creators of all levels.
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/20 bg-card/50 hover:bg-card/80 transition-colors">
              <CardHeader className="text-center">
                <Shield className="h-12 w-12 text-primary mx-auto mb-4" />
                <CardTitle className="text-xl">Secure & Reliable</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center">
                  Your data is protected with enterprise-grade security and reliable infrastructure.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Story Section */}
        <section className="mb-16">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold text-center text-foreground mb-8">
              Our Story
            </h2>
            <div className="prose prose-lg mx-auto text-muted-foreground">
              <p className="text-lg leading-relaxed mb-6">
                UGC AI Agent was born from a simple observation: creating authentic, 
                engaging user-generated content was taking too much time and resources 
                for businesses and creators alike.
              </p>
              <p className="text-lg leading-relaxed mb-6">
                Our team of AI engineers and content creators came together to solve this 
                challenge. We've developed cutting-edge technology that understands what 
                makes UGC compelling and can generate it at scale.
              </p>
              <p className="text-lg leading-relaxed">
                Today, we're proud to serve thousands of creators, marketers, and businesses 
                who trust us to help them tell their stories through authentic, AI-generated content.
              </p>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="text-center">
          <Card className="border-border/20 bg-card/50 max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle className="text-3xl mb-4">Ready to Get Started?</CardTitle>
              <CardDescription className="text-lg mb-6">
                Join thousands of creators who are already using UGC AI Agent to 
                transform their content strategy.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link to="/">
                <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground">
                  Start Creating Now
                </Button>
              </Link>
            </CardContent>
          </Card>
        </section>
      </main>
      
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

export default About;