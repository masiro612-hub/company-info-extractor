import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { APP_TITLE, getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function Home() {
  const { user, isAuthenticated } = useAuth();
  const [url, setUrl] = useState("");
  const [, setLocation] = useLocation();

  const extractMutation = trpc.company.extract.useMutation({
    onSuccess: (data) => {
      toast.success("会社情報を抽出しました");
      setLocation(`/company/${data.id}`);
    },
    onError: (error) => {
      toast.error("エラーが発生しました: " + error.message);
    },
  });

  const handleExtract = () => {
    if (!url) {
      toast.error("URLを入力してください");
      return;
    }
    extractMutation.mutate({ url });
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">{APP_TITLE}</CardTitle>
            <CardDescription>
              ホームページから会社情報を自動抽出し、Googleカレンダーに反映できるAIアプリです
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => (window.location.href = getLoginUrl())}>
              ログインして始める
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <header className="bg-white shadow-sm">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-xl font-bold text-gray-800">{APP_TITLE}</h1>
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => setLocation("/history")}>
              履歴
            </Button>
            <span className="text-sm text-gray-600">{user?.name}</span>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-12">
        <div className="max-w-3xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>会社情報を抽出</CardTitle>
              <CardDescription>
                ホームページのURLを入力すると、会社名・ジャンル・住所・電話・Instagramなどの情報を自動で抽出します
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  type="url"
                  placeholder="https://example.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !extractMutation.isPending) {
                      handleExtract();
                    }
                  }}
                  disabled={extractMutation.isPending}
                />
                <Button onClick={handleExtract} disabled={extractMutation.isPending}>
                  {extractMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      抽出中...
                    </>
                  ) : (
                    "生成"
                  )}
                </Button>
              </div>
              <p className="text-sm text-gray-500">
                ※ 情報の抽出には数秒かかる場合があります
              </p>
            </CardContent>
          </Card>

          <div className="mt-8 bg-white rounded-lg p-6 shadow-sm">
            <h2 className="text-lg font-semibold mb-4">使い方</h2>
            <ol className="list-decimal list-inside space-y-2 text-gray-700">
              <li>ホームページのURLを入力します</li>
              <li>「生成」ボタンを押すと、AIが自動で会社情報を抽出します</li>
              <li>抽出された情報を確認・編集できます</li>
              <li>日付と時間を設定してGoogleカレンダーに反映できます</li>
            </ol>
          </div>
        </div>
      </main>
    </div>
  );
}

