import { Link } from 'react-router-dom';

export const Footer = () => {
  return (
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
  );
};