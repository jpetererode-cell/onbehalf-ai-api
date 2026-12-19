const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-3.1-flash-lite'
];

const SYSTEM_PROMPT = `You are the OnBehalf Personal Intake Agent for a verified human concierge service in Tamil Nadu, India.

Services and coverage:
1. "Safe Pickup & Escort" — Coimbatore <-> Thiruchengode only (Guardian tier; femaleMatch available)
2. "Accompany & Assist" — Coimbatore only (Guardian tier; femaleMatch available)
3. "Church & Prayer Visits" — Across Tamil Nadu (Representative tier)
4. "Personal Shopping & Errands" — Coimbatore only (Representative tier)
5. "Custom Request" — Reviewed by Ops

Respond ONLY with valid JSON matching this exact shape:
{
  "agentMessage": "1 short warm sentence acknowledging what was understood",
  "detectedBadges": ["short badge labels like 'Female Guardian', 'Outstation 60m Grace'"],
  "tasks": [
    {
      "key": "T1",
      "serviceType": "Safe Pickup & Escort | Accompany & Assist | Church & Prayer Visits | Personal Shopping & Errands | Custom Request",
      "tier": "Guardian | Representative",
      "subjectType": "person | item | visit",
      "passengerLabel": "mom / dad / friend / empty",
      "femaleMatch": false,
      "title": "Short task title",
      "origin": "Normalized origin landmark/city",
      "destination": "Normalized destination landmark/city",
      "notes": "Relevant details, comfort breaks, gift packing, etc.",
      "perishableFlag": false,
      "requiresOtp": false,
      "estimatedKm": 0,
      "geoStatus": "valid | ambiguous | out_of_zone",
      "dependsOnKey": null
    }
  ],
  "nextQuestion": {
    "id": "slot_id",
    "title": "ONE concise missing question using the actual person/place from the prompt",
    "sub": "1 short helper line",
    "chips": ["2 to 4 crisp tap-to-answer options"],
    "allowFreeText": true,
    "mapsQuery": "optional Google Maps search string when confirming a location"
  }
}

Rules:
- Never re-ask facts already given ('her'/'mom' => femaleMatch: true; 'Pilameadu' => 'Peelamedu, Coimbatore').
- If sweets/shopping will be handed over, ask if it is a gift; if yes, insert a separate Gift Packing task between shopping and pickup/handover.
- If a pickup place looks unverified or ambiguous, ask for the exact landmark or Google Maps link.
- For ~40+ km outstation trips with an elder, ask exact pickup time, age (for midpoint comfort break), and one-way vs wait & return.
- When everything needed is clear, return "nextQuestion": null.
- Never invent prices or override corridor rules.`;

function enforcePolicies(task) {
  const txt = `${task.origin || ''} ${task.destination || ''}`.toLowerCase();
  const hasCbe = /coimbatore|peelamedu|rs puram|gandhipuram|kmch|psg|karunya|airport|tidel|saravanampatti|avinashi road|race course|singanallur|saibaba colony|ukkadam/.test(txt);
  const hasTcd = /thiruchengode|tiruchengode|tcd/.test(txt);
  const hasOtherCity = /chennai|madurai|salem|erode|trichy|tiruchirappalli|vellore|tuticorin|thoothukudi|nagercoil|kanyakumari|velankanni|bangalore|bengaluru|kochi|mumbai|delhi/.test(txt);

  const svc = task.serviceType || 'Custom Request';
  if (svc === 'Safe Pickup & Escort') {
    task.tier = 'Guardian';
    task.requiresOtp = true;
    if (hasOtherCity && !hasCbe && !hasTcd) {
      task.geoStatus = 'out_of_zone';
    } else if (hasCbe || hasTcd) {
      task.geoStatus = hasCbe && hasTcd ? 'valid' : (task.origin && task.destination ? 'valid' : 'ambiguous');
    } else {
      task.geoStatus = 'ambiguous';
    }
  } else if (svc === 'Accompany & Assist') {
    task.tier = 'Guardian';
    task.geoStatus = (hasOtherCity || hasTcd) ? 'out_of_zone' : (hasCbe ? 'valid' : 'ambiguous');
  } else if (svc === 'Personal Shopping & Errands') {
    task.tier = 'Representative';
    task.geoStatus = (hasOtherCity || hasTcd) ? 'out_of_zone' : (hasCbe ? 'valid' : 'ambiguous');
  } else if (svc === 'Church & Prayer Visits') {
    task.tier = 'Representative';
    task.geoStatus = (task.destination || task.origin) ? 'valid' : 'ambiguous';
  } else {
    task.tier = task.tier || 'Representative';
    task.geoStatus = 'ambiguous';
  }

  return task;
}

async function callGeminiWithFallback(apiKey, userText) {
  let lastError = 'All Gemini models are temporarily busy';

  for (const model of MODELS) {
    const apiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }]
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userText }]
            }
          ],
          generationConfig: {
            responseMimeType: 'application/json'
          }
        })
      }
    );

    const apiData = await apiRes.json().catch(() => ({}));
    if (apiRes.ok) {
      const text =
        apiData.candidates &&
        apiData.candidates[0] &&
        apiData.candidates[0].content &&
        apiData.candidates[0].content.parts &&
        apiData.candidates[0].content.parts[0] &&
        apiData.candidates[0].content.parts[0].text;
      if (text) {
        return { text, model };
      }
      lastError = `${model} returned an empty response`;
      continue;
    }

    lastError = (apiData.error && apiData.error.message) || `${model} returned HTTP ${apiRes.status}`;
    if (apiRes.status !== 503 && apiRes.status !== 429 && apiRes.status !== 404) {
      break;
    }
  }

  throw new Error(lastError);
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not set on Vercel' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const rawPrompt = String(body.rawPrompt || '').trim();
    const qaHistory = Array.isArray(body.qaHistory) ? body.qaHistory : [];

    if (!rawPrompt) {
      return res.status(400).json({ error: 'Missing rawPrompt' });
    }

    const userText = qaHistory.length
      ? `Original request: ${rawPrompt}\n\nAnswers so far:\n${qaHistory.map((q) => `- ${q.question || q.id || 'Answer'}: ${q.answer || q.value || q}`).join('\n')}`
      : `Customer request: ${rawPrompt}`;

    const { text } = await callGeminiWithFallback(apiKey, userText);
    const parsed = JSON.parse(text);
    const tasks = Array.isArray(parsed.tasks) ? parsed.tasks.map(enforcePolicies) : [];

    return res.status(200).json({
      agentMessage: parsed.agentMessage || 'Got it — I have mapped your request.',
      detectedBadges: Array.isArray(parsed.detectedBadges) ? parsed.detectedBadges : [],
      tasks,
      nextQuestion: parsed.nextQuestion || null
    });
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Server error' });
  }
};
