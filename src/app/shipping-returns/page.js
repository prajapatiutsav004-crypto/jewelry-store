import PolicyPageLayout from '@/components/PolicyPageLayout';

export const metadata = {
  title: 'Insured Vault Delivery, Returns & Buyback | SUVARNA',
  description: 'Pan-India insured vault shipping, 7-day inspection returns, and 100% BIS 916 gold exchange buyback.',
};

const SECTIONS = [
  {
    heading: '1. Insured Vault Delivery',
    paragraphs: [
      'Orders above ₹50,000 qualify for complimentary pan-India insured vault transit via Sequel/Brinks secure logistics. In-stock pieces dispatch within 3–5 business days after final HUID inspection; bespoke bridal sets follow agreed salon timelines.',
      'Signature verification and government photo ID are required upon high-value vault handover.',
    ],
  },
  {
    heading: '2. 7-Day Inspection & Return Policy',
    paragraphs: [
      'Unworn ready-to-ship pieces with intact security tags, original BIS HUID tag, and IGI certificate may be returned within 7 days of delivery for full refund or exchange. Custom-sized or made-to-order bridal trousseaus are eligible for lifetime exchange rather than cash refund.',
    ],
  },
  {
    heading: '3. 100% Gold Exchange & Lifetime Buyback',
    paragraphs: [
      'SUVARNA guarantees 100% prevailing 22K gold value exchange on all hallmarked SUVARNA pieces at our Johari Bazaar (Jaipur) and Kala Ghoda (Mumbai) salons, alongside complimentary annual ultrasonic cleaning and prong inspection.',
    ],
  },
];

export default function ShippingReturnsPage() {
  return (
    <PolicyPageLayout
      eyebrow="Client Assurances"
      title="Insured Delivery, Returns & Buyback"
      updatedAt="December 2026"
      sections={SECTIONS}
    />
  );
}
