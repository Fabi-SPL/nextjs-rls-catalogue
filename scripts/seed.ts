import { hashPassword } from "better-auth/crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { account, type Category, parts, type Role, type Status, user } from "../src/db/schema.ts";

// Demo accounts for a database on your own machine. Never seed these anywhere else.
export const DEMO_USERS: Record<Role, { id: string; name: string; email: string; password: string }> = {
  viewer: { id: "demo-viewer", name: "Vera Viewer", email: "viewer@example.org", password: "viewer-demo-only" },
  editor: { id: "demo-editor", name: "Emil Editor", email: "editor@example.org", password: "editor-demo-only" },
};

// Every part, maker and value below is invented.
// part number, name, maker, category, wavelength nm, bandwidth GHz, insertion loss dB, max power mW, status
type Row = [string, string, string, Category, number, number | null, number | null, number, Status];
const ROWS: Row[] = [
  ["EX-LA-1310", "DFB laser, O band", "Example Photonics", "laser", 1310, 18, null, 40, "published"],
  ["EX-LA-1550", "DFB laser, C band", "Example Photonics", "laser", 1550, 22, null, 50, "published"],
  ["SO-LA-1547", "Narrow linewidth laser", "Sample Optics", "laser", 1547, null, null, 80, "published"],
  ["SO-LA-1550T", "Tunable laser, C band", "Sample Optics", "laser", 1550, null, null, 63, "draft"],
  ["EX-MO-040", "Phase modulator, 40 GHz", "Example Photonics", "modulator", 1550, 40, 3.2, 200, "published"],
  ["EX-MO-070", "Phase modulator, 70 GHz", "Example Photonics", "modulator", 1550, 70, 4.1, 200, "published"],
  ["PL-MO-035", "Intensity modulator, 35 GHz", "Placeholder Labs", "modulator", 1310, 35, 3.8, 100, "published"],
  ["PL-MO-100", "Intensity modulator, 100 GHz", "Placeholder Labs", "modulator", 1550, 100, 5.4, 100, "draft"],
  ["EX-PD-040", "Photodetector, 40 GHz", "Example Photonics", "photodetector", 1550, 40, null, 10, "published"],
  ["EX-PD-070", "Photodetector, 70 GHz", "Example Photonics", "photodetector", 1550, 70, null, 8, "published"],
  ["SO-PD-090", "Balanced photodetector, 90 GHz", "Sample Optics", "photodetector", 1550, 90, null, 6, "published"],
  ["SO-PD-145", "Waveguide photodetector, 145 GHz", "Sample Optics", "photodetector", 1550, 145, null, 5, "draft"],
  ["PL-AM-C17", "Fibre amplifier, 17 dBm", "Placeholder Labs", "amplifier", 1550, null, null, 50, "published"],
  ["PL-AM-C23", "Fibre amplifier, 23 dBm", "Placeholder Labs", "amplifier", 1550, null, null, 200, "published"],
  ["SO-AM-O13", "Semiconductor amplifier, O band", "Sample Optics", "amplifier", 1310, null, 1.5, 20, "published"],
  ["SO-AM-C15", "Semiconductor amplifier, C band", "Sample Optics", "amplifier", 1550, null, 1.4, 32, "draft"],
  ["EX-FI-050", "Band-pass filter, 50 GHz", "Example Photonics", "filter", 1550, 50, 1.1, 500, "published"],
  ["EX-FI-100", "Band-pass filter, 100 GHz", "Example Photonics", "filter", 1550, 100, 0.9, 500, "published"],
  ["PL-FI-T25", "Tunable filter, 25 GHz", "Placeholder Labs", "filter", 1550, 25, 2.6, 300, "published"],
  ["PL-FI-T12", "Tunable filter, 12.5 GHz", "Placeholder Labs", "filter", 1550, 12.5, 3.1, 300, "draft"],
  ["SO-SW-1X2", "Optical switch, 1 to 2", "Sample Optics", "switch", 1550, null, 0.7, 500, "published"],
  ["SO-SW-1X8", "Optical switch, 1 to 8", "Sample Optics", "switch", 1550, null, 1.6, 500, "published"],
  ["PL-SW-4X4", "Optical switch matrix, 4 by 4", "Placeholder Labs", "switch", 1550, null, 2.9, 300, "published"],
  ["PL-SW-8X8", "Optical switch matrix, 8 by 8", "Placeholder Labs", "switch", 1310, null, 4.4, 300, "draft"],
];

export const PUBLISHED = ROWS.filter((row) => row[8] === "published").length;
export const DRAFTS = ROWS.length - PUBLISHED;

export async function seed(db: NodePgDatabase): Promise<void> {
  for (const [role, person] of Object.entries(DEMO_USERS) as [Role, (typeof DEMO_USERS)[Role]][]) {
    const { id, name, email, password } = person;
    await db.insert(user).values({ id, name, email, emailVerified: true, role }).onConflictDoNothing();
    await db
      .insert(account)
      .values({
        id: `${id}-login`,
        accountId: id,
        providerId: "credential",
        userId: id,
        password: await hashPassword(password),
      })
      .onConflictDoNothing();
  }
  await db
    .insert(parts)
    .values(
      ROWS.map(([partNo, name, maker, category, wavelengthNm, bandwidthGhz, insertionLossDb, maxPowerMw, status]) => ({
        slug: partNo.toLowerCase(),
        partNo,
        name,
        maker,
        category,
        summary: `${name} for ${wavelengthNm} nm. An invented part for this example, with invented values.`,
        wavelengthNm,
        bandwidthGhz,
        insertionLossDb,
        maxPowerMw,
        status,
      })),
    )
    .onConflictDoNothing();
}
