import axios from "axios";
import { ENV } from "./env";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GBP_SCOPE = "https://www.googleapis.com/auth/business.manage";

export function getGoogleAuthUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: ENV.googleClientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: `openid email profile ${GBP_SCOPE}`,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeGoogleCode(
  code: string,
  redirectUri: string
): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date; email: string; name: string }> {
  const res = await axios.post(GOOGLE_TOKEN_URL, new URLSearchParams({
    code,
    client_id: ENV.googleClientId,
    client_secret: ENV.googleClientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  }), { headers: { "Content-Type": "application/x-www-form-urlencoded" } });

  const { access_token, refresh_token, expires_in } = res.data;
  const expiresAt = new Date(Date.now() + expires_in * 1000);

  const userInfo = await axios.get("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${access_token}` },
  });

  return {
    accessToken: access_token,
    refreshToken: refresh_token,
    expiresAt,
    email: userInfo.data.email,
    name: userInfo.data.name,
  };
}

export async function refreshGoogleToken(refreshToken: string): Promise<{ accessToken: string; expiresAt: Date }> {
  const res = await axios.post(GOOGLE_TOKEN_URL, new URLSearchParams({
    refresh_token: refreshToken,
    client_id: ENV.googleClientId,
    client_secret: ENV.googleClientSecret,
    grant_type: "refresh_token",
  }), { headers: { "Content-Type": "application/x-www-form-urlencoded" } });

  const { access_token, expires_in } = res.data;
  return {
    accessToken: access_token,
    expiresAt: new Date(Date.now() + expires_in * 1000),
  };
}

// GBP APIコール用のaxiosインスタンス
function gbpClient(accessToken: string) {
  return axios.create({
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 15000,
  });
}

// Googleビジネスアカウント一覧
export async function listGbpAccounts(accessToken: string) {
  const client = gbpClient(accessToken);
  const res = await client.get(
    "https://mybusinessaccountmanagement.googleapis.com/v1/accounts"
  );
  return res.data.accounts ?? [];
}

// 店舗一覧取得
export async function listGbpLocations(accessToken: string, accountId: string) {
  const client = gbpClient(accessToken);
  const res = await client.get(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${accountId}/locations`,
    { params: { readMask: "name,title,phoneNumbers,categories,storefrontAddress,websiteUri,regularHours,businessStatus,metadata,profile,latlng" } }
  );
  return res.data.locations ?? [];
}

// 店舗詳細取得
export async function getGbpLocation(accessToken: string, locationName: string) {
  const client = gbpClient(accessToken);
  const res = await client.get(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${locationName}`,
    { params: { readMask: "name,title,phoneNumbers,categories,storefrontAddress,websiteUri,regularHours,businessStatus,metadata,profile,latlng" } }
  );
  return res.data;
}

// 店舗情報更新
export async function updateGbpLocation(
  accessToken: string,
  locationName: string,
  updateMask: string,
  data: Record<string, unknown>
) {
  const client = gbpClient(accessToken);
  const res = await client.patch(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${locationName}`,
    data,
    { params: { updateMask } }
  );
  return res.data;
}

// 投稿一覧取得
export async function listGbpPosts(accessToken: string, locationName: string) {
  const client = gbpClient(accessToken);
  const res = await client.get(
    `https://mybusiness.googleapis.com/v4/${locationName}/localPosts`
  );
  return res.data.localPosts ?? [];
}

// 投稿作成
export async function createGbpPost(
  accessToken: string,
  locationName: string,
  post: {
    languageCode?: string;
    summary?: string;
    media?: Array<{ mediaFormat: string; sourceUrl: string }>;
    topicType?: string;
    callToAction?: { actionType: string; url: string };
    event?: { title: string; schedule: { startDate: Record<string, unknown>; endDate: Record<string, unknown> } };
    offer?: { couponCode?: string; redeemOnlineUrl?: string; termsConditions?: string };
  }
) {
  const client = gbpClient(accessToken);
  const res = await client.post(
    `https://mybusiness.googleapis.com/v4/${locationName}/localPosts`,
    { languageCode: "ja", ...post }
  );
  return res.data;
}

// 投稿削除
export async function deleteGbpPost(accessToken: string, postName: string) {
  const client = gbpClient(accessToken);
  await client.delete(`https://mybusiness.googleapis.com/v4/${postName}`);
}

// 口コミ一覧取得
export async function listGbpReviews(accessToken: string, locationName: string) {
  const client = gbpClient(accessToken);
  const res = await client.get(
    `https://mybusiness.googleapis.com/v4/${locationName}/reviews`,
    { params: { pageSize: 50 } }
  );
  return res.data;
}

// 口コミに返信
export async function replyToGbpReview(
  accessToken: string,
  reviewName: string,
  comment: string
) {
  const client = gbpClient(accessToken);
  const res = await client.put(
    `https://mybusiness.googleapis.com/v4/${reviewName}/reply`,
    { comment }
  );
  return res.data;
}

// インサイト取得（パフォーマンスAPI）
export async function getGbpInsights(
  accessToken: string,
  locationName: string,
  startDate: { year: number; month: number; day: number },
  endDate: { year: number; month: number; day: number }
) {
  const client = gbpClient(accessToken);
  const res = await client.get(
    `https://businessprofileperformance.googleapis.com/v1/${locationName}:fetchMultiDailyMetricsTimeSeries`,
    {
      params: {
        "dailyMetrics": [
          "BUSINESS_IMPRESSIONS_DESKTOP_MAPS",
          "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH",
          "BUSINESS_IMPRESSIONS_MOBILE_MAPS",
          "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
          "BUSINESS_DIRECTION_REQUESTS",
          "CALL_CLICKS",
          "WEBSITE_CLICKS",
          "BUSINESS_BOOKINGS",
        ].join(","),
        "dailyRange.start_date.year": startDate.year,
        "dailyRange.start_date.month": startDate.month,
        "dailyRange.start_date.day": startDate.day,
        "dailyRange.end_date.year": endDate.year,
        "dailyRange.end_date.month": endDate.month,
        "dailyRange.end_date.day": endDate.day,
      },
    }
  );
  return res.data;
}

// QA取得
export async function listGbpQuestions(accessToken: string, locationName: string) {
  const client = gbpClient(accessToken);
  const res = await client.get(
    `https://mybusiness.googleapis.com/v4/${locationName}/questions`,
    { params: { pageSize: 20 } }
  );
  return res.data;
}

// QAに回答
export async function answerGbpQuestion(
  accessToken: string,
  questionName: string,
  text: string
) {
  const client = gbpClient(accessToken);
  const res = await client.post(
    `https://mybusiness.googleapis.com/v4/${questionName}/answers`,
    { text }
  );
  return res.data;
}

// 写真一覧取得
export async function listGbpMedia(accessToken: string, locationName: string) {
  const client = gbpClient(accessToken);
  const res = await client.get(
    `https://mybusiness.googleapis.com/v4/${locationName}/media`,
    { params: { pageSize: 20 } }
  );
  return res.data.mediaItems ?? [];
}

// 写真アップロード
export async function createGbpMedia(
  accessToken: string,
  locationName: string,
  mediaFormat: string,
  sourceUrl: string,
  category: string
) {
  const client = gbpClient(accessToken);
  const res = await client.post(
    `https://mybusiness.googleapis.com/v4/${locationName}/media`,
    { mediaFormat, sourceUrl, locationAssociation: { category } }
  );
  return res.data;
}

// 写真削除
export async function deleteGbpMedia(accessToken: string, mediaName: string) {
  const client = gbpClient(accessToken);
  await client.delete(`https://mybusiness.googleapis.com/v4/${mediaName}`);
}
