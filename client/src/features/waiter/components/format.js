export const rupees = (value) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
export const label = (status) => status.charAt(0) + status.slice(1).toLowerCase();
