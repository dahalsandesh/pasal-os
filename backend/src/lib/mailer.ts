/**
 * Deferred transactional mailer stub for future SMTP/Resend integration.
 * While EMAIL_ENABLED=false, platform onboarding and password resets are
 * handled directly by Superadmin endpoints without blocking store workflows.
 */
import { getEnv } from "../config/env.js";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface MailResult {
  delivered: boolean;
  deferred: boolean;
  reason?: string;
}

export async function sendTransactionalMail(msg: MailMessage): Promise<MailResult> {
  const env = getEnv();
  if (!env.EMAIL_ENABLED) {
    return {
      delivered: false,
      deferred: true,
      reason: `Email delivery deferred (EMAIL_ENABLED=false) for ${msg.to}`,
    };
  }

  // Future provider adapter (Resend / Nodemailer SMTP) plugs in here cleanly.
  return {
    delivered: false,
    deferred: true,
    reason: "No email transport configured yet",
  };
}
