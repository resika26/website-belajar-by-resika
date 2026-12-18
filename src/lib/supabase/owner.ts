export function isAllowedOwnerEmail(email: string | undefined | null): boolean {
  const allowed = process.env.ALLOWED_USER_EMAIL?.trim().toLowerCase();
  if (!allowed || allowed === 'email-anda@contoh.com') return false;
  return (email ?? '').trim().toLowerCase() === allowed;
}
