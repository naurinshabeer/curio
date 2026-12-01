import type { AuthContext } from "../middleware/requireAuth.js";

// Teach TypeScript that Express requests may carry `auth` (set by requireAuth).
declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export {};
