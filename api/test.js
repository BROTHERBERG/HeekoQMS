export default function handler(req, res) {
  res.status(200).json({ 
    message: 'API working!',
    environment: {
      VERCEL: process.env.VERCEL || 'not set',
      NODE_ENV: process.env.NODE_ENV || 'not set',
      DATABASE_URL: process.env.DATABASE_URL ? 'set' : 'not set'
    },
    timestamp: new Date().toISOString()
  });
}