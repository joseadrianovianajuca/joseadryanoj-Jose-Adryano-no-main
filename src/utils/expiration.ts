export interface ExpirationStatus {
  status: 'expired' | 'warning' | 'ok';
  text: string;
  colorClass: string;
}

export function getExpirationStatus(expiryDate?: string): ExpirationStatus | null {
  if (!expiryDate) return null;
  
  const now = new Date();
  const expDate = new Date(expiryDate);
  const diffTime = expDate.getTime() - now.getTime();
  const Math_ceil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  const diffDays = Math_ceil;

  if (diffDays < 0) {
    return { status: 'expired', text: 'Vencido', colorClass: 'bg-red-100 text-red-700 border-red-200' };
  } else if (diffDays <= 30) {
    return { status: 'warning', text: `Vence em ${diffDays} dias`, colorClass: 'bg-orange-100 text-orange-700 border-orange-200' };
  } else if (diffDays <= 180) { // approx 6 months
    const diffMonths = Math.floor(diffDays / 30);
    return { status: 'warning', text: `Vence em ${diffMonths} ${diffMonths === 1 ? 'mês' : 'meses'}`, colorClass: 'bg-yellow-100 text-yellow-700 border-yellow-200' };
  }
  
  return null;
}
