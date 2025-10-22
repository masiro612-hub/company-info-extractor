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

    // 音声データから会社情報を抽出
    extractFromAudio: protectedProcedure
      .input(z.object({ audioUrl: z.string() }))
      .mutation(async ({ ctx, input }) => {
        // 音声を文字起こし
        const transcriptionResult = await transcribeAudio({
          audioUrl: input.audioUrl,
          language: "ja",
          prompt: "電話での会話を文字起こししてください",
        });

        if ("error" in transcriptionResult) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: transcriptionResult.error,
          });
        }

        const transcribedText = transcriptionResult.text;

        // LLMを使用して文字起こしテキストから情報を抽出
        const llmResponse = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `あなたは電話での会話から会社情報を抽出するアシスタントです。
以下の情報を正確に抽出してください:
1. 会社名
2. ジャンル(業種)
3. 住所
4. 電話番号
5. Instagram URL
6. 特徴や押さえておくべきポイント(複数の項目を改行区切りで)

情報が見つからない場合は、そのフィールドを空文字列にしてください。`,
            },
            {
              role: "user",
              content: `以下の電話での会話から会社情報を抽出してください:\n\n${transcribedText}`,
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
        const extractedData = JSON.parse(typeof content === "string" ? content : "{}");

        // 空文字列をnullに変換
        const toNullIfEmpty = (value: string) => (value && value.trim() !== "" ? value : null);

        // データベースに保存
        const company = await db.createCompany({
          url: input.audioUrl,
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
  }),
});

export type AppRouter = typeof appRouter;
