"use client";

import { createAuthClient } from "@neon/auth/next";

// Client requests go only to this app's same-origin /api/auth proxy. Managed
// Auth URLs and all signing/database/storage secrets stay on the server.
export const authClient = createAuthClient();
