import { db, riskRegister } from '../server/db/index.ts';
import { eq } from 'drizzle-orm';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      // Fetch all risks from database
      const risks = await db.select().from(riskRegister);
      res.status(200).json(risks);
      
    } else if (req.method === 'POST') {
      // Create new risk
      const riskData = {
        ...req.body,
        owner: req.body.owner || 'demo-user-123',
        initialScore: calculateRiskScore(req.body.severity, req.body.probability),
        residualScore: req.body.residualSeverity && req.body.residualProbability 
          ? calculateRiskScore(req.body.residualSeverity, req.body.residualProbability)
          : null
      };
      
      const [newRisk] = await db.insert(riskRegister).values(riskData).returning();
      res.status(201).json(newRisk);
      
    } else if (req.method === 'PUT') {
      // Update existing risk
      const { id, ...updateData } = req.body;
      if (!id) {
        return res.status(400).json({ error: 'Risk ID is required for updates' });
      }
      
      // Recalculate scores if severity/probability changed
      if (updateData.severity || updateData.probability) {
        updateData.initialScore = calculateRiskScore(
          updateData.severity || req.body.severity, 
          updateData.probability || req.body.probability
        );
      }
      
      if (updateData.residualSeverity || updateData.residualProbability) {
        updateData.residualScore = calculateRiskScore(
          updateData.residualSeverity, 
          updateData.residualProbability
        );
      }
      
      const [updatedRisk] = await db
        .update(riskRegister)
        .set(updateData)
        .where(eq(riskRegister.id, id))
        .returning();
        
      if (!updatedRisk) {
        return res.status(404).json({ error: 'Risk not found' });
      }
      
      res.status(200).json(updatedRisk);
      
    } else if (req.method === 'DELETE') {
      // Delete risk
      const { id } = req.query;
      if (!id) {
        return res.status(400).json({ error: 'Risk ID is required' });
      }
      
      const [deletedRisk] = await db
        .delete(riskRegister)
        .where(eq(riskRegister.id, id))
        .returning();
        
      if (!deletedRisk) {
        return res.status(404).json({ error: 'Risk not found' });
      }
      
      res.status(200).json({ message: 'Risk deleted successfully' });
      
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error in risks API:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

// Risk score calculation based on ISO 14971
function calculateRiskScore(severity, probability) {
  const severityMap = { 'S1': 1, 'S2': 2, 'S3': 3, 'S4': 4, 'S5': 5 };
  const probabilityMap = { 'P1': 1, 'P2': 2, 'P3': 3, 'P4': 4, 'P5': 5 };
  
  const s = severityMap[severity] || 1;
  const p = probabilityMap[probability] || 1;
  
  return s * p;
}