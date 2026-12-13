import PolicyPageLayout from '@/components/PolicyPageLayout';

export const metadata = {
  title: 'Terms & Conditions | SUVARNA Heritage Jewels',
  description: 'Terms governing orders, pricing, BIS hallmark transparency, and bespoke bridal commissions.',
};

const SECTIONS = [
  {
    heading: '1. Pricing, Gold Weight & GST',
    paragraphs: [
      'All listed prices are in Indian Rupees (INR) and reflect handcrafted karigar making charges. Statutory 3% GST on precious jewelry is itemized transparently at checkout.',
      'Because uncut Polki and Kundan pieces are set by hand, minor natural variations in gemstone weight (within ±0.3g) are part of authentic heritage craftsmanship and reflected on your BIS HUID invoice.',
    ],
  },
  {
    heading: '2. Order Confirmation & Reservation Holds',
    paragraphs: [
      'Online Razorpay orders are confirmed upon cryptographic payment verification. Direct concierge / UPI reservation requests place a temporary hold pending verification by our Jaipur or Mumbai curator.',
    ],
  },
  {
    heading: '3. Governing Law & Disputes',
    paragraphs: [
      'All transactions and bespoke bridal commissions with SUVARNA Heritage Jewels Pvt. Ltd. are governed by the laws of India, with exclusive jurisdiction in Jaipur, Rajasthan.',
    ],
  },
];

export default function TermsPage() {
  return (
    <PolicyPageLayout
      eyebrow="Terms of Service"
      title="Terms & Conditions"
      updatedAt="December 2026"
      sections={SECTIONS}
    />
  );
}
