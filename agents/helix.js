export default {
  id: 'helix',
  name: 'Helix Imaging Core',
  code: 'HI',
  instrument: 'Zeiss Axio Observer',
  location: 'Medical District',
  policy: 'FL-1 is required for standard sessions. Super-resolution sessions require FL-2.',
  training: (slot) => (slot.advanced ? 'FL-2' : 'FL-1'),
  slots: [
    { id: 'HI-201', start: '2027-06-15T13:00', hours: 2, price: 320 },
    { id: 'HI-202', start: '2027-06-16T10:00', hours: 3, price: 350, advanced: true },
  ],
}
