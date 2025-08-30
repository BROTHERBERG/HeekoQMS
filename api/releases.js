const mockReleases = [
  {
    id: '1',
    version: 'v1.2.0',
    description: 'Enhanced data visualization and bug fixes',
    releaseDate: new Date('2024-02-01').toISOString(),
    status: 'Released',
    createdAt: new Date('2024-01-25').toISOString()
  },
  {
    id: '2',
    version: 'v1.1.0', 
    description: 'Initial public release with core features',
    releaseDate: new Date('2024-01-15').toISOString(),
    status: 'Released',
    createdAt: new Date('2024-01-10').toISOString()
  }
];

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockReleases);
  } else if (req.method === 'POST') {
    const newRelease = {
      id: String(Date.now()),
      ...req.body,
      createdAt: new Date().toISOString()
    };
    res.status(201).json(newRelease);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}