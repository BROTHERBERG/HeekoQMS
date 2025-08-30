const mockPMSFeedback = [
  {
    id: '1',
    source: 'User Survey',
    feedback: 'App is very helpful for tracking health metrics',
    sentiment: 'Positive',
    category: 'Usability',
    date: new Date('2024-02-15').toISOString(),
    owner: 'demo-user-123'
  },
  {
    id: '2',
    source: 'App Store Review',
    feedback: 'Would like more customization options',
    sentiment: 'Neutral',
    category: 'Feature Request',
    date: new Date('2024-02-10').toISOString(),
    owner: 'demo-user-123'
  }
];

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockPMSFeedback);
  } else if (req.method === 'POST') {
    const newFeedback = {
      id: String(Date.now()),
      ...req.body,
      owner: 'demo-user-123',
      date: new Date().toISOString()
    };
    res.status(201).json(newFeedback);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}