// How buyers pay. GCash and Maya: they scan a QR code, which is the picture file in assets/pay/
// (gcash-qr.png, maya-qr.png). Replace those two files with the real QR codes from your own accounts.
// The account name and number shown beside the QR code, and the bank details, come from Vercel settings
// (not secret, buyers see them):  PAY_GCASH = Account name|Number   PAY_MAYA = Account name|Number
//                                 PAY_BANK = Bank|Account name|Account number
// While these are not set, clearly marked SAMPLE details are shown so the flow can be tested.
export function paymentMethods() {
  const part = (v, fallback) => String(v || fallback).split('|').map((s) => s.trim());
  const [gName, gNo] = part(process.env.PAY_GCASH, 'SAMPLE - Iskaparate Test|0917 000 0000');
  const [mName, mNo] = part(process.env.PAY_MAYA, 'SAMPLE - Iskaparate Test|0918 000 0000');
  const [bBank, bName, bNo] = part(process.env.PAY_BANK, 'SAMPLE - BDO Unibank|SAMPLE - Iskaparate Test|0012 3456 7890');
  return [
    { id: 'gcash', label: 'GCash', qr: '/assets/pay/gcash-qr.png', lines: [`Account name: ${gName}`, `GCash number: ${gNo}`] },
    { id: 'maya', label: 'Maya', qr: '/assets/pay/maya-qr.png', lines: [`Account name: ${mName}`, `Maya number: ${mNo}`] },
    { id: 'bank', label: 'Bank transfer', qr: null, lines: [`Bank: ${bBank}`, `Account name: ${bName}`, `Account number: ${bNo}`, 'Send by online banking or InstaPay / PESONet'] }
  ];
}
