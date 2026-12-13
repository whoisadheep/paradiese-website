import { brandInfo } from '../../data/products.js';

export const DEFAULT_STORE_SETTINGS = {
  id: 'default',
  announcementEnabled: true,
  announcementText: 'Free shipping across India on orders above ₹999.00',
  freeShippingThresholdPaise: brandInfo.freeShippingThresholdPaise,
  standardShippingPaise: brandInfo.standardShippingPaise,
  supportWhatsapp: brandInfo.whatsapp,
  supportEmail: brandInfo.email,
  showGstin: !brandInfo.compliance.isSampleCompliance,
  gstin: brandInfo.compliance.gstin,
  heroBannerNote: 'Small-Batch Dehydrated Kitchen Pantry',
  maintenanceMode: false,
};
