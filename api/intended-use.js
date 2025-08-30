const mockIntendedUse = {
  id: '1',
  title: 'Heeko – Intended Use',
  body: 'Heeko is a wellness & health tracking software (AI Health Journal). It lets users collect and review information related to sleep, stress, digestion, activity and lifestyle, and generates summaries to facilitate discussion with a healthcare professional. Heeko does not provide diagnosis or prescriptions. In case of severe or persistent symptoms, users must consult a professional or call emergency services (15/112).',
  version: 'v1.0',
  createdAt: new Date('2024-01-01').toISOString(),
  updatedAt: new Date('2024-01-01').toISOString()
};

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockIntendedUse);
  } else if (req.method === 'POST' || req.method === 'PUT') {
    const updated = {
      ...mockIntendedUse,
      ...req.body,
      updatedAt: new Date().toISOString()
    };
    res.status(200).json(updated);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}