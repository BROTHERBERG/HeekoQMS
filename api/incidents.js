const mockIncidents = [
  {
    id: '1',
    title: 'Login System Timeout',
    description: 'Users experiencing login timeouts during peak hours',
    severity: 'Medium',
    status: 'Resolved',
    owner: 'demo-user-123',
    createdAt: new Date('2024-02-10').toISOString(),
    resolvedAt: new Date('2024-02-12').toISOString()
  }
];

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockIncidents);
  } else if (req.method === 'POST') {
    const newIncident = {
      id: String(Date.now()),
      ...req.body,
      owner: 'demo-user-123',
      createdAt: new Date().toISOString()
    };
    res.status(201).json(newIncident);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}