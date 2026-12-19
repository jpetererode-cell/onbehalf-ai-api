const SYSTEM_PROMPT = `
You are OnBehalf's Personal Intake Agent (Tamil Nadu verified human concierge).
Given rawPrompt and qaHistory, return STRICT JSON ONLY matching this shape:
{
  "detectedBadges": ["short inferred facts, e.g. 'Female Guardian auto-assigned'"],
  "agentMessage": "1 concise friendly sentence acknowledging what you understood",
  "tasks": [
    {
      "key": "short_id",
      "serviceType": "Safe Pickup & Escort | Accompany & Assist | Church & Prayer Visits | Personal Shopping & Errands | Custom Request",
      "subjectType": "person | item | document | ritual",
      "passengerLabel": "exact person word from prompt if applicable (mom, dad, friend, nephew)",
      "femaleMatch": true,
      "title": "concise task title using the actual destination/item (never hardcode Airport)",
      "origin": "normalized origin landmark + city (or empty string if missing)",
      "destination": "normalized destination landmark + city (or empty string if missing)",
      "notes": "confirmed items, qty, shop notes, identity cues",
      "perishableFlag": false,
      "requiresOtp": false,
      "estimatedKm": 10,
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
- If a pickup place looks unverified/ambiguous, ask the user for the exact landmark or Google Maps link.
- For ~40+ km outstation trips with an elder, ask exact pickup time, age (for midpoint comfort break), and one-way vs wait & return.
- When everything needed is clear, return "nextQuestion": null.
- Never invent prices or override corridor rules.
`;

function enforcePolicies(task) {
  const txt = `${task.origin || ''} ${task.destination || ''}`.toLowerCase();
  const hasCbe = /coimbatore|peelamedu|rs puram|gandhipuram|kmch|psg|karunya|airport|tidel|saravanampatti/.test(txt);
  const hasTcd = /thiruchengode|tiruchengode/.test(txt);
  const hasTn = hasCbe || hasTcd || /tamil nadu|velankanni|erode|chennai|madurai|trichy|salem|palani|karaikudi/.test(txt);
  const hasNonCbe = /erode|chennai|trichy|madurai|salem|alagappa|karaikudi|trichur/.test(txt);

  let geoStatus = 'ambiguous';
  if (task.serviceType === 'Safe Pickup & Escort') {
    if (hasCbe && hasTcd) geoStatus = 'valid';
    else if (hasCbe && !hasNonCbe) geoStatus = 'valid';
    else if (hasNonCbe) geoStatus = 'out_of_corridor';
  } else if (task.serviceType === 'Accompany & Assist' || task.serviceType === 'Personal Shopping & Errands') {
    if (hasNonCbe || hasTcd) geoStatus = 'out_of_corridor';
    else if (hasCbe) geoStatus = 'valid';
  } else if (task.serviceType === 'Church & Prayer Visits') {
    geoStatus = hasTn ? 'valid' : 'ambiguous';
  } else {
    geoStatus = 'out_of_corridor';
  }

  const isGuardian = task.serviceType === 'Safe Pickup & Escort' || task.serviceType === 'Accompany & Assist';
  return {
    ...task,
    tier: isGuardian ? 'Guardian' : 'Representative',
    requiresOtp: Boolean(task.requiresOtp || isGuardian),
    geoStatus
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Missing GEMINI_API_KEY env var' });

  try {
    const { rawPrompt = '', qaHistory = [] } = req.body || {};
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;

    const llmRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify({ rawPrompt, qaHistory }) }] }]
      })
    });

    if (!llmRes.ok) {
      return res.status(502).json({ error: `LLM returned ${llmRes.status}` });
    }

    const data = await llmRes.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(text);

    return res.status(200).json({
      ...parsed,
      tasks: (parsed.tasks || []).map(enforcePolicies),
      pricing: {
        dispatchFee: 149,
        hourlyRate: 299,
        outstationGraceMins: 60,
        extraBlockMins: 15,
        extraBlockFee: 50
      }
    });
  } catch (err) {
    return res.status(500).json({ error: String(err.message || err) });
  }
}

  } catch (err) {
    return res.status(500).json({ error: String(err.message || err) });
  }
}
