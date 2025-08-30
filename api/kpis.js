export default function handler(req, res) {
  const mockKPIs = {
    openHighRisks: 1,
    overdueCAPAs: 2,
    pendingApprovals: 3,
    docsToReview: 5
  };

  res.status(200).json(mockKPIs);
}