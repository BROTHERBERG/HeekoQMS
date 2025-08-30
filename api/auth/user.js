export default function handler(req, res) {
  // Demo mode - return a mock user
  res.status(200).json({
    id: 'demo-user-123',
    email: 'demo@heeko.com',
    firstName: 'Demo',
    lastName: 'User',
    role: 'admin',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });
}