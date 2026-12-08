export type Contact = { name?: string; email?: string; phone?: string; demo?: boolean };
type Location = { details?: string; mapUrl?: string };
type Guide = { label: string; url: string };

type OnboardingDetails = {
  buddyByUser?: Record<string, Contact>;
  manager?: Contact;
  it?: Contact;
  hr?: Contact;
  security?: Contact;
  emergency?: Contact;
  reporting?: Location;
  securityDesk?: Location;
  badgePickup?: Location;
  laptopPickup?: Location;
  arrival?: string;
  bankGuide?: Guide;
  uanGuide?: Guide;
  trainingByUser?: Record<string, { courses: { name: string; url?: string }[]; skills: string[] }>;
  timesheet?: { portalUrl?: string; deadline?: string; demo?: boolean };
};

// Fictional contact details and building assignments for the prototype.
const contact = (name: string, mailbox: string, extension: string): Contact => ({
  name,
  email: `${mailbox}@onboardiq.example`,
  phone: `+1 202-555-${extension}`,
  demo: true,
});

const demoTraining = {
  courses: [{ name: "Information Security Essentials" }, { name: "Workplace Conduct and Safety" }],
  skills: ["Secure password and MFA practices", "Handling confidential information", "Using the service desk"],
};

export const onboardingDetails: OnboardingDetails = {
  buddyByUser: { utkarsh: contact("Aarav Shah · Onboarding buddy", "aarav.shah", "0101") },
  manager: contact("Priya Rao · Reporting manager", "priya.rao", "0102"),
  it: contact("IT Service Desk", "it.help", "0103"),
  hr: contact("Neha Patel · HR onboarding", "hr.onboarding", "0104"),
  security: contact("Campus Security Desk", "campus.security", "0105"),
  emergency: contact("Site Fire & Emergency Desk", "site.emergency", "0106"),
  reporting: { details: "Tower S1 · 1st floor · Reception desk" },
  securityDesk: { details: "Tower S1 · Ground floor · Main entrance" },
  badgePickup: { details: "Tower S1 · Ground floor · Badge counter beside Security" },
  laptopPickup: { details: "Tower S2 · 2nd floor · IT Asset Desk" },
  arrival: "Arrive at 9:30 a.m. at Gate 2. Bring your joining confirmation and a photo ID for the visitor desk.",
  trainingByUser: { utkarsh: demoTraining, manager: demoTraining },
  timesheet: { demo: true, portalUrl: "https://timesheet.onboardiq.example", deadline: "Friday at 5:00 p.m. local time (demo)" },
};
