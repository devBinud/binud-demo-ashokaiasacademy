/**
 * App Configuration
 *
 * To restore full website functionality, set isSuspended to false.
 * To activate the server overdue / billing lockout screen, set isSuspended to true.
 */
export const SITE_CONFIG = {
  isSuspended: false,
};

/**
 * ADMIN ACCESS — only these accounts can open /admin.
 * Any other signed-in account is refused.
 *
 * ⚠️ Add your admin login email(s) here (lowercase), e.g.
 *    'admin@yourdomain.com',
 * Until at least one email is listed, NOBODY can open the admin panel.
 */
export const ADMIN_EMAILS = [
  'ashokaias.data@gmail.com',
];

export const isAdminEmail = (email) =>
  !!email && ADMIN_EMAILS.map((e) => e.trim().toLowerCase()).includes(email.trim().toLowerCase());

/** Public site address, used for share links and canonical URLs. */
export const SITE_URL = 'https://ashokaiasacademy.com';

/** WhatsApp number for blog CTAs (country code + number, digits only). */
export const WHATSAPP_NUMBER = '918822823003';

/**
 * BLOG — set to true when the blog is ready for visitors.
 * While false, visitors see "This page is under construction." on /blog,
 * but a signed-in admin can still preview everything.
 */
export const BLOG_LIVE = false;

/**
 * CLOUDINARY — blog images are uploaded straight from the admin panel.
 * Both values are safe to be public (the preset is unsigned and locked to
 * images in the ashoka/blog folder). NEVER put the API secret here.
 */
export const CLOUDINARY = {
  cloudName: 'ashokaiasacademy',
  uploadPreset: 'ashoka_blog',
};
