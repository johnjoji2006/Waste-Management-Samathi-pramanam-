export const en = {
  common: {
    appName: "Pramanam",
    tagline: "Certificate verification portal",
    staffLogin: "Staff login",
    backHome: "Back to home",
    verifyNow: "Verify ID",
    referenceIdLabel: "Reference ID",
    referenceIdPlaceholder: "HWMS-8K9P2X4M",
    loading: "Loading",
  },
  landing: {
    heroTitle: "Verify Samathi shop certificates before you accept a letterpad",
    heroSubtitle:
      "Every authorized Hygiene Waste Management Samathi letterpad carries a unique Reference ID and QR code. Scan the pad or enter its ID to check whether clearance is Active, Expired, or Revoked.",
    lookupLabel: "Certificate Reference ID",
    lookupHelp: "Printed beneath the QR code in HWMS-XXXXXXXX format",
    invalidFormatError: "Enter a valid Reference ID in the format HWMS-XXXXXXXX",
    howItWorksTitle: "How an issued letterpad is verified",
    steps: [
      {
        title: "Random ID assigned at registration",
        description:
          "Authorized staff register the shop and PostgreSQL issues a non-guessable HWMS Reference ID.",
      },
      {
        title: "Printed A4 letterpad with physical seal",
        description:
          "The shop receives an A4 PDF with QR verification, microtext border, and the Samathi rubber stamp.",
      },
      {
        title: "Live status check with no login",
        description:
          "Inspectors and residents scan the QR code to confirm live status and spot revoked or altered pads.",
      },
    ],
  },
  verify: {
    notFoundTitle: "Not a valid Samathi certificate",
    notFoundBody:
      "This Reference ID does not match any certificate issued by Hygiene Waste Management Samathi. Check the printed code or contact the Samathi office.",
    statusLabels: {
      active: "ACTIVE",
      expired: "EXPIRED",
      revoked: "REVOKED",
    },
    statusDescriptions: {
      active: "This certificate is valid and in good standing.",
      expired: "The validity period of this certificate has ended and renewal is required.",
      revoked: "This certificate has been revoked by the Samathi and is no longer valid.",
    },
    fields: {
      referenceId: "Reference ID",
      shopName: "Shop or establishment",
      ownerName: "Owner or proprietor",
      ward: "Ward or panchayat",
      address: "Address",
      issueDate: "Issue date",
      validUntil: "Valid until",
    },
    physicalStampNote:
      "A printed letterpad is valid only when it also carries the Samathi physical seal and authorized signature.",
  },
  auth: {
    loginTitle: "Staff & shop portal",
    loginSubtitle: "Sign in with your allowlisted Samathi staff or assigned shop Google account.",
    continueWithGoogle: "Continue with Google",
    accessDeniedTitle: "Access denied",
    accessDeniedMessage:
      "Your Google account is not on the active Samathi staff allowlist or assigned to a registered shop. Contact a Super Admin to request access.",
    oauthErrorMessage: "Sign-in could not be completed. Try again.",
  },
} as const;

export type Dictionary = typeof en;
