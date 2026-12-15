type Profile = { name: string | null; phone: string | null; email: string | null };

const text = (value?: string | null) => value?.trim() || null;
const isInternalEmail = (email?: string | null): boolean => Boolean(email?.toLowerCase().endsWith('@cliente.app'));
const publicEmail = (value?: string | null) => isInternalEmail(text(value)) ? null : text(value);

/** Only pass a verified JWT subject and roles read server-side for that subject. */
export function buildRequester(userId: string, profile: Profile | null, roles: string[], sessionEmail?: string | null) {
  const role = roles.includes('super-admin') ? 'super-admin' : roles.includes('admin') ? 'admin' : null;
  if (!role) throw new Error('Apenas administradores podem enviar análises.');
  return {
    user_id: userId,
    nome: text(profile?.name),
    whatsapp: text(profile?.phone),
    email: publicEmail(profile?.email) ?? publicEmail(sessionEmail),
    role,
  };
}
