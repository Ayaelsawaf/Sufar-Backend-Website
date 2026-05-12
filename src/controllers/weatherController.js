const axios = require('axios');

const bestTimeMap = {
  'cairo':             'October to April',
  'alexandria':        'April to October',
  'sharm-el-sheikh':   'March to May, September to November',
  'hurghada':          'March to May, September to November',
  'luxor':             'October to February',
  'aswan':             'October to February',
  'dubai':             'November to March',
  'abu-dhabi':         'November to March',
  'jeddah':            'November to February',
  'riyadh':            'October to March',
  'makkah':            'November to February',
  'al-madinah':        'November to February',
  'doha':              'November to February',
  'beirut':            'June to September',
  'amman':             'March to May, September to November',
  'istanbul':          'April to May, September to October',
  'london':            'June to August',
  'paris':             'June to August',
  'rome':              'April to June, September to October',
  'barcelona':         'May to June, September to October',
  'new-york':          'April to June, September to November',
  'los-angeles':       'March to May, September to November',
  'tokyo':             'March to May, September to November',
  'maldives':          'November to April',
};

// Static fallback weather per city (used when no API key)
const staticWeatherMap = {
  'cairo':           { temperature: 32, feelsLike: 30, humidity: 35, description: 'sunny and dry',        climate: 'Tropical Hot'    },
  'alexandria':      { temperature: 26, feelsLike: 25, humidity: 65, description: 'mild sea breeze',      climate: 'Warm & Sunny'    },
  'sharm-el-sheikh': { temperature: 30, feelsLike: 28, humidity: 40, description: 'clear skies',          climate: 'Tropical Hot'    },
  'hurghada':        { temperature: 29, feelsLike: 27, humidity: 42, description: 'sunny',                climate: 'Tropical Hot'    },
  'luxor':           { temperature: 35, feelsLike: 33, humidity: 20, description: 'hot and dry',          climate: 'Tropical Hot'    },
  'aswan':           { temperature: 36, feelsLike: 34, humidity: 18, description: 'very hot and dry',     climate: 'Tropical Hot'    },
  'dubai':           { temperature: 33, feelsLike: 36, humidity: 60, description: 'hot and humid',        climate: 'Tropical Hot'    },
  'abu-dhabi':       { temperature: 32, feelsLike: 35, humidity: 58, description: 'hot and humid',        climate: 'Tropical Hot'    },
  'jeddah':          { temperature: 31, feelsLike: 34, humidity: 62, description: 'warm and humid',       climate: 'Tropical Hot'    },
  'riyadh':          { temperature: 34, feelsLike: 32, humidity: 15, description: 'hot and dry',          climate: 'Tropical Hot'    },
  'makkah':          { temperature: 33, feelsLike: 35, humidity: 45, description: 'hot',                  climate: 'Tropical Hot'    },
  'al-madinah':      { temperature: 30, feelsLike: 29, humidity: 30, description: 'warm and dry',         climate: 'Tropical Hot'    },
  'doha':            { temperature: 32, feelsLike: 35, humidity: 55, description: 'hot and humid',        climate: 'Tropical Hot'    },
  'beirut':          { temperature: 24, feelsLike: 23, humidity: 68, description: 'warm Mediterranean',   climate: 'Warm & Sunny'    },
  'amman':           { temperature: 22, feelsLike: 21, humidity: 45, description: 'mild and pleasant',    climate: 'Mild & Pleasant' },
  'istanbul':        { temperature: 18, feelsLike: 17, humidity: 70, description: 'mild and cloudy',      climate: 'Mild & Pleasant' },
  'london':          { temperature: 14, feelsLike: 12, humidity: 75, description: 'cloudy with showers',  climate: 'Cool'            },
  'paris':           { temperature: 16, feelsLike: 15, humidity: 72, description: 'partly cloudy',        climate: 'Mild & Pleasant' },
  'rome':            { temperature: 22, feelsLike: 21, humidity: 60, description: 'warm and sunny',       climate: 'Warm & Sunny'    },
  'barcelona':       { temperature: 21, feelsLike: 20, humidity: 65, description: 'pleasant and sunny',   climate: 'Warm & Sunny'    },
  'new-york':        { temperature: 15, feelsLike: 13, humidity: 60, description: 'partly cloudy',        climate: 'Mild & Pleasant' },
  'los-angeles':     { temperature: 22, feelsLike: 21, humidity: 55, description: 'sunny and warm',       climate: 'Warm & Sunny'    },
  'tokyo':           { temperature: 19, feelsLike: 18, humidity: 65, description: 'mild and clear',       climate: 'Mild & Pleasant' },
  'maldives':        { temperature: 29, feelsLike: 32, humidity: 78, description: 'tropical and humid',   climate: 'Tropical Hot'    },
};

const getClimateDesc = (temp) => {
  if (temp >= 30) return 'Tropical Hot';
  if (temp >= 25) return 'Warm & Sunny';
  if (temp >= 18) return 'Mild & Pleasant';
  if (temp >= 10) return 'Cool';
  return 'Cold';
};

exports.getWeather = async (req, res) => {
  const { city, slug } = req.query;

  const key = (slug || city || '').toLowerCase().replace(/\s+/g, '-');
  const bestTime = bestTimeMap[key] || 'Year-round';
  const staticData = staticWeatherMap[key] || null;

  try {
    if (!city) {
      return res.status(400).json({ message: 'city is required' });
    }

    const apiKey = process.env.OPENWEATHER_API_KEY;

    // No API key — return static data
    if (!apiKey || apiKey === 'your_key_here') {
      if (staticData) {
        return res.json({
          city,
          temperature: staticData.temperature,
          feelsLike: staticData.feelsLike,
          humidity: staticData.humidity,
          description: staticData.description,
          climate: staticData.climate,
          bestTime,
          icon: null,
        });
      }
      return res.json({
        city,
        temperature: null,
        description: 'Weather data unavailable',
        climate: '',
        bestTime,
        icon: null,
      });
    }

    const response = await axios.get(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`
    );

    const { main, weather } = response.data;
    const temp = Math.round(main.temp);

    res.json({
      city,
      temperature: temp,
      feelsLike: Math.round(main.feels_like),
      humidity: main.humidity,
      description: weather[0].description,
      climate: getClimateDesc(temp),
      bestTime,
      icon: `https://openweathermap.org/img/wn/${weather[0].icon}@2x.png`
    });

  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(404).json({ message: 'City not found' });
    }

    if (error.response?.status === 401 || error.response?.status === 403) {
      return res.json({
        city,
        temperature: null,
        description: 'Weather data unavailable',
        climate: '',
        bestTime,
        icon: null
      });
    }
    res.status(500).json({ message: error.message });
  }
};