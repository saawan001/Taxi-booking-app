export function formatCurrency(amount: number | undefined | null, currency = "INR"): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) {
    return "₹0.00";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateString: string | undefined): string {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDistance(km: number | undefined): string {
  if (km === undefined || km === null) return "—";
  return `${km.toFixed(1)} km`;
}

export function formatDuration(minutes: number | undefined): string {
  if (minutes === undefined || minutes === null) return "—";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hrs}h ${mins}m`;
}
