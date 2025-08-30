const mockGDPRRegister = [
  {
    id: '1',
    dataType: 'Health Metrics',
    purpose: 'Personal health tracking and insights',
    legalBasis: 'Consent',
    retention: '2 years after account deletion',
    processor: 'Heeko Health Inc.',
    createdAt: new Date('2024-01-01').toISOString()
  }
];

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockGDPRRegister);
  } else if (req.method === 'POST') {
    const newEntry = {
      id: String(Date.now()),
      ...req.body,
      createdAt: new Date().toISOString()
    };
    res.status(201).json(newEntry);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}