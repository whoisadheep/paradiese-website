import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { brandInfo } from '../data/products';
import { useStore } from '../context/StoreContext';
import { usePageSeo } from '../hooks/usePageSeo';
import { formatInr } from '../lib/commerce/money';

function buildPolicies(settings) {
  const supportEmail = settings.supportEmail || brandInfo.email;
  const supportPhone =
    settings.supportWhatsapp && settings.supportWhatsapp !== brandInfo.whatsapp
      ? `+91 ${settings.supportWhatsapp}`
      : brandInfo.phone;
  const freeThreshold =
    settings.freeShippingThresholdPaise ?? brandInfo.freeShippingThresholdPaise;
  const standardFee =
    settings.standardShippingPaise ?? brandInfo.standardShippingPaise;

  return {
    privacy: {
      title: 'Privacy Policy',
      updated: 'December 2026',
      sections: [
        {
          heading: '1. Data We Collect (DPDP Act Compliant)',
          body: 'When you place an order, submit a B2B enquiry, or contact us, we collect only the details necessary to fulfill your request: full name, phone number, email address, delivery address, and optional GSTIN for business invoicing.',
        },
        {
          heading: '2. Payment Security',
          body: 'Online payments are processed securely by Razorpay using encrypted connections. Paradiese Sundry Crunchy does not store raw credit/debit card numbers or UPI PINs on our servers.',
        },
        {
          heading: '3. Consent & Grievance Contact',
          body: `Promotional messages are sent only with your explicit opt-in consent. For data access, correction, or deletion requests, email ${supportEmail} or call ${supportPhone}.`,
        },
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      updated: 'December 2026',
      sections: [
        {
          heading: '1. General Storefront Terms',
          body: `This website is operated by ${brandInfo.name} ${brandInfo.subname} (${brandInfo.headOffice.full}). All prices are listed in Indian Rupees (INR) inclusive of applicable 5% GST unless marked otherwise for wholesale.`,
        },
        {
          heading: '2. Product Authenticity & Weight Accuracy',
          body: 'All dehydrated vegetable powders, spice blends, and dehydrated fruit mixes are packed under FSSAI hygiene protocols in sealed barrier pouches. Net quantities conform to Legal Metrology standards.',
        },
        {
          heading: '3. Governing Law',
          body: 'All disputes arising from purchases on paradiesesundrycrunchy.com are governed by Indian law and subject to the jurisdiction of courts in Thane, Maharashtra.',
        },
      ],
    },
    shipping: {
      title: 'Shipping & Delivery Policy',
      updated: 'December 2026',
      sections: [
        {
          heading: '1. Dispatch Timeline',
          body: 'Orders placed before 2:00 PM IST are packed and dispatched within 24–48 business hours from our Bhiwandi, Maharashtra dispatch center (excluding Sundays and public holidays).',
        },
        {
          heading: '2. Shipping Charges & Free Delivery',
          body: `Orders of ${formatInr(freeThreshold)} or above qualify for FREE standard shipping across India. Orders below ${formatInr(freeThreshold)} carry a flat ${formatInr(standardFee)} shipping fee.`,
        },
        {
          heading: '3. Delivery Estimates',
          body: 'Metro and Tier-1 cities typically receive parcels within 2–4 business days; other serviceable PIN codes take 4–7 business days via partner couriers.',
        },
      ],
    },
    'refund-cancellation': {
      title: 'Refund & Cancellation Policy',
      updated: 'December 2026',
      sections: [
        {
          heading: '1. Order Cancellation',
          body: `Orders may be cancelled before dispatch by messaging us on WhatsApp (${supportPhone}) or emailing ${supportEmail} with your Order Reference. Prepaid cancellations are refunded to the original payment method within 5–7 working days.`,
        },
        {
          heading: '2. Food Safety Return & Replacement Guarantee',
          body: 'Due to food hygiene standards, opened consumables cannot be returned. However, if your parcel arrives damaged, torn, leaking, with a wrong item, or past expiry, share unboxing photos within 48 hours of delivery for a free replacement or full refund.',
        },
        {
          heading: '3. Refund Timelines',
          body: 'Approved Razorpay refunds are initiated within 24 hours and credit back to your UPI/Bank/Card statement in 5–7 banking business days.',
        },
      ],
    },
  };
}

export default function PolicyPage() {
  const { policySlug } = useParams();
  const { settings } = useStore();
  const policies = buildPolicies(settings);
  const policy = policies[policySlug];

  usePageSeo({
    title: `${policy ? policy.title : 'Store Policies'} | PARADIESE — Sundry Crunchy`,
    description: policy
      ? `${policy.title} for Paradiese Sundry Crunchy — pan-India D2C & B2B dehydrated food orders.`
      : 'Read Privacy, Terms, Shipping, and Refund & Cancellation policies for Paradiese Sundry Crunchy.',
    path: policy ? `/policies/${policySlug}` : '/policies/privacy',
    noindex: !policy,
  });

  if (!policy) {
    return (
      <section className="pt-28 sm:pt-36 pb-20 bg-ivory min-h-[75vh]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 text-center">
          <div className="rounded-3xl bg-cream/45 border border-cream p-8 sm:p-10">
            <h1 className="font-serif text-3xl font-bold text-dark">Store Policies</h1>
            <p className="text-sm text-muted mt-2">
              The policy page you requested does not exist. Choose a policy document below:
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {Object.entries(policies).map(([slug, item]) => (
                <Link
                  key={slug}
                  to={`/policies/${slug}`}
                  className="rounded-full border border-forest/20 bg-ivory px-4 py-2 text-xs font-semibold text-forest hover:bg-forest hover:text-cream transition-colors"
                >
                  {item.title}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="pt-28 sm:pt-36 pb-20 bg-ivory min-h-[75vh]">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline mb-5"
        >
          <ArrowLeft size={14} />
          Back to Home
        </Link>

        <div className="rounded-3xl bg-cream/45 border border-cream p-6 sm:p-10">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-leaf mb-2">
            <ShieldCheck size={14} />
            Last Updated: {policy.updated}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-dark">{policy.title}</h1>

          <div className="mt-8 space-y-6">
            {policy.sections.map((sec) => (
              <div key={sec.heading}>
                <h2 className="font-serif text-lg sm:text-xl font-bold text-dark">
                  {sec.heading}
                </h2>
                <p className="text-sm text-muted mt-2 leading-relaxed">{sec.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
