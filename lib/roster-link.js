// Links that leave the app: the daily roster PDF that goes out over WhatsApp
// and Telegram.
//
// They are signed with their own key (derived from JWT_SECRET unless
// ROSTER_LINK_SECRET is set) and carry an explicit scope, so a forwarded roster
// link can never be replayed as a login. They also stop working on their own
// after a few hours.
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';
const ROSTER_LINK_SECRET = process.env.ROSTER_LINK_SECRET || `${JWT_SECRET}:roster-pdf-link`;

// Long enough to open a roster sent in the morning, short enough that a link
// forwarded on does not stay usable for a day.
export const ROSTER_LINK_TTL = '12h';

export function signRosterLink(payload) {
  return jwt.sign({ ...payload, scope: 'roster_pdf' }, ROSTER_LINK_SECRET, { expiresIn: ROSTER_LINK_TTL });
}

export function verifyRosterLink(token) {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, ROSTER_LINK_SECRET);
    if (!decoded || decoded.scope !== 'roster_pdf' || !decoded.userId) return null;
    return decoded;
  } catch {
    return null;
  }
}
