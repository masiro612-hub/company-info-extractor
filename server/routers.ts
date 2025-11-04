import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { invokeLLM } from "./_core/llm";
import axios from "axios";
import * as cheerio from "cheerio";
import { transcribeAudio } from "./_core/voiceTranscription";
import { TRPCError } from "@trpc/server";

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  company: router({
    // 会社情報を抽出
    extract: protectedProcedure
      .input(z.object({ url: z.string().url() }))
      .mutation(async ({ ctx, input }) => {
        // ホームページの内容を取得
        let htmlContent = "";
        try {
          const response = await axios.get(input.url, {
            timeout: 10000,
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            },
          });
          htmlContent = response.data;
        } catch (error) {
          throw new Error("ホームページの取得に失敗しました");
        }

        // HTMLからテキストを抽出
        const $ = cheerio.load(htmlContent);
        // スクリプトとスタイルを削除
        $("script").remove();
        $("style").remove();
        const textContent = $("body").text().replace(/\s+/g, " ").trim().slice(0, 8000);

        // LLMを使用してホームページから情報を抽出
        const llmResponse = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `あなたは会社のホームページから情報を抽出するアシスタントです。
以下の情報を正確に抽出してください:
1. 会社名
2. ジャンル(業種)
3. 住所
4. 電話番号
5. Instagram URL
6. 特徴や押さえておくべきポイント(複数の項目を改行区切りで)

情報が見つからない場合は、そのフィールドをnullにしてください。`,
            },
            {
              role: "user",
              content: `以下のホームページのテキストから情報を抽出してください:\n\n${textContent}`,
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "company_info",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  companyName: { 
                    type: "string",
                    description: "会社名。見つからない場合は空文字列を返す"
                  },
                  genre: { 
                    type: "string",
                    description: "ジャンル(業種)。見つからない場合は空文字列を返す"
                  },
                  address: { 
                    type: "string",
                    description: "住所。見つからない場合は空文字列を返す"
                  },
                  phone: { 
                    type: "string",
                    description: "電話番号。見つからない場合は空文字列を返す"
                  },
                  instagram: { 
                    type: "string",
                    description: "Instagram URL。見つからない場合は空文字列を返す"
                  },
                  keyPoints: { 
                    type: "string",
                    description: "特徴や押さえておくべきポイント。複数の項目を改行区切りで。見つからない場合は空文字列を返す"
                  },
                },
                required: ["companyName", "genre", "address", "phone", "instagram", "keyPoints"],
                additionalProperties: false,
              },
            },
          },
        });

        const content = llmResponse.choices[0].message.content;
        const extractedData = JSON.parse(typeof content === "string" ? content : "{}");

        // 空文字列をnullに変換
        const toNullIfEmpty = (value: string) => (value && value.trim() !== "" ? value : null);

        // データベースに保存
        const company = await db.createCompany({
          url: input.url,
          companyName: toNullIfEmpty(extractedData.companyName),
          genre: toNullIfEmpty(extractedData.genre),
          address: toNullIfEmpty(extractedData.address),
          phone: toNullIfEmpty(extractedData.phone),
          instagram: toNullIfEmpty(extractedData.instagram),
          keyPoints: toNullIfEmpty(extractedData.keyPoints),
          userId: ctx.user.id,
          representative: null,
          media: null,
          mobile: null,
          doctorsFile: null,
          contactedRepresentative: null,
        });

        return company;
      }),

    // 会社情報を更新
    update: protectedProcedure
      .input(
        z.object({
          id: z.string(),
          companyName: z.string().optional().nullable(),
          representative: z.string().optional().nullable(),
          media: z.string().optional().nullable(),
          genre: z.string().optional().nullable(),
          address: z.string().optional().nullable(),
          phone: z.string().optional().nullable(),
          mobile: z.string().optional().nullable(),
          instagram: z.string().optional().nullable(),
          doctorsFile: z.string().optional().nullable(),
          contactedRepresentative: z.string().optional().nullable(),
          keyPoints: z.string().optional().nullable(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const { id, ...data } = input;
        return await db.updateCompany(id, data);
      }),

    // ユーザーの会社情報一覧を取得
    list: protectedProcedure.query(async ({ ctx }) => {
      return await db.getUserCompanies(ctx.user.id);
    }),

    // 特定の会社情報を取得
    get: protectedProcedure
      .input(z.object({ id: z.string() }))
      .query(async ({ input }) => {
        return await db.getCompany(input.id);
      }),

    // 会社情報を削除
    delete: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ input }) => {
        await db.deleteCompany(input.id);
        return { success: true };
      }),

    // 会社名をカタカナに変換
    convertToKatakana: protectedProcedure
      .input(z.object({ companyName: z.string() }))
      .mutation(async ({ input }) => {
        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content: "会社名をカタカナに変換してください。株式会社、有限会社などの法人格は省略し、会社名の部分だけをカタカナにしてください。カタカナのみを返してください。",
            },
            {
              role: "user",
              content: `以下の会社名をカタカナに変換してください：${input.companyName}`,
            },
          ],
        });

        const katakana = response.choices[0].message.content;
        return { katakana: typeof katakana === "string" ? katakana.trim() : "" };
      }),

    // URLと音声データの両方から会社情報を抽出
    extractCombined: protectedProcedure
      .input(
        z.object({
          url: z.string().optional(),
          audioUrl: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        let webData = {
          companyName: "",
          genre: "",
          address: "",
          phone: "",
          instagram: "",
          keyPoints: "",
        };
        let audioSummary = "";
        let audioTranscript = "";

        // URLから情報を抽出
        if (input.url) {
          let htmlContent = "";
          try {
              const response = await axios.get(input.url, {
                timeout: 30000,
                headers: {
                  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
                  "Accept-Language": "ja,en-US;q=0.9,en;q=0.8",
                  "Accept-Encoding": "gzip, deflate, br",
                  "Connection": "keep-alive",
                  "Upgrade-Insecure-Requests": "1",
                },
                maxRedirects: 5,
              });
              htmlContent = response.data;
            } catch (error: any) {
              console.error("[Extract] Failed to fetch URL:", error.message);
              // エラーの種類によって分かりやすいメッセージを返す
              let userMessage = "ホームページの読み込みに失敗しました。";
              
              if (error.response?.status === 403) {
                userMessage = "セキュリティの厳しいサイトなので読み込めません。音声データのみで情報を追加するか、別のURLをお試しください。";
              } else if (error.response?.status === 404) {
                userMessage = "指定されたURLのページが見つかりません。URLを確認してください。";
              } else if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') {
                userMessage = "指定されたURLにアクセスできません。URLが正しいか確認してください。";
              } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
                userMessage = "ページの読み込みがタイムアウトしました。もう一度お試しください。";
              } else if (error.response?.status >= 500) {
                userMessage = "相手のサーバーに問題があるようです。時間を置いてからお試しください。";
              }
              
              throw new TRPCError({
                code: "BAD_REQUEST",
                message: userMessage,
              });
            }

          const $ = cheerio.load(htmlContent);
          $("script").remove();
          $("style").remove();
          const textContent = $("body").text().replace(/\s+/g, " ").trim().slice(0, 8000);

          const llmResponse = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `あなたは会社のホームページまたはInstagramページから情報を抽出するアシスタントです。
以下の情報を正確に抽出してください:
1. 会社名または店舗名
2. ジャンル(業種)
3. 住所
4. 電話番号
5. Instagram URL
6. 特徴や押さえておくべきポイント(複数の項目を改行区切りで)

注意事項:
- InstagramのURLは、ページ内に記載されているものを抽出してください
- 入力URLが既にInstagramのURLの場合は、そのURLをinstagramフィールドに記録してください
- 情報が見つからない場合は、そのフィールドを空文字列にしてください。`,
              },
              {
                role: "user",
                content: `入力URL: ${input.url}\n\n以下のページのテキストから情報を抽出してください:\n\n${textContent}`,
              },
            ],
            response_format: {
              type: "json_schema",
              json_schema: {
                name: "company_info",
                strict: true,
                schema: {
                  type: "object",
                  properties: {
                    companyName: {
                      type: "string",
                      description: "会社名。見つからない場合は空文字列を返す",
                    },
                    genre: {
                      type: "string",
                      description: "ジャンル(業種)。見つからない場合は空文字列を返す",
                    },
                    address: {
                      type: "string",
                      description: "住所。見つからない場合は空文字列を返す",
                    },
                    phone: {
                      type: "string",
                      description: "電話番号。見つからない場合は空文字列を返す",
                    },
                    instagram: {
                      type: "string",
                      description: "Instagram URL。見つからない場合は空文字列を返す",
                    },
                    keyPoints: {
                      type: "string",
                      description:
                        "特徴や押さえておくべきポイント。複数の項目を改行区切りで。見つからない場合は空文字列を返す",
                    },
                  },
                  required: ["companyName", "genre", "address", "phone", "instagram", "keyPoints"],
                  additionalProperties: false,
                },
              },
            },
          });

          const content = llmResponse.choices[0].message.content;
          webData = JSON.parse(typeof content === "string" ? content : "{}");
        }

        // 音声データから情報を抽出
        if (input.audioUrl) {
          console.log("[Audio Transcription] Starting transcription for URL:", input.audioUrl);
          const transcriptionResult = await transcribeAudio({
            audioUrl: input.audioUrl,
            language: "ja",
            prompt: "電話での会話を文字起こししてください",
          });
          console.log("[Audio Transcription] Result:", "error" in transcriptionResult ? transcriptionResult : "Success");

          if ("error" in transcriptionResult) {
            const errorDetails = transcriptionResult.details ? ` - ${transcriptionResult.details}` : "";
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `${transcriptionResult.error}${errorDetails}`,
            });
          }

          audioTranscript = transcriptionResult.text;

          // 音声から概要を抽出
          const summaryResponse = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `あなたは電話での会話から重要な情報を抽出するアシスタントです。
以下の項目について箇条書きでまとめてください。

出力形式：
・雑誌を知ってたかどうか
・全国誌の話を聞いたことがあるか
・自分が褒めたポイントと、その時の相手の反応
・メリットを伝えたかどうかと、その時の相手の反応
・費用は何を伝えたか

注意事項：
- Markdown記法（**、##など）を使わないでください
- 「・」で始まる箇条書き形式で出力してください
- 情報がない場合はその項目を省略してください
- 簡潔で読みやすい文章にしてください`,
              },
              {
                role: "user",
                content: `以下の電話での会話から概要を抽出してください:\n\n${audioTranscript}`,
              },
            ],
          });

          const summaryContent = summaryResponse.choices[0].message.content;
          audioSummary = typeof summaryContent === "string" ? summaryContent : "";
        }

        // 空文字列をnullに変換
        const toNullIfEmpty = (value: string) => (value && value.trim() !== "" ? value : null);

        // keyPointsを結合
        let combinedKeyPoints = "";
        if (webData.keyPoints) {
          combinedKeyPoints += webData.keyPoints;
        }
        if (audioSummary || audioTranscript) {
          if (combinedKeyPoints) combinedKeyPoints += "\n\n";
          if (audioSummary) {
            combinedKeyPoints += `【概要】\n${audioSummary}`;
          }
          if (audioTranscript) {
            if (audioSummary) combinedKeyPoints += "\n\n";
            combinedKeyPoints += `【通話内容書き起こし】\n${audioTranscript}`;
          }
        }

        // データベースに保存
        const company = await db.createCompany({
          url: input.url || "",
          companyName: toNullIfEmpty(webData.companyName),
          genre: toNullIfEmpty(webData.genre),
          address: toNullIfEmpty(webData.address),
          phone: toNullIfEmpty(webData.phone),
          instagram: toNullIfEmpty(webData.instagram),
          keyPoints: toNullIfEmpty(combinedKeyPoints),
          userId: ctx.user.id,
          representative: null,
          media: null,
          mobile: null,
          doctorsFile: null,
          contactedRepresentative: null,
        });

        return company;
      }),
  }),
});

export type AppRouter = typeof appRouter;
