export const en = {
  common: {
    appName: "Pramanam",
    tagline: "Official Certificate Verification Portal",
    staffLogin: "Staff Login",
    backHome: "Back to Home",
    verifyNow: "Verify Certificate",
    referenceIdLabel: "Certificate Reference ID",
    referenceIdPlaceholder: "e.g. HWMS-8K9P2X4M",
    loading: "Loading...",
  },
  landing: {
    badge: "Anti-Counterfeit Verification System",
    heroTitle: "Verify Hygiene Waste Management Samathi Certificates Instantly",
    heroSubtitle:
      "Every official Samathi letterpad carries a unique Reference ID and QR code. Scan or enter the ID below to confirm whether an establishment's clearance is Active, Expired, or Revoked.",
    lookupLabel: "Enter Reference ID",
    lookupHelp: "Format: HWMS- followed by 8 characters (printed beneath the QR code).",
    invalidFormatError: "Please enter a valid Reference ID in the format HWMS-XXXXXXXX.",
    howItWorksTitle: "How Pramanam prevents forgery",
    steps: [
      {
        title: "1. Unique Non-Guessable ID",
        description:
          "Authorized staff register each shop and issue a cryptographically random HWMS Reference ID.",
      },
      {
        title: "2. QR Letterpad & Physical Stamp",
        description:
          "The official A4 letterpad embeds the shop details, verification QR code, and space for Samathi's physical seal.",
      },
      {
        title: "3. Public Live Verification",
        description:
          "Inspectors and citizens verify real-time status without logging in—revealing tampered, expired, or revoked pads immediately.",
      },
    ],
  },
  verify: {
    notFoundTitle: "Not a valid Samathi certificate",
    notFoundBody:
      "This Reference ID does not match any certificate issued by Hygiene Waste Management Samathi. Please double-check the printed ID or contact the Samathi office.",
    statusLabels: {
      active: "ACTIVE",
      expired: "EXPIRED",
      revoked: "REVOKED",
    },
    statusDescriptions: {
      active: "This certificate is currently valid and in good standing.",
      expired: "The validity period of this certificate has ended. Renewal is required.",
      revoked: "This certificate has been revoked by the Samathi and is no longer valid.",
    },
    fields: {
      referenceId: "Reference ID",
      shopName: "Shop / Establishment",
      ownerName: "Owner / Proprietor",
      ward: "Ward / Panchayat",
      address: "Address",
      issueDate: "Issue Date",
      validUntil: "Valid Until",
    },
    physicalStampNote:
      "Note: A printed letterpad must also carry the Samathi's physical stamp and authorized signature.",
  },
  auth: {
    loginTitle: "Authorized Staff Portal",
    loginSubtitle:
      "Sign in with your allowlisted Google account to manage shop certificates and download official letterpads.",
    continueWithGoogle: "Continue with Google",
    accessDeniedTitle: "Access denied",
    accessDeniedMessage:
      "Your Google account is not on the authorized Samathi staff allowlist or has been deactivated. Contact a Super Admin if you need access.",
    oauthErrorMessage: "Sign-in could not be completed. Please try again.",
  },
} as const;

export type Dictionary = typeof en;
