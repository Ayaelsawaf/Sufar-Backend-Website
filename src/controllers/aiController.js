// src/controllers/aiController.js
// ============================================================
// Sufar AI Controller — يتصل بـ Railway AI ويجيب الفنادق من MongoDB
// ============================================================

const axios = require('axios');
const fs    = require('fs');
const path  = require('path');
const Hotel = require('../models/Hotel');
const Destination = require('../models/Destination');

// ── Railway URL من .env ───────────────────────────────────────
const RAILWAY_URL = process.env.AI_SERVICE_URL || 'https://sufar-production.up.railway.app';

// ── Load data files ──────────────────────────────────────────
const loadJson = (filename) => {
  const filePath = path.join(__dirname, '../../', filename);
  if (!fs.existsSync(filePath)) return [];
  try { return JSON.parse(fs.readFileSync(filePath, 'utf-8')); }
  catch { return []; }
};

const citiesDataset   = loadJson('citiesDataset.json');
const destinationData = loadJson('destination.json');

// ── Cities list ──────────────────────────────────────────────
const ALL_ACTIVITIES = [
  'religious','shopping','luxury','family','business',
  'beach','sea_view','relaxation','honeymoon','pool',
  'spa','historical','culture','city_walks','nightlife',
  'food','romantic','water_villa','nature','wellness',
];

const CITIES = [
  { name_en:'Cairo',          name_ar:'القاهرة',         activities:['historical','culture','shopping','city_walks','nightlife','food'],                  budget_level:'medium', best_duration:[2,3,4,5] },
  { name_en:'Alexandria',     name_ar:'الإسكندرية',      activities:['sea_view','historical','culture','city_walks','food','romantic'],                    budget_level:'medium', best_duration:[2,3,4] },
  { name_en:'Sharm El Sheikh',name_ar:'شرم الشيخ',       activities:['beach','sea_view','relaxation','honeymoon','pool','spa','family'],                   budget_level:'high',   best_duration:[3,4,5,6] },
  { name_en:'Hurghada',       name_ar:'الغردقة',         activities:['beach','sea_view','family','pool','spa','relaxation'],                               budget_level:'medium', best_duration:[3,4,5] },
  { name_en:'Luxor',          name_ar:'الأقصر',          activities:['historical','culture','relaxation','romantic','city_walks','nature'],                 budget_level:'medium', best_duration:[2,3,4,5] },
  { name_en:'Aswan',          name_ar:'أسوان',           activities:['historical','culture','relaxation','romantic','nature','city_walks'],                 budget_level:'medium', best_duration:[2,3,4,5,6,7] },
  { name_en:'Jeddah',         name_ar:'جدة',             activities:['sea_view','shopping','luxury','city_walks','food','honeymoon'],                       budget_level:'medium', best_duration:[2,3,4,5] },
  { name_en:'Makkah',         name_ar:'مكة',             activities:['religious','family','city_walks'],                                                   budget_level:'high',   best_duration:[2,3,4,5,6] },
  { name_en:'Madinah',        name_ar:'المدينة المنورة', activities:['religious','family','relaxation','city_walks'],                                       budget_level:'medium', best_duration:[2,3,4,5] },
  { name_en:'Riyadh',         name_ar:'الرياض',          activities:['business','luxury','shopping','city_walks','food'],                                   budget_level:'high',   best_duration:[2,3,4] },
  { name_en:'Dubai',          name_ar:'دبي',             activities:['luxury','shopping','city_walks','business','family','romantic'],                      budget_level:'high',   best_duration:[3,4,5] },
  { name_en:'Abu Dhabi',      name_ar:'أبو ظبي',         activities:['luxury','culture','family','city_walks','business'],                                  budget_level:'high',   best_duration:[2,3,4] },
  { name_en:'Doha',           name_ar:'الدوحة',          activities:['luxury','culture','shopping','food','city_walks'],                                    budget_level:'high',   best_duration:[2,3,4] },
  { name_en:'Beirut',         name_ar:'بيروت',           activities:['food','nightlife','culture','city_walks','shopping'],                                 budget_level:'medium', best_duration:[2,3,4] },
  { name_en:'Amman',          name_ar:'عمان',            activities:['historical','culture','food','city_walks','shopping'],                                budget_level:'medium', best_duration:[2,3,4] },
  { name_en:'Istanbul',       name_ar:'إسطنبول',         activities:['historical','culture','shopping','food','city_walks','romantic'],                     budget_level:'medium', best_duration:[3,4,5] },
  { name_en:'London',         name_ar:'لندن',            activities:['business','shopping','city_walks','historical','culture','food'],                     budget_level:'high',   best_duration:[3,4,5] },
  { name_en:'Paris',          name_ar:'باريس',           activities:['romantic','luxury','shopping','culture','historical','honeymoon'],                    budget_level:'high',   best_duration:[3,4,5,6] },
  { name_en:'Rome',           name_ar:'روما',            activities:['historical','culture','food','romantic','city_walks'],                                budget_level:'medium', best_duration:[3,4,5] },
  { name_en:'Barcelona',      name_ar:'برشلونة',         activities:['beach','culture','food','city_walks','nightlife'],                                    budget_level:'medium', best_duration:[3,4,5] },
  { name_en:'New York',       name_ar:'نيويورك',         activities:['business','shopping','city_walks','nightlife','food','culture'],                      budget_level:'high',   best_duration:[3,4,5] },
  { name_en:'Los Angeles',    name_ar:'لوس أنجلوس',      activities:['beach','shopping','city_walks','nightlife','food'],                                   budget_level:'high',   best_duration:[3,4,5] },
  { name_en:'Tokyo',          name_ar:'طوكيو',           activities:['culture','shopping','food','city_walks','historical'],                                budget_level:'high',   best_duration:[4,5,6] },
  { name_en:'Maldives',       name_ar:'المالديف',        activities:['water_villa','beach','sea_view','honeymoon','luxury','relaxation','spa','wellness'],   budget_level:'high',   best_duration:[4,5,6,7] },
];

// ── Cosine similarity ────────────────────────────────────────
const cosineSim = (a, b) => {
  const dot   = a.reduce((sum, v, i) => sum + v * b[i], 0);
  const normA = Math.sqrt(a.reduce((s, v) => s + v * v, 0));
  const normB = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
  return normA && normB ? dot / (normA * normB) : 0;
};

const toVec = (acts) => ALL_ACTIVITIES.map(a => acts.includes(a) ? 1 : 0);

// ── Recommend city (local fallback) ─────────────────────────
const recommendCity = (activities, budget, duration) => {
  const userVec = toVec(activities);
  const scored  = CITIES.map(city => {
    let score = cosineSim(userVec, toVec(city.activities));
    if (city.best_duration.includes(duration)) score += 0.10;
    if (city.budget_level === budget)          score += 0.10;
    else if (budget === 'high')                score += 0.05;
    return { city, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return { city: scored[0].city, score: Math.round(scored[0].score * 1000) / 1000 };
};

// ── Hotels from citiesDataset.json (static fallback) ────────
const getHotelsForCity = (cityName, topK = 3) => {
  for (const cityObj of citiesDataset) {
    if ((cityObj.city || '').toLowerCase() === cityName.toLowerCase()) {
      return (cityObj.hotels || [])
        .map(h => ({
          name:         h.name        || '',
          slug:         h.slug        || '',
          stars:        h.stars       || 4,
          rating:       h.rating      || 4.0,
          startingFrom: h.startingFrom || 0,
          locationType: h.locationType || '',
          facilities:   h.facilities  || [],
          images:       h.images      || [],
        }))
        .sort((a, b) => b.rating - a.rating)
        .slice(0, topK);
    }
  }
  return [];
};

// ── Hotels from MongoDB ──────────────────────────────────────
const getHotelsFromDB = async (cityName, topK = 3) => {
  try {
    const destination = await Destination.findOne({
      $or: [
        { name: { $regex: new RegExp(cityName, 'i') } },
        { slug: cityName.toLowerCase().replace(/\s+/g, '-') },
      ],
    });
    if (!destination) return [];

    const hotels = await Hotel.find({ destination: destination._id })
      .sort({ rating: -1 })
      .limit(topK)
      .select('name slug stars rating startingFrom locationType facilities images');

    return hotels.map(h => ({
      name:         h.name,
      slug:         h.slug,
      stars:        h.stars        || 4,
      rating:       h.rating       || 4.0,
      startingFrom: h.startingFrom || 0,
      locationType: h.locationType || '',
      facilities:   h.facilities   || [],
      images:       h.images       || [],
    }));
  } catch (e) {
    console.error('[getHotelsFromDB]', e.message);
    return [];
  }
};

// ── Build itinerary ──────────────────────────────────────────
const buildItinerary = (cityName, duration) => {
  const cityActivities = [];
  for (const dest of destinationData) {
    if ((dest.name || '').toLowerCase() === cityName.toLowerCase()) {
      (dest.activities || []).forEach(a => cityActivities.push(a.title));
      break;
    }
  }

  const fallback = [
    'Explore the city center','Visit local markets','Try local cuisine',
    'Free exploration','Relax at hotel','Evening walk','Cultural tour','Shopping time',
  ];

  const allOptions = [...new Set([...cityActivities, ...fallback])];

  const dayTitles = {
    1:'Arrival & First Impressions', 2:'Culture & Heritage', 3:'Exploration Day',
    4:'Leisure & Relaxation',        5:'Adventure Day',       6:'Local Experience',
    7:'Final Day',
  };

  return Array.from({ length: duration }, (_, i) => {
    const day  = i + 1;
    const acts = [];

    if (day === 1) acts.push({ name: 'Check-in at hotel and rest', type: 'hotel' });

    const start = i * 3;
    for (let j = 0; j < 3; j++) {
      const act = allOptions[(start + j) % allOptions.length];
      if (!acts.find(a => a.name === act)) acts.push({ name: act, type: 'attraction' });
    }

    if (day === duration) acts.push({ name: 'Check-out and prepare for departure', type: 'departure' });

    return { day, title: dayTitles[day] || `Day ${day}`, activities: acts };
  });
};

// ============================================================
// POST /api/ai/recommend
// ============================================================
exports.recommend = async (req, res) => {
  try {
    const {
      activities   = [],
      budget       = 'medium',
      duration     = 3,
      travelers    = 2,
      destination: userDest,
    } = req.body;

    const parsedDuration = parseInt(duration) || 3;

    // ── 1. اتصل بـ Railway AI ────────────────────────────────
    let aiData = null;
    try {
      const railwayRes = await axios.post(
        `${RAILWAY_URL}/recommend`,
        {
          activities: activities.length > 0 ? activities : ['city_walks'],
          budget,
          duration: parsedDuration,
          travelers,
        },
        { timeout: 15000 }
      );
      aiData = railwayRes.data;
      console.log('[Railway AI] respond OK:', aiData?.city?.name_en);
    } catch (railErr) {
      console.warn('[Railway AI] failed, using local fallback:', railErr.message);
    }

    // ── 2. لو Railway فشل أو ما رجعش city — استخدم local ──
    if (!aiData || !aiData.city) {
      let city, score;
      if (userDest?.trim()) {
        const match = CITIES.find(c =>
          c.name_en.toLowerCase().includes(userDest.trim().toLowerCase()) ||
          userDest.trim().toLowerCase().includes(c.name_en.toLowerCase()) ||
          c.name_ar === userDest.trim()
        );
        if (match) { city = match; score = 1.0; }
      }
      if (!city) {
        const r = recommendCity(activities.length > 0 ? activities : ['city_walks'], budget, parsedDuration);
        city  = r.city;
        score = r.score;
      }
      aiData = {
        city: { name_en: city.name_en, name_ar: city.name_ar, match_score: score },
      };
    }

    // ── 3. لو المستخدم كتب destination — override الـ AI city ─
    if (userDest?.trim()) {
      const match = CITIES.find(c =>
        c.name_en.toLowerCase().includes(userDest.trim().toLowerCase()) ||
        userDest.trim().toLowerCase().includes(c.name_en.toLowerCase()) ||
        c.name_ar === userDest.trim()
      );
      if (match) {
        aiData.city = { name_en: match.name_en, name_ar: match.name_ar, match_score: 1.0 };
      }
    }

    // ── 4. جيب الفنادق والـ itinerary ───────────────────────
    const cityName  = aiData.city?.name_en || '';
    const dbHotels  = await getHotelsFromDB(cityName);
    const itinerary = buildItinerary(cityName, parsedDuration);

    return res.json({
      city:      aiData.city,
      hotels:    dbHotels.length > 0 ? dbHotels : getHotelsForCity(cityName),
      itinerary: itinerary.length > 0 ? itinerary : (aiData.itinerary || []),
      meta:      { duration: parsedDuration, budget, travelers, activities },
    });

  } catch (err) {
    console.error('[/api/ai/recommend] Fatal:', err.message);
    return res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

// ============================================================
// POST /api/ai/chat
// ============================================================

// ── Pattern matching (fallback لو Railway فشل) ───────────────
const INTENTS = [
  { patterns: ['hello','hi','hey','good morning','good evening','مرحبا','أهلا','السلام'],
    response: { en: "Hello! I'm Sufar AI, your travel assistant. How can I help you today?", ar: "أهلاً! أنا مساعد سفر الذكي. كيف يمكنني مساعدتك اليوم؟" } },
  { patterns: ['flight','flights','fly','طيران','رحلة جوية'],
    response: { en: "I can help you find flights! Please go to the Flights section to search for available routes.", ar: "يمكنني مساعدتك في إيجاد رحلات طيران! توجه إلى قسم الرحلات للبحث عن الخيارات المتاحة." } },
  { patterns: ['hotel','hotels','stay','accommodation','فندق','فنادق','إقامة'],
    response: { en: "Looking for hotels? Check out our Hotels section with hundreds of options worldwide!", ar: "تبحث عن فنادق؟ تفقد قسم الفنادق لدينا مع مئات الخيارات حول العالم!" } },
  { patterns: ['visa','تأشيرة','travel document'],
    response: { en: "Visa requirements vary by country. I recommend checking the official embassy website for your destination country.", ar: "متطلبات التأشيرة تختلف حسب البلد. أنصح بمراجعة الموقع الرسمي للسفارة لبلد وجهتك." } },
  { patterns: ['destination','where to go','وجهة','أين أسافر'],
    response: { en: "We have amazing destinations! From Cairo's pyramids to Dubai's skyline and Maldives' beaches.", ar: "لدينا وجهات رائعة! من أهرامات القاهرة إلى أفق دبي وشواطئ المالديف." } },
  { patterns: ['budget','cheap','affordable','expensive','price','cost','ميزانية','سعر','تكلفة'],
    response: { en: "We have options for every budget! Use our AI Planner to get recommendations based on your budget.", ar: "لدينا خيارات لكل ميزانية! استخدم مخطط الرحلات الذكي للحصول على توصيات بناءً على ميزانيتك." } },
  { patterns: ['recommend','suggestion','best','أفضل','اقترح','توصية'],
    response: { en: "Try our AI Travel Planner! Enter your interests and budget and we'll create a personalized itinerary for you.", ar: "جرب مخطط الرحلات الذكي! أدخل اهتماماتك وميزانيتك وسنصنع لك خطة سفر مخصصة." } },
  { patterns: ['thank','thanks','شكرا','شكراً','مشكور'],
    response: { en: "You're welcome! Is there anything else I can help you with?", ar: "على الرحب والسعة! هل هناك أي شيء آخر يمكنني مساعدتك به؟" } },
  { patterns: ['bye','goodbye','مع السلامة','وداعاً'],
    response: { en: "Goodbye! Have a wonderful trip! ✈️", ar: "مع السلامة! رحلة موفقة! ✈️" } },
];

const matchIntent = (message) => {
  const msg = message.toLowerCase();
  for (const intent of INTENTS) {
    if (intent.patterns.some(p => msg.includes(p.toLowerCase()))) return intent.response;
  }
  return {
    en: "I'm here to help with your travel plans! Ask me about destinations, hotels, flights, or use our AI Planner for a personalized itinerary.",
    ar: "أنا هنا لمساعدتك في خطط سفرك! اسألني عن الوجهات أو الفنادق أو الرحلات أو استخدم مخطط الرحلات الذكي.",
  };
};

// ── Per-session chat history (in-memory) ────────────────────
const chatSessions = {};

// ── Groq API مباشرةً من Node ─────────────────────────────────
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_URL     = 'https://api.groq.com/openai/v1/chat/completions';

const GROQ_SYSTEM = `You are Sufar AI, a smart travel assistant for Sufar tourism website.

CRITICAL LANGUAGE RULE — NEVER BREAK THIS:
- If the user writes in Arabic → reply in Arabic ONLY. Zero English or any other language words.
- If the user writes in English → reply in English ONLY. Zero Arabic or any other language words.
- NEVER mix languages. NEVER use Russian, French, or any other language.

Response rules:
- Keep replies short and helpful (2-3 sentences max)
- For hotels or destinations → give 2-3 options immediately
- If question is very vague → ask ONE question only
- Never ask more than one question per reply
- Never say "of course" or "certainly" in every reply

Forbidden:
- Do not talk about anything unrelated to travel and tourism
- Do not give lists longer than 4 items`;

const callGroq = async (message, history = []) => {
  const hasArabic = /[\u0600-\u06FF]/.test(message);
  const langNote = hasArabic
    ? 'IMPORTANT: The user wrote in Arabic. Your entire response must be in Arabic only. Do not use any English, Russian, or other language words whatsoever.'
    : 'IMPORTANT: The user wrote in English. Your entire response must be in English only. Do not use any Arabic or other language words whatsoever.';

  const messages = [
    { role: 'system', content: GROQ_SYSTEM },
    { role: 'system', content: langNote },
    ...history.slice(-6),
    { role: 'user', content: message },
  ];

  const groqRes = await axios.post(
    GROQ_URL,
    { model: 'llama-3.3-70b-versatile', messages, max_tokens: 300, temperature: 0.5 },
    {
      headers: { Authorization: `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      timeout: 15000,
    }
  );

  return groqRes.data.choices?.[0]?.message?.content?.trim() || null;
};

exports.chat = async (req, res) => {
  try {
    const { message, language = 'en', session_id } = req.body;
    if (!message?.trim()) return res.status(400).json({ message: 'message is required' });

    const hasArabic = /[\u0600-\u06FF]/.test(message);
    const lang      = hasArabic ? 'ar' : language;

    // ── 1. جرب intent matching الأول ────────────────────────
    const intentResp = matchIntent(message);
    const isDefault  = intentResp.en.startsWith("I'm here to help");

    if (!isDefault) {
      const replyText = lang === 'ar' ? intentResp.ar : intentResp.en;
      return res.json({ tag: null, score: 1.0, response: intentResp, answer: replyText });
    }

    // ── 2. Groq API للأسئلة المعقدة ─────────────────────────
    if (GROQ_API_KEY) {
      try {
        const sessKey = session_id || 'default';
        const history = chatSessions[sessKey] || [];

        const replyText = await callGroq(message, history);

        if (replyText) {
          history.push({ role: 'user',      content: message   });
          history.push({ role: 'assistant', content: replyText });
          if (history.length > 10) history.splice(0, 2);
          chatSessions[sessKey] = history;

          const keys = Object.keys(chatSessions);
          if (keys.length > 500) delete chatSessions[keys[0]];

          return res.json({
            tag: null, score: 1.0,
            response: { en: replyText, ar: replyText },
            answer:   replyText,
          });
        }
      } catch (groqErr) {
        console.warn('[Groq]', groqErr.response?.data?.error?.message || groqErr.message);
      }
    }

    // ── 3. Fallback نهائي ────────────────────────────────────
    const fallback = lang === 'ar' ? intentResp.ar : intentResp.en;
    return res.json({ tag: null, score: 1.0, response: intentResp, answer: fallback });

  } catch (err) {
    console.error('[/api/ai/chat]', err.message);
    return res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

// ============================================================
// GET /api/ai/cities
// ============================================================
exports.getCities = async (req, res) => {
  res.json({ cities: CITIES.map(c => ({ name_en: c.name_en, name_ar: c.name_ar })) });
};

// ============================================================
// GET /api/ai/activities
// ============================================================
exports.getActivities = async (req, res) => {
  res.json({ activities: ALL_ACTIVITIES });
};