/**
 * Lot C SEO — invitations privées, hors index.
 */
export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function InviteLayout({ children }) {
  return children;
}
