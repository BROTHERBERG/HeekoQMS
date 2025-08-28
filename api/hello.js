export default function handler(req, res) {
  res.status(200).json({ 
    message: 'Hello World - Direct JS Function',
    timestamp: new Date().toISOString(),
    success: true
  });
}