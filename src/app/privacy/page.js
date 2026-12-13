import PolicyPageLayout from '@/components/PolicyPageLayout';

export const metadata = {
  title: 'Privacy Policy | SUVARNA Heritage Jewels',
  description: 'How SUVARNA Heritage Jewels protects client order, consultation, and payment data.',
};

const SECTIONS = [
  {
    heading: '1. Information We Collect',
    paragraphs: [
      'When you reserve or purchase heirloom jewelry or book a private bridal salon consultation, we collect your name, phone number, email address, delivery address, and selected piece specifications.',
      'Online payments processed via Razorpay are handled directly over Razorpay PCI-DSS compliant checkout; SUVARNA never stores raw card numbers, CVVs, or UPI PINs.',
    ],
  },
  {
    heading: '2. How Your Information Is Used',
    paragraphs: [
      'Client details are used strictly to verify BIS 916 hallmarking certificates, arrange insured vault logistics, coordinate Jaipur or Mumbai salon appointments, and send Royal Circle trunk show invitations when opted in.',
      'We do not sell, rent, or trade client data with third-party advertisers.',
    ],
  },
  {
    heading: '3. Data Retention & Client Requests',
    paragraphs: [
      'Order and hallmark certification records are retained for warranty, 100% gold buyback verification, and statutory tax compliance. You may request access or deletion of consultation/newsletter records by writing to studio@suvarna-jewels.in.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <PolicyPageLayout
      eyebrow="Client Privacy"
      title="Privacy Policy"
      updatedAt="December 2026"
      sections={SECTIONS}
    />
  );
}
