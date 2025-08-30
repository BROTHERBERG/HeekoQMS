// Demo data for risks
const mockRisks = [
  {
    id: '1',
    title: 'Data Privacy Breach',
    description: 'Risk of unauthorized access to patient health data',
    initialScore: 15,
    residualScore: 6,
    acceptable: true,
    status: 'Mitigated',
    owner: 'demo-user-123',
    createdAt: new Date('2024-01-15').toISOString(),
    updatedAt: new Date('2024-02-01').toISOString()
  },
  {
    id: '2',
    title: 'Algorithm Bias',
    description: 'Risk of AI recommendations showing bias across demographics',
    initialScore: 12,
    residualScore: 4,
    acceptable: true,
    status: 'Mitigated',
    owner: 'demo-user-123',
    createdAt: new Date('2024-01-10').toISOString(),
    updatedAt: new Date('2024-01-25').toISOString()
  },
  {
    id: '3',
    title: 'Device Malfunction',
    description: 'Risk of sensor malfunction leading to incorrect readings',
    initialScore: 18,
    residualScore: 9,
    acceptable: false,
    status: 'Under Review',
    owner: 'demo-user-123',
    createdAt: new Date('2024-02-01').toISOString(),
    updatedAt: new Date('2024-02-15').toISOString()
  }
];

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockRisks);
  } else if (req.method === 'POST') {
    const newRisk = {
      id: String(Date.now()),
      ...req.body,
      owner: 'demo-user-123',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    res.status(201).json(newRisk);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}