const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { google } = require("googleapis");
const { OpenAI } = require("openai");
const cors = require("cors")({ origin: true });
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");


if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();

// === 🔐 Secrets ===
const OPENAI_API_KEY = defineSecret("OPENAI_API_KEY");
const CLIENT_ID = defineSecret("CLIENT_ID");
const CLIENT_SECRET = defineSecret("CLIENT_SECRET");
const REDIRECT_URI = defineSecret("REDIRECT_URI");

// === 🌐 Gmail OAuth Scopes ===
const GMAIL_SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];

// === 🧹 Helpers ===

const redact = (text = "", maxLen = 500) => {
  let t = String(text);
  t = t.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[redacted-email]");
  t = t.replace(/\b(?:\+?\d[\d\s.-]{7,}\d)\b/g, "[redacted-phone]");
  t = t.replace(/\bhttps?:\/\/\S+/gi, "[redacted-url]");
  return t.trim().slice(0, maxLen);
};

const formatToYMD = (isoOrMillis) => {
  const d = new Date(isoOrMillis);
  return d.toISOString().split("T")[0];
};

const normalizeStatus = (raw) => {
  const s = String(raw || "").toLowerCase();
  if (/interview|assessment|invite|schedule/.test(s)) return "Interview";
  if (/declined|unsuccessful|rejected|not selected|regret to inform/.test(s))
    return "Declined";
  if (/closed|withdrawn/.test(s)) return "Job Closed";
  return "Applied";
};

const normalizePlatform = (raw) => {
  const p = String(raw || "").toLowerCase();
  if (p.includes("linkedin")) return "LinkedIn";
  if (p.includes("indeed")) return "Indeed";
  if (p.includes("glassdoor")) return "Glassdoor";
  if (p.includes("workday")) return "Workday";
  if (p.includes("greenhouse") || p.includes("lever")) return "Company Website";
  if (p.includes("office angels") || p.includes("angel")) return "Company Website";
  return "Company Website";
};

const cleanText = (t) =>
  String(t || "")
    .replace(/posted on[:\s]*\d{1,2}\/\d{1,2}\/\d{2,4}/i, "")
    .replace(/\s+/g, " ")
    .trim();

// === 🧠 Local Heuristics ===
const localHeuristics = ({ subject = "", snippet = "", from = "" }) => {
  const txt = `${subject} ${snippet} ${from}`.toLowerCase();

  let status = "Applied";
  if (
    /(thank you.*applying|application received|we'?ve received|confirmation of your application|thanks for your interest|profile has been created)/i.test(
      txt
    )
  )
    status = "Applied";
  else if (
    /(interview|assessment|invite|shortlist|next steps|schedule|confirm your availability|we'?d like to speak|we'?d like to invite)/i.test(
      txt
    )
  )
    status = "Interview";
  else if (
    /(regret to inform|sorry to inform|not selected|unsuccessful|declined|not moving forward|application closed|position filled|application was not successful|thank you for your interest)/i.test(
      txt
    )
  )
    status = "Declined";

  let platform = "Company Website";
  if (txt.includes("linkedin")) platform = "LinkedIn";
  else if (txt.includes("indeed")) platform = "Indeed";
  else if (txt.includes("glassdoor")) platform = "Glassdoor";
  else if (txt.includes("workday")) platform = "Workday";
  else if (txt.includes("greenhouse") || txt.includes("lever"))
    platform = "Company Website";

  return { position: "Unknown", company: "Unknown", platform, status };
};

// === ☁️ 1. Get Gmail Auth URL ===
exports.getGmailAuthUrl = onRequest(
  { region: "us-central1", secrets: [CLIENT_ID, CLIENT_SECRET, REDIRECT_URI] },
  async (req, res) => {
    cors(req, res, async () => {
      try {
        const { userId = "" } = req.query;
        const oauth2Client = new google.auth.OAuth2(
          CLIENT_ID.value(),
          CLIENT_SECRET.value(),
          REDIRECT_URI.value()
        );
        const authUrl = oauth2Client.generateAuthUrl({
          access_type: "offline",
          prompt: "consent",
          scope: ["https://www.googleapis.com/auth/gmail.readonly"],
          state: encodeURIComponent(JSON.stringify({ userId })),
        });
        return res.json({ authUrl });
      } catch (err) {
        logger.error("❌ getGmailAuthUrl failed:", err.message);
        return res.status(500).json({ error: "Failed to create auth URL" });
      }
    });
  }
);

// === ☁️ 2. Exchange OAuth Code & Store Refresh Token ===
exports.exchangeGmailCode = onRequest(
  { region: "us-central1", secrets: [CLIENT_ID, CLIENT_SECRET, REDIRECT_URI] },
  async (req, res) => {
    cors(req, res, async () => {
      try {
        const code = (req.body && req.body.code) || req.query.code;
        let userId = (req.body && req.body.userId) || req.query.userId || null;
        if (!code) return res.status(400).json({ error: "Missing 'code'." });

        const stateRaw = (req.body && req.body.state) || req.query.state;
        if (stateRaw) {
          try {
            const parsed = JSON.parse(decodeURIComponent(stateRaw));
            if (parsed.userId) userId = parsed.userId;
          } catch (_) { }
        }
        if (!userId) return res.status(400).json({ error: "Missing 'userId'." });

        const oauth2Client = new google.auth.OAuth2(
          CLIENT_ID.value(),
          CLIENT_SECRET.value(),
          REDIRECT_URI.value()
        );
        const { tokens } = await oauth2Client.getToken(code);
        if (!tokens.refresh_token) {
          logger.warn("⚠️ No refresh_token returned — user may have authorized already.");
          return res
            .status(409)
            .json({ error: "No refresh token returned. Ask user to re-consent." });
        }

        await db.collection("users").doc(userId).set(
          { refreshToken: tokens.refresh_token, gmailLinked: true },
          { merge: true }
        );
        return res.json({ ok: true });
      } catch (err) {
        logger.error("❌ exchangeGmailCode failed:", err.message);
        return res.status(500).json({ error: "Token exchange failed" });
      }
    });
  }
);

// === 🧠 Shared job processing helper ===
const processEmailToJob = async (gmail, openai, m, userId) => {
  const msg = await gmail.users.messages.get({
    userId: "me",
    id: m.id,
    format: "metadata",
    metadataHeaders: ["Subject", "From", "Date"],
    fields: "id,internalDate,payload/headers,snippet",
  });

  const headers = msg.data.payload?.headers || [];
  const subject = headers.find((h) => h.name === "Subject")?.value || "";
  const fromHeader = headers.find((h) => h.name === "From")?.value || "";
  const snippet = msg.data.snippet || "";

  // skip alerts
  if (/job alert|digest|hiring now/i.test(subject)) return null;

  const emailTimestamp = msg.data.internalDate
    ? Number(msg.data.internalDate)
    : Date.now();

  let parsed = localHeuristics({ subject, snippet, from: fromHeader });

  // 🧠 AI Parsing
  const safeSubject = redact(subject);
  const safeSnippet = redact(snippet);
  const prompt = `
Extract job details from the email below.
Return ONLY valid JSON with all fields filled if possible.
If you cannot find a value, write "Unknown".

{"position":"","company":"","platform":"","status":""}

Subject: "${safeSubject}"
Snippet: "${safeSnippet}"
  `.trim();

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
    });

    let aiText = response.choices[0]?.message?.content?.trim() || "{}";
    if (aiText.startsWith("```")) aiText = aiText.replace(/```(json)?/g, "").trim();
    const aiParsed = JSON.parse(aiText);
    parsed = { ...parsed, ...aiParsed };
  } catch (e) {
    logger.error("❌ OpenAI parsing failed:", e.message);
  }

  if (
    parsed.status === "Applied" &&
    /declin|unsuccessful|not selected|regret to inform|not moving forward|will not be moving forward|no longer being considered/i.test(snippet)
  ) {
    parsed.status = "Declined";
  }


  const parsedSafe = {
    position: cleanText(parsed.position) || "Unknown",
    company: cleanText(parsed.company) || "Unknown",
    platform: normalizePlatform(parsed.platform),
    status: normalizeStatus(parsed.status),
  };

  // 🧩 Skip poor-quality jobs
  const companyUnknown = !parsedSafe.company || parsedSafe.company === "Unknown";
  const positionUnknown = !parsedSafe.position || parsedSafe.position === "Unknown";
  if (companyUnknown && positionUnknown) {
    logger.info(`⚠️ Skipping incomplete job (both unknown) for Gmail ID: ${m.id}`);
    return null;
  }

  // 🚫 Skip duplicates based on Gmail ID and Job details
  const existingSnap = await db
    .collection("jobs")
    .where("userId", "==", userId)
    .where("gmailId", "==", m.id)
    .get();
  if (!existingSnap.empty) return null;

  const normalizeText = (t) => t.toLowerCase().trim();


  // 🚫 Check for duplicates based on position and company
  const existingJobSnap = await db
    .collection("jobs")
    .where("userId", "==", userId)
    .get();

  const looseMatch = (a, b) => {
    if (!a || !b) return false;
    a = a.toLowerCase().trim();
    b = b.toLowerCase().trim();
    return a.includes(b) || b.includes(a);
  };

  const existingJob = existingJobSnap.docs.find((doc) => {
    const data = doc.data();
    const posMatch = looseMatch(data.position, parsedSafe.position);
    const compMatch = looseMatch(data.company, parsedSafe.company);
    logger.info(`🔍 Compare ${data.position} @ ${data.company} vs ${parsedSafe.position} @ ${parsedSafe.company} -> pos:${posMatch}, comp:${compMatch}`);
    return posMatch && compMatch;
  });

  logger.info(`🧠 Checking for existing job match with ${parsedSafe.position} @ ${parsedSafe.company}`);


  if (existingJob) {
    await existingJob.ref.update({
      status: parsedSafe.status,
      updatedAt: new Date().toISOString(),
    });
    logger.info(`✅ Updated job status for ${parsedSafe.position} @ ${parsedSafe.company}`);
    return null;
  }

  // 💾 Save new job
  await db.collection("jobs").add({
    userId,
    gmailId: m.id,
    position: parsedSafe.position,
    company: parsedSafe.company,
    platform: parsedSafe.platform,
    dateApplied: formatToYMD(emailTimestamp),
    status: parsedSafe.status || "Applied",
    createdAt: new Date().toISOString(),
  });

  logger.info(`💾 Saved clean job for user ${userId}`);
  return { id: msg.data.id, parsed: parsedSafe };
};

// === ☁️ 3. Manual Fetch ===
exports.fetchJobEmails = onRequest(
  {
    region: "us-central1",
    secrets: [OPENAI_API_KEY, CLIENT_ID, CLIENT_SECRET, REDIRECT_URI],
    timeoutSeconds: 120,
  },
  async (req, res) => {
    cors(req, res, async () => {
      try {
        const userId = req.query.userId;
        if (!userId) return res.status(400).json({ error: "Missing userId" });

        const userDoc = await db.collection("users").doc(userId).get();
        if (!userDoc.exists) return res.status(404).json({ error: "User not found" });

        const refreshToken = userDoc.data().refreshToken;
        if (!refreshToken)
          return res.status(403).json({ error: "No Gmail refresh token found." });

        // 🔄 Exchange refresh token for new access token
        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: CLIENT_ID.value(),
            client_secret: CLIENT_SECRET.value(),
            refresh_token: refreshToken,
            grant_type: "refresh_token",
          }),
        });

        const tokenData = await tokenResponse.json();
        const accessToken = tokenData.access_token;
        if (!accessToken) {
          await db.collection("users").doc(userId).update({ gmailLinked: false });
          logger.warn(`⚠️ Refresh token expired for user: ${userId}`);
          return res.status(401).json({ error: "Invalid or expired refresh token" });
        }

        const oauth2Client = new google.auth.OAuth2(
          CLIENT_ID.value(),
          CLIENT_SECRET.value(),
          REDIRECT_URI.value()
        );
        oauth2Client.setCredentials({ access_token: accessToken });

        const gmail = google.gmail({ version: "v1", auth: oauth2Client });
        const openai = new OpenAI({ apiKey: OPENAI_API_KEY.value() });

        const list = await gmail.users.messages.list({
          userId: "me",
          maxResults: 3,
          q: `("thank you for applying" OR "application received" OR "we’ve received your application" OR 
          "application confirmation" OR "we’d like to invite you" OR "schedule an interview" OR 
          "regret to inform you" OR "not selected" OR "application unsuccessful" OR 
          "assessment" OR "next steps" OR "outcome of your recent application" OR 
          "not moving forward" OR "we will not be moving forward") newer_than:90d`,
        });

        const items = list.data.messages || [];
        const results = await Promise.allSettled(
          items.map((m) => processEmailToJob(gmail, openai, m, userId))
        );
        const successful = results
          .filter((r) => r.status === "fulfilled" && r.value)
          .map((r) => r.value);

        return res.json({ messages: successful });
      } catch (err) {
        logger.error("❌ fetchJobEmails failed:", err.message);
        return res.status(500).json({ error: err.message });
      }
    });
  }
);


// === ☁️ 4. Auto-Fetch ===
exports.autoFetchJobEmails = onRequest(
  {
    region: "us-central1",
    secrets: [OPENAI_API_KEY, CLIENT_ID, CLIENT_SECRET, REDIRECT_URI],
    timeoutSeconds: 120,
  },
  async (req, res) => {
    cors(req, res, async () => {
      try {
        const userId = req.query.userId;
        if (!userId) return res.status(400).json({ error: "Missing userId" });

        const userDoc = await db.collection("users").doc(userId).get();
        if (!userDoc.exists) return res.status(404).json({ error: "User not found" });

        const refreshToken = userDoc.data().refreshToken;
        if (!refreshToken)
          return res.status(403).json({ error: "No Gmail refresh token found." });

        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: CLIENT_ID.value(),
            client_secret: CLIENT_SECRET.value(),
            refresh_token: refreshToken,
            grant_type: "refresh_token",
          }),
        });

        const tokenData = await tokenResponse.json();
        const accessToken = tokenData.access_token;
        if (!accessToken) {
          await db.collection("users").doc(userId).update({ gmailLinked: false });
          logger.warn(`⚠️ Refresh token expired for user: ${userId}`);
          return res.status(401).json({ error: "Invalid or expired refresh token" });
        }

        const oauth2Client = new google.auth.OAuth2(
          CLIENT_ID.value(),
          CLIENT_SECRET.value(),
          REDIRECT_URI.value()
        );
        oauth2Client.setCredentials({ access_token: accessToken });

        const gmail = google.gmail({ version: "v1", auth: oauth2Client });
        const openai = new OpenAI({ apiKey: OPENAI_API_KEY.value() });

        const list = await gmail.users.messages.list({
          userId: "me",
          maxResults: 3,
          q: `("thank you for applying" OR "application received" OR "we’ve received your application" OR 
     "application confirmation" OR "we’d like to invite you" OR "schedule an interview" OR 
     "regret to inform you" OR "not selected" OR "application unsuccessful" OR 
     "assessment" OR "next steps" OR "outcome of your recent application" OR "not moving forward" OR "we will not be moving forward") newer_than:90d`,
        });

        const items = list.data.messages || [];
        const results = await Promise.allSettled(
          items.map((m) => processEmailToJob(gmail, openai, m, userId))
        );
        const successful = results
          .filter((r) => r.status === "fulfilled" && r.value)
          .map((r) => r.value);

        return res.json({ messages: successful });
      } catch (err) {
        logger.error("❌ autoFetchJobEmails failed:", err.message);
        return res.status(500).json({ error: err.message });
      }
    });
  }
);
