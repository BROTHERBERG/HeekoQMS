const mockDisclaimers = [
  {
    id: '1',
    type: 'Medical Disclaimer',
    text: 'This app is not intended to diagnose, treat, cure, or prevent any disease. Always consult with a healthcare professional.',
    version: 'v1.0',
    active: true,
    createdAt: new Date('2024-01-01').toISOString()
  },
  {
    id: '2',
    type: 'Data Usage',
    text: 'Your data is processed in compliance with GDPR and healthcare privacy regulations.',
    version: 'v1.0', 
    active: true,
    createdAt: new Date('2024-01-01').toISOString()
  }
];

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockDisclaimers);
  } else if (req.method === 'POST') {
    const newDisclaimer = {
      id: String(Date.now()),
      ...req.body,
      createdAt: new Date().toISOString()
    };
    res.status(201).json(newDisclaimer);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}