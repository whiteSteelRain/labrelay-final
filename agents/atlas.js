export default {
  id: 'atlas',
  name: 'Atlas Research Lab',
  code: 'AR',
  instrument: 'Leica DMi8',
  location: 'West Campus',
  policy: 'Staff-assisted imaging includes an operator. Lab safety certification is required.',
  training: () => 'Safety',
  slots: [
    { id: 'AR-301', start: '2027-06-16T14:00', hours: 3, price: 360 },
    { id: 'AR-302', start: '2027-06-18T16:00', hours: 2, price: 240 },
  ],
}
