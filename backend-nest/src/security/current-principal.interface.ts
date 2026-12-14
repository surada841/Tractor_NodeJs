export interface CurrentPrincipal {
  userId: string;
  role: string;
  businessId: string | null;
  email: string;
  name: string;
}

export function isSuperAdmin(p: CurrentPrincipal): boolean {
  return p.role === 'SUPER_ADMIN';
}

export function isBusinessOwner(p: CurrentPrincipal): boolean {
  return p.role === 'BUSINESS_OWNER';
}
