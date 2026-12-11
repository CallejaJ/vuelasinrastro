// Loads .env.local (as Next.js does), falling back to .env. In CI the variables come from secrets.
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });
