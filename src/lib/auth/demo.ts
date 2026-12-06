import "server-only";

import type { AppRole } from "@/lib/auth/roles";

// Demo staff accounts (created by scripts/seed-staff.mts) shown on the login
// page so judges can open the staff screens. All data on the demo is synthetic.
export type DemoAccount = { email: string; role: AppRole; label: string };

const DEMO_ACCOUNTS: DemoAccount[] = [
  { email: "resepsionis@klinikflow.test", role: "receptionist", label: "Rina Andriani" },
  { email: "dokter.a@klinikflow.test", role: "doctor", label: "dr. Larasati Wibowo (A)" },
  { email: "dokter.b@klinikflow.test", role: "doctor", label: "dr. Hendra Kusuma (B)" },
  { email: "dokter.c@klinikflow.test", role: "doctor", label: "dr. Maya Sitompul (C)" },
];

// The box appears only when DEMO_LOGIN_PASSWORD is set (e.g. on the Vercel
// demo deployment), so the password never lives in the repository.
export function getDemoLogin(): { password: string; accounts: DemoAccount[] } | null {
  const password = process.env.DEMO_LOGIN_PASSWORD?.trim();
  return password ? { password, accounts: DEMO_ACCOUNTS } : null;
}
