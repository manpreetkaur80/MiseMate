import { jsPDF } from 'jspdf';

// The built-in PDF fonts have no rupee sign, so amounts are written as "Rs.".
const rs = (n) => `Rs. ${Number(n || 0).toFixed(2)}`;

/** Creates and downloads a PDF receipt for a paid bill. */
export function downloadReceipt({ restaurant = {}, bill }) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a5' });
  const left = 14;
  const right = 134;
  let y = 18;
  const space = (mm) => { y += mm; if (y > 195) { pdf.addPage(); y = 18; } };
  const center = (text, size = 10) => {
    pdf.setFontSize(size);
    for (const line of pdf.splitTextToSize(String(text), right - left)) { pdf.text(line, 74, y, { align: 'center' }); space(size * 0.5); }
  };
  const row = (name, value, bold = false) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(bold ? 12 : 10);
    const lines = pdf.splitTextToSize(name, 80);
    pdf.text(String(value), right, y, { align: 'right' });
    for (const line of lines) { pdf.text(line, left, y); space(6); }
  };
  const rule = () => { pdf.line(left, y - 3, right, y - 3); space(3); };

  pdf.setFont('helvetica', 'bold');
  center(restaurant.name || 'MiseMate', 16);
  pdf.setFont('helvetica', 'normal');
  if (restaurant.address) center(restaurant.address, 9);
  if (restaurant.phone) center(`Phone: ${restaurant.phone}`, 9);
  space(3);
  center('PAYMENT RECEIPT', 11);
  rule();
  row('Order', bill.orderNumber);
  row('Table', bill.tableNumber);
  row('Paid on', new Date(bill.paidAt || Date.now()).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }));
  row('Paid by', bill.method);
  if (bill.reference) row('Reference', bill.reference);
  rule();
  for (const item of bill.items) row(`${item.quantity} x ${item.name}`, rs(item.quantity * item.unitPrice));
  rule();
  row('Subtotal', rs(bill.subtotal));
  if (bill.discount > 0) row('Discount', `- ${rs(bill.discount)}`);
  row('Tax', rs(bill.tax));
  row('Total paid', rs(bill.total), true);
  if (bill.saved > 0) row('You saved (before tax)', rs(bill.saved), true);
  space(6);
  pdf.setFont('helvetica', 'normal');
  if (bill.reference?.startsWith('pay_')) center('Razorpay test mode: no real money was moved.', 8);
  center('Thank you for dining with us!', 10);
  pdf.save(`receipt-${bill.orderNumber}.pdf`);
}
