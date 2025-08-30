export default function handler(req, res) {
  // Demo mode - just return success
  res.status(200).json({ 
    message: "Demo mode initialized successfully",
    timestamp: new Date().toISOString()
  });
}