import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: AI Insight Generator via Server-Side Gemini API
  app.post('/api/analyze-opportunity', async (req, res) => {
    try {
      const { opportunity, userProfile } = req.body;
      if (!opportunity) {
        return res.status(400).json({ error: 'Opportunity details are required.' });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        // Safe, highly detailed fallback for the user if they've not specified the API key in local settings
        return res.json({
          whyMatters: `${userProfile?.name || 'Friend'}, this aligns nicely with your career growth. Tap into ${opportunity.sponsor}'s prestige to elevate your profile in ${opportunity.tags?.slice(0, 2).join(' and ') || 'critical sub-fields'}.`,
          futureImpact: 'Completing this adds highly-regarded credentials to your resume, validating your technical skill and drive.',
          skillsToLearn: ['Objective Problem Solving', 'Sector-specific Domain Mastery', 'Presentation and Communication'],
          relatedPathways: 'Opens pathways directly towards specialized engineer roles inside institutions like Google, Microsoft, or McKinsey.',
          nextSteps: [
            `Navigate to ${opportunity.sponsor}'s landing portal and review deadlines.`,
            'Formulate a dedicated cover letter or project outline showcasing matching skills.',
            'Maintain progress checkmarks right here inside FutureLens.'
          ]
        });
      }

      const ai = new GoogleGenAI({ apiKey });

      const prompt = `
You are FutureLens AI, an elite career recommendation engineer, inspired by advanced recommendation platforms.
Analyze the following Opportunity for a User whose profile is provided.

OPPORTUNITY:
Sponsor: ${opportunity.sponsor}
Title: ${opportunity.title}
Category: ${opportunity.category}
Summary: ${opportunity.summary}
Eligibility: ${opportunity.eligibility}
Tags: ${opportunity.tags?.join(', ') || 'None'}

USER PROFILE:
Name: ${userProfile?.name || 'User'}
Education Stage: ${userProfile?.educationLevel || 'Not specified'}
Interests: ${userProfile?.interests?.join(', ') || 'Not specified'}
Dream Target Role: ${userProfile?.dreamRole || 'Not specified'}
Dream Target Companies: ${userProfile?.dreamCompanies?.join(', ') || 'Not specified'}
Career Goals: ${userProfile?.careerGoals || 'Not specified'}

Generate a hyper-personalized, visual and psychological career analysis for this user. Speak directly to them (e.g., "Soumi, this matches because...").
Respond ONLY with a JSON object. Do not include markdown tags (like \`\`\`json) outside the JSON text content. The response must be raw JSON conforming to this TypeScript interface:

interface AIAnalysis {
  whyMatters: string; // Hyper-personalized analysis (2-3 sentences max) on why this matters to this individual. Explicitly tie in their target dream companies, role, or interest tags.
  futureImpact: string; // Forward-looking analysis (2 sentences max) indicating future career path options.
  skillsToLearn: string[]; // Exactly 3-4 highly relevant technical/soft skills they should list or prepare.
  relatedPathways: string; // 1 concise sentence about high-value industries they will be qualified for.
  nextSteps: string[]; // Exactly 3 clear, chronological next steps to apply or prepare.
}
`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      const responseText = response.text || '';
      
      // Sanitise potential markdown wrapping
      let cleanJsonText = responseText.trim();
      if (cleanJsonText.startsWith('```json')) {
        cleanJsonText = cleanJsonText.substring(7);
      } else if (cleanJsonText.startsWith('```')) {
        cleanJsonText = cleanJsonText.substring(3);
      }
      if (cleanJsonText.endsWith('```')) {
        cleanJsonText = cleanJsonText.substring(0, cleanJsonText.length - 3);
      }
      cleanJsonText = cleanJsonText.trim();

      const parsedAnalysis = JSON.parse(cleanJsonText);
      res.json(parsedAnalysis);
    } catch (error: any) {
      console.error('Gemini API query failed:', error);
      res.status(500).json({ error: 'Failed to generate AI recommendation analysis', details: error.message });
    }
  });

  // Serve static assets / Vite Dev Server configurations
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[FutureLens] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
