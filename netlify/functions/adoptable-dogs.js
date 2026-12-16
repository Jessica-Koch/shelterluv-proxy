const { toReply } = require('../lib/fromApp');

const APP_DOGS = 'https://llr-api.onrender.com/dogs';

exports.handler = async function (event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  try {
    // Under Netlify's 10 second limit, so a slow answer is reported as ours.
    const response = await fetch(APP_DOGS, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`App error: ${response.status}`);
    const dogs = await response.json();
    // An answer that isn't a list must not read as "no dogs".
    if (!Array.isArray(dogs)) throw new Error('App sent no dog list');
    return { statusCode: 200, headers, body: JSON.stringify(toReply(dogs, new Date())) };
  } catch (error) {
    console.error('Error:', error);
    return { statusCode: 500, headers, body: JSON.stringify({ success: false, error: error.message }) };
  }
};
