const mockSettings = {
  id: '1',
  companyName: 'Heeko',
  companyAddress: 'Paris, France',
  ceSignerName: 'Ben Martin',
  ceSignerTitle: 'CEO',
  emergencyNumbers: '15/112',
  createdAt: new Date('2024-01-01').toISOString(),
  updatedAt: new Date('2024-01-01').toISOString()
};

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockSettings);
  } else if (req.method === 'POST' || req.method === 'PUT') {
    const updatedSettings = {
      ...mockSettings,
      ...req.body,
      updatedAt: new Date().toISOString()
    };
    res.status(200).json(updatedSettings);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}