export const PAN_SERVICE_CARDS = [
  { cardId: 'manual_new_pan', title: 'Manual New PAN Application', imageUrl: '/pan-manual-new-banner.jpg' },
  { cardId: 'epan_correction', title: 'Manual PAN Correction & Reprint', imageUrl: '/pan-manual-correction-banner.jpg' },
  { cardId: 'epan_kyc', title: 'E-PAN KYC - New PAN', imageUrl: '/pan-paperless-kyc-banner.jpg' },
  { cardId: 'epan_correction_otp', title: 'E-PAN KYC - Correction', imageUrl: '/pan-paperless-corr-banner.jpg' },
  { cardId: 'epan_sign_photo', title: 'E-Sign New PAN', imageUrl: '/pan-paperless-photo-banner.jpg' },
  { cardId: 'epan_correction_sign_photo', title: 'E-Sign PAN Correction', imageUrl: '/pan-paperless-corr-sign-banner.jpg' },
  { cardId: 'find_pan_aadhaar', title: 'Find PAN Card', imageUrl: '/pan-find-pan-banner.jpg' },
  { cardId: 'advance_pan_verification', title: 'Advanced PAN Details Verification', imageUrl: '/pan-advance-verification-banner.jpg' },
  { cardId: 'pan_link_status', title: 'PAN-Aadhaar Link Status', imageUrl: '/pan-link-status-banner.jpg' },
  { cardId: 'indiapost', title: 'Indian Post PAN Tracking', imageUrl: '/pan-indiapost-banner.jpg' },
  { cardId: 'aadhar_card_details_by_otp_api', title: 'Aadhaar Details by OTP', imageUrl: '/pan-aadhaar-otp-banner.jpg' },
  { cardId: 'pro_pan_verification', title: 'Pro PAN Verification by PAN Number', imageUrl: '/pan-pro-verification-banner.jpg' },
  { cardId: 'nsdl_status', title: 'NSDL PAN Card Status', imageUrl: '' },
  { cardId: 'nsdl_download', title: 'NSDL PAN Card Download', imageUrl: '' },
  { cardId: 'nsdl_reprint', title: 'NSDL PAN Card Reprint', imageUrl: '' }
];

export const mergePanServiceCards = (overrides = []) => {
  const overridesById = new Map(
    (Array.isArray(overrides) ? overrides : []).map(card => [card.cardId, card])
  );

  return PAN_SERVICE_CARDS.map(defaultCard => {
    const override = overridesById.get(defaultCard.cardId);
    return {
      ...defaultCard,
      title: typeof override?.title === 'string' && override.title.trim()
        ? override.title.trim()
        : defaultCard.title,
      imageUrl: typeof override?.imageUrl === 'string' && override.imageUrl
        ? override.imageUrl
        : defaultCard.imageUrl
    };
  });
};
