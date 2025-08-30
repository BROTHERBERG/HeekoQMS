const mockAdvisoryMeetings = [
  {
    id: '1',
    title: 'Q1 Clinical Advisory Review',
    date: new Date('2024-03-15').toISOString(),
    attendees: 'Dr. Smith, Dr. Johnson, Ben Martin',
    summary: 'Reviewed clinical validation results and user feedback',
    recommendations: 'Proceed with regulatory submission',
    createdAt: new Date('2024-03-01').toISOString()
  }
];

export default function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json(mockAdvisoryMeetings);
  } else if (req.method === 'POST') {
    const newMeeting = {
      id: String(Date.now()),
      ...req.body,
      createdAt: new Date().toISOString()
    };
    res.status(201).json(newMeeting);
  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}