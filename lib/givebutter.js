const GIVEBUTTER_BASE = 'https://api.givebutter.com/v1';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Upstream sources (Shopify, Squarespace exports, Shelterluv CSVs) sometimes hand us
// blank, whitespace, or garbled values in the email field. A contact with no valid
// email is a contact with no way to reach them, so callers should skip it rather
// than send it to Givebutter.
function isValidEmail(value) {
  return typeof value === 'string' && EMAIL_PATTERN.test(value.trim());
}

function authHeaders(apiKey) {
  return {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

async function findContactByEmail(apiKey, email) {
  const url = new URL(`${GIVEBUTTER_BASE}/contacts`);
  url.searchParams.set('email', email);

  const res = await fetch(url, { headers: authHeaders(apiKey) });
  if (!res.ok) {
    throw new Error(`Givebutter GET contacts failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  return data.data && data.data.length > 0 ? data.data[0] : null;
}

async function createContact(apiKey, payload) {
  const res = await fetch(`${GIVEBUTTER_BASE}/contacts`, {
    method: 'POST',
    headers: authHeaders(apiKey),
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Givebutter POST contacts failed: ${res.status} ${JSON.stringify(data)}`);
  }

  return data;
}

async function updateContact(apiKey, contactId, payload) {
  const res = await fetch(`${GIVEBUTTER_BASE}/contacts/${contactId}`, {
    method: 'PUT',
    headers: authHeaders(apiKey),
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Givebutter PUT contacts/${contactId} failed: ${res.status} ${JSON.stringify(data)}`);
  }

  return data;
}

// Looks up the contact by email first (Givebutter's own dedup on POST is undocumented,
// so we check explicitly) and creates or updates accordingly.
async function upsertContactByEmail(
  apiKey,
  { email, firstName, lastName, phone, externalId, tags, address1, address2, city, state, zipcode, country }
) {
  if (!isValidEmail(email)) {
    throw new Error(`Refusing to send to Givebutter: no valid contact email ("${email}")`);
  }
  const normalizedEmail = email.trim();

  const payload = {
    primary_email: normalizedEmail,
    ...(firstName ? { first_name: firstName } : {}),
    ...(lastName ? { last_name: lastName } : {}),
    ...(phone ? { primary_phone: phone } : {}),
    ...(externalId ? { external_id: externalId } : {}),
    ...(tags && tags.length ? { tags } : {}),
    ...(address1 ? { primary_address_1: address1 } : {}),
    ...(address2 ? { primary_address_2: address2 } : {}),
    ...(city ? { primary_city: city } : {}),
    ...(state ? { primary_state: state } : {}),
    ...(zipcode ? { primary_zipcode: zipcode } : {}),
    ...(country ? { primary_country: country } : {}),
  };

  const existing = await findContactByEmail(apiKey, normalizedEmail);

  if (existing) {
    const contact = await updateContact(apiKey, existing.id, payload);
    return { action: 'updated', contact };
  }

  const contact = await createContact(apiKey, payload);
  return { action: 'created', contact };
}

module.exports = { findContactByEmail, createContact, updateContact, upsertContactByEmail, isValidEmail };
