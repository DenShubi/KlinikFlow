"use client";

import { Analytics as VercelAnalytics, type BeforeSendEvent } from "@vercel/analytics/next";

// Vercel Web Analytics (cookieless page views). A ticket link works like a
// private key for that patient's ticket, so the id is removed before the
// page view is sent: the dashboard counts /ticket/[id] without the link.
function redactTicketId(event: BeforeSendEvent): BeforeSendEvent {
  return { ...event, url: event.url.replace(/\/ticket\/[^/?#]+/, "/ticket/[id]") };
}

export function Analytics() {
  return <VercelAnalytics beforeSend={redactTicketId} />;
}
