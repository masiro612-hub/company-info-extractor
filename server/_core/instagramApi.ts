import axios from "axios";
import { ENV } from "./env";

const FB_AUTH_URL = "https://www.facebook.com/v21.0/dialog/oauth";
const FB_TOKEN_URL = "https://graph.facebook.com/v21.0/oauth/access_token";
const GRAPH_API = "https://graph.facebook.com/v21.0";

const INSTAGRAM_SCOPE = [
  "instagram_basic",
  "instagram_content_publish",
  "pages_show_list",
  "business_management",
].join(",");

export function getInstagramAuthUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: ENV.instagramClientId,
    redirect_uri: redirectUri,
    scope: INSTAGRAM_SCOPE,
    response_type: "code",
    state,
  });
  return `${FB_AUTH_URL}?${params.toString()}`;
}

export async function exchangeInstagramCode(
  code: string,
  redirectUri: string
): Promise<{ accessToken: string; userId: string; username: string }> {
  const res = await axios.get(`${FB_TOKEN_URL}`, {
    params: {
      client_id: ENV.instagramClientId,
      client_secret: ENV.instagramClientSecret,
      redirect_uri: redirectUri,
      code,
    },
  });

  const accessToken = res.data.access_token;

  // Instagramビジネスアカウント情報を取得
  const meRes = await axios.get(`${GRAPH_API}/me/accounts`, {
    params: { access_token: accessToken },
  });

  // 最初のページからInstagramアカウントを取得
  let instagramUserId = "";
  let username = "";

  if (meRes.data.data && meRes.data.data.length > 0) {
    const pageId = meRes.data.data[0].id;
    const pageToken = meRes.data.data[0].access_token;

    const igRes = await axios.get(`${GRAPH_API}/${pageId}`, {
      params: {
        fields: "instagram_business_account",
        access_token: pageToken,
      },
    });

    if (igRes.data.instagram_business_account) {
      instagramUserId = igRes.data.instagram_business_account.id;
      const usernameRes = await axios.get(`${GRAPH_API}/${instagramUserId}`, {
        params: { fields: "username", access_token: accessToken },
      });
      username = usernameRes.data.username ?? "";
    }
  }

  return { accessToken, userId: instagramUserId, username };
}

// 長期トークンに交換
export async function exchangeForLongLivedToken(shortToken: string): Promise<{ accessToken: string; expiresAt: Date }> {
  const res = await axios.get(`${FB_TOKEN_URL}`, {
    params: {
      grant_type: "fb_exchange_token",
      client_id: ENV.instagramClientId,
      client_secret: ENV.instagramClientSecret,
      fb_exchange_token: shortToken,
    },
  });
  const expiresIn = res.data.expires_in ?? 5184000; // 60 days default
  return {
    accessToken: res.data.access_token,
    expiresAt: new Date(Date.now() + expiresIn * 1000),
  };
}

// Instagram投稿一覧取得
export async function getInstagramMedia(
  accessToken: string,
  userId: string,
  limit = 20
): Promise<InstagramPost[]> {
  const res = await axios.get(`${GRAPH_API}/${userId}/media`, {
    params: {
      fields: "id,caption,media_type,media_url,thumbnail_url,timestamp,permalink",
      limit,
      access_token: accessToken,
    },
  });
  return res.data.data ?? [];
}

// Instagram投稿詳細
export async function getInstagramPost(
  accessToken: string,
  mediaId: string
): Promise<InstagramPost> {
  const res = await axios.get(`${GRAPH_API}/${mediaId}`, {
    params: {
      fields: "id,caption,media_type,media_url,thumbnail_url,timestamp,permalink",
      access_token: accessToken,
    },
  });
  return res.data;
}

// Webhookサブスクライブ
export async function subscribeWebhook(
  accessToken: string,
  pageId: string,
  callbackUrl: string,
  verifyToken: string
) {
  await axios.post(`${GRAPH_API}/${pageId}/subscribed_apps`, null, {
    params: {
      subscribed_fields: "feed,media",
      access_token: accessToken,
    },
  });
}

export interface InstagramPost {
  id: string;
  caption?: string;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  media_url?: string;
  thumbnail_url?: string;
  timestamp: string;
  permalink: string;
}
