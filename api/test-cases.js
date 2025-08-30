const mockTestCases = [
  {
    id: '1',
    title: 'User Authentication Flow',
    description: 'Test login/logout functionality',
    result: 'Pass',
    testedBy: 'demo-user-123',
    createdAt: new Date('2024-01-15').toISOString()
  },
  {
    id: '2', 
    title: 'Data Encryption',
    description: 'Verify all sensitive data is encrypted at rest',
    result: 'Pass',
    testedBy: 'demo-user-123',
    createdAt: new Date('2024-01-20').toISOString()
  }
];

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockTestCases);
  } else if (req.method === 'POST') {
    const newTest = {
      id: String(Date.now()),
      ...req.body,
      testedBy: 'demo-user-123',
      createdAt: new Date().toISOString()
    };
    res.status(201).json(newTest);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}