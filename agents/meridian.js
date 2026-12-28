export default {
  id: 'meridian',
  name: 'Meridian BioLab',
  code: 'MB',
  instrument: 'Nikon Eclipse Ti2',
  location: 'North Campus',
  policy: 'Independent use requires FL-1. Evening sessions include a service surcharge.',
  training: () => 'FL-1',
  slots: [
    { id: 'MB-101', start: '2027-06-15T09:00', hours: 2, price: 280 },
    { id: 'MB-102', start: '2027-06-15T18:00', hours: 2, price: 460 },
  ],
}
