import { useEffect, useState } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CheckCircle2, AlertCircle, Instagram, ExternalLink, Unlink, Settings as SettingsIcon, User } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";

export default function Settings() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const defaultTab = params.get("tab") ?? "integrations";

  const { user } = useAuth();
  const [disconnectGoogle, setDisconnectGoogle] = useState(false);
  const [disconnectInstagram, setDisconnectInstagram] = useState(false);

  const { data: googleAccount, refetch: refetchGoogle } = trpc.google.getAccount.useQuery();
  const { data: instagramAccount, refetch: refetchInstagram } = trpc.instagram.getAccount.useQuery();
  const { data: googleAuthData } = trpc.google.getAuthUrl.useQuery();
  const { data: instagramAuthData } = trpc.instagram.getAuthUrl.useQuery();

  const disconnectGoogleMutation = trpc.google.disconnect.useMutation({
    onSuccess: () => {
      toast.success("Googleの連携を解除しました");
      setDisconnectGoogle(false);
      refetchGoogle();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  const disconnectInstagramMutation = trpc.instagram.disconnect.useMutation({
    onSuccess: () => {
      toast.success("Instagramの連携を解除しました");
      setDisconnectInstagram(false);
      refetchInstagram();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  // URLパラメータから連携結果を表示
  useEffect(() => {
    const google = params.get("google");
    const instagram = params.get("instagram");
    const error = params.get("error");

    if (google === "connected") {
      toast.success("Googleアカウントを連携しました");
    } else if (instagram === "connected") {
      toast.success("Instagramアカウントを連携しました");
    } else if (error) {
      toast.error("連携に失敗しました: " + error);
    }
  }, []);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">設定</h1>
        <p className="text-sm text-muted-foreground mt-1">アカウント設定と連携サービスを管理します</p>
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="integrations">連携サービス</TabsTrigger>
          <TabsTrigger value="account">アカウント</TabsTrigger>
        </TabsList>

        <TabsContent value="integrations" className="space-y-4 mt-4">
          {/* Google連携 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <svg className="h-5 w-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Googleビジネスプロフィール
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Googleアカウントと連携することで、Googleビジネスプロフィールの店舗情報管理、投稿、口コミ返信、インサイト確認ができます。
              </p>
              {googleAccount ? (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
                      <div>
                        <p className="font-medium text-sm text-green-900">連携済み</p>
                        <p className="text-xs text-green-700 mt-0.5">
                          {googleAccount.email ?? googleAccount.accountName}
                        </p>
                        {googleAccount.expiresAt && (
                          <p className="text-xs text-green-600 mt-0.5">
                            トークン有効期限: {new Date(googleAccount.expiresAt).toLocaleString("ja-JP")}
                          </p>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-destructive border-red-200 hover:bg-red-50"
                      onClick={() => setDisconnectGoogle(true)}
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      連携解除
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <AlertCircle className="h-4 w-4 text-orange-600" />
                    <p className="text-sm text-orange-700 font-medium">未連携</p>
                  </div>
                  <Button
                    className="gap-2"
                    onClick={() => {
                      if (googleAuthData?.url) {
                        window.location.href = googleAuthData.url;
                      } else {
                        toast.error("認証URLの取得に失敗しました。GOOGLE_CLIENT_IDの設定を確認してください。");
                      }
                    }}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24">
                      <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    </svg>
                    Googleアカウントで連携する
                  </Button>
                </div>
              )}

              <div className="rounded-lg border p-4 bg-muted/30">
                <p className="text-xs font-medium mb-2">必要なスコープ</p>
                <p className="text-xs text-muted-foreground">
                  <code>https://www.googleapis.com/auth/business.manage</code>
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Google Cloud ConsoleでGCP_CLIENT_IDを設定し、必要なAPIを有効化してください。
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Instagram連携 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <div className="h-5 w-5 rounded bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                  <Instagram className="h-3 w-3 text-white" />
                </div>
                Instagram
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Instagramビジネスアカウントと連携することで、Instagramの投稿をGBPの最新情報に自動転送できます。
              </p>
              {instagramAccount ? (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
                      <div>
                        <p className="font-medium text-sm text-green-900">連携済み</p>
                        <p className="text-xs text-green-700 mt-0.5">
                          @{instagramAccount.username}
                        </p>
                        {instagramAccount.expiresAt && (
                          <p className="text-xs text-green-600 mt-0.5">
                            トークン有効期限: {new Date(instagramAccount.expiresAt).toLocaleString("ja-JP")}
                          </p>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-destructive border-red-200 hover:bg-red-50"
                      onClick={() => setDisconnectInstagram(true)}
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      連携解除
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <AlertCircle className="h-4 w-4 text-orange-600" />
                    <p className="text-sm text-orange-700 font-medium">未連携</p>
                  </div>
                  <Button
                    className="gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
                    onClick={() => {
                      if (instagramAuthData?.url) {
                        window.location.href = instagramAuthData.url;
                      } else {
                        toast.error("認証URLの取得に失敗しました。INSTAGRAM_CLIENT_IDの設定を確認してください。");
                      }
                    }}
                  >
                    <Instagram className="h-4 w-4" />
                    Instagramと連携する
                  </Button>
                </div>
              )}

              <div className="rounded-lg border p-4 bg-muted/30 space-y-2">
                <p className="text-xs font-medium">連携の仕組み</p>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Instagram Webhookで新規投稿を検知</li>
                  <li>自動投稿が有効な店舗にGBP投稿を自動作成</li>
                  <li>手動でInstagramの投稿を選んでGBPに投稿することも可能</li>
                </ul>
                <p className="text-xs text-muted-foreground">
                  Instagramビジネスアカウント（Meta for Developers）の設定が必要です。
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Webhook設定情報 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Webhook設定（Instagram）</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Instagramの自動投稿機能を使うには、Meta DeveloperコンソールでWebhookを設定してください。
              </p>
              <div className="space-y-2">
                <div className="flex items-center justify-between bg-muted/50 rounded p-3">
                  <span className="text-xs text-muted-foreground">Webhook URL</span>
                  <code className="text-xs">{window.location.origin}/api/webhooks/instagram</code>
                </div>
                <div className="flex items-center justify-between bg-muted/50 rounded p-3">
                  <span className="text-xs text-muted-foreground">Verify Token</span>
                  <code className="text-xs">設定: WEBHOOK_VERIFY_TOKEN 環境変数</code>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4" />
                アカウント情報
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between py-2 border-b">
                <span className="text-sm text-muted-foreground">名前</span>
                <span className="text-sm font-medium">{user?.name ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b">
                <span className="text-sm text-muted-foreground">メールアドレス</span>
                <span className="text-sm font-medium">{user?.email ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-sm text-muted-foreground">ロール</span>
                <Badge variant="outline" className="capitalize">{user?.role ?? "user"}</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">環境設定チェックリスト</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {[
                  { label: "DATABASE_URL", desc: "MySQLデータベース接続" },
                  { label: "GOOGLE_CLIENT_ID", desc: "Google OAuth クライアントID" },
                  { label: "GOOGLE_CLIENT_SECRET", desc: "Google OAuth クライアントシークレット" },
                  { label: "INSTAGRAM_CLIENT_ID", desc: "Instagram/Facebook App ID" },
                  { label: "INSTAGRAM_CLIENT_SECRET", desc: "Instagram/Facebook App Secret" },
                  { label: "APP_BASE_URL", desc: "アプリのベースURL（コールバック用）" },
                  { label: "WEBHOOK_VERIFY_TOKEN", desc: "Instagram Webhookトークン" },
                ].map(item => (
                  <div key={item.label} className="flex items-center gap-3 py-1.5">
                    <div className="h-5 w-5 rounded-full border-2 border-muted-foreground/30 flex items-center justify-center shrink-0">
                      <div className="h-2 w-2 rounded-full bg-muted-foreground/30" />
                    </div>
                    <div>
                      <code className="text-xs font-mono">{item.label}</code>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Googleを解除確認 */}
      <AlertDialog open={disconnectGoogle} onOpenChange={setDisconnectGoogle}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Googleの連携を解除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              解除するとGBPの管理機能が使えなくなります。店舗データはそのまま残ります。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => disconnectGoogleMutation.mutate()}
            >
              解除する
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Instagramを解除確認 */}
      <AlertDialog open={disconnectInstagram} onOpenChange={setDisconnectInstagram}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Instagramの連携を解除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              解除するとInstagramの自動投稿機能が停止します。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => disconnectInstagramMutation.mutate()}
            >
              解除する
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
