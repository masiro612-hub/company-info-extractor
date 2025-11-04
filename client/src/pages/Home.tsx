import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { APP_TITLE, getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { Loader2, Upload } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export default function Home() {
  const { user, isAuthenticated } = useAuth();
  const [useUrl, setUseUrl] = useState(true);
  const [useAudio, setUseAudio] = useState(false);
  const [useHtmlText, setUseHtmlText] = useState(false);
  const [url, setUrl] = useState("");
  const [htmlText, setHtmlText] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [, setLocation] = useLocation();

  const extractMutation = trpc.company.extractCombined.useMutation({
    onSuccess: (data) => {
      toast.success("会社情報を抽出しました");
      setLocation(`/company/${data.id}`);
    },
    onError: (error) => {
      toast.error("エラーが発生しました: " + error.message);
    },
  });

  const handleExtract = async () => {
    if (!useUrl && !useAudio && !useHtmlText) {
      toast.error("URL、HTMLテキスト、または音声データを選択してください");
      return;
    }

    if (useUrl && !url) {
      toast.error("URLを入力してください");
      return;
    }

    if (useHtmlText && !htmlText) {
      toast.error("HTMLテキストを入力してください");
      return;
    }

    if (useAudio && !audioFile) {
      toast.error("音声ファイルを選択してください");
      return;
    }

    let audioUrl: string | undefined;

    // 音声ファイルをアップロード
    if (useAudio && audioFile) {
      setIsUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", audioFile);

        const response = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          throw new Error("ファイルのアップロードに失敗しました");
        }

        const result = await response.json();
        audioUrl = result.url;
      } catch (error) {
        toast.error("ファイルのアップロードに失敗しました");
        setIsUploading(false);
        return;
      } finally {
        setIsUploading(false);
      }
    }

    extractMutation.mutate({
      url: useUrl ? url : undefined,
      htmlText: useHtmlText ? htmlText : undefined,
      audioUrl: audioUrl,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // ファイルサイズチェック（16MB）
      if (file.size > 16 * 1024 * 1024) {
        toast.error("ファイルサイズは16MB以下にしてください");
        return;
      }
      setAudioFile(file);
    }
  };

  const isProcessing = extractMutation.isPending || isUploading;

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">{APP_TITLE}</CardTitle>
            <CardDescription>
              ホームページや音声データから会社情報を自動抽出し、Googleカレンダーに反映できるAIアプリです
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
                ホームページのURLまたは音声データから、会社名・ジャンル・住所・電話・Instagramなどの情報を自動で抽出します
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="useUrl"
                    checked={useUrl}
                    onCheckedChange={(checked) => setUseUrl(checked as boolean)}
                  />
                  <Label htmlFor="useUrl" className="cursor-pointer font-medium">
                    ホームページURL
                  </Label>
                </div>

                {useUrl && (
                  <div className="ml-6">
                    <Input
                      type="url"
                      placeholder="https://example.com"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      disabled={isProcessing}
                    />
                  </div>
                )}

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="useHtmlText"
                    checked={useHtmlText}
                    onCheckedChange={(checked) => setUseHtmlText(checked as boolean)}
                  />
                  <Label htmlFor="useHtmlText" className="cursor-pointer font-medium">
                    HTMLテキストを直接入力（403エラー時の代替手段）
                  </Label>
                </div>

                {useHtmlText && (
                  <div className="ml-6">
                    <Textarea
                      placeholder="ブラウザでページを開き、右クリック→「ページのソースを表示」でHTMLをコピーして貼り付けてください"
                      value={htmlText}
                      onChange={(e) => setHtmlText(e.target.value)}
                      disabled={isProcessing}
                      className="min-h-[200px] font-mono text-xs"
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      ※ URLからの自動取得が403エラーで失敗する場合、この方法をお試しください
                    </p>
                  </div>
                )}

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="useAudio"
                    checked={useAudio}
                    onCheckedChange={(checked) => setUseAudio(checked as boolean)}
                  />
                  <Label htmlFor="useAudio" className="cursor-pointer font-medium">
                    音声データ（電話の録音など）
                  </Label>
                </div>

                {useAudio && (
                  <div className="ml-6">
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      {audioFile ? (
                        <div className="space-y-2">
                          <p className="text-sm font-medium">{audioFile.name}</p>
                          <p className="text-xs text-gray-500">
                            {(audioFile.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isProcessing}
                          >
                            別のファイルを選択
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Upload className="mx-auto h-12 w-12 text-gray-400" />
                          <p className="text-sm text-gray-600">音声ファイルをアップロード</p>
                          <Button
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isProcessing}
                          >
                            ファイルを選択
                          </Button>
                          <p className="text-xs text-gray-500">
                            対応形式: MP3, WAV, M4A, WebM, OGG（最大16MB）
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Button
                onClick={handleExtract}
                disabled={isProcessing || (!useUrl && !useAudio) || (useUrl && !url) || (useAudio && !audioFile)}
                className="w-full"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isUploading ? "アップロード中..." : "抽出中..."}
                  </>
                ) : (
                  "生成"
                )}
              </Button>

              <p className="text-sm text-gray-500">
                ※ 情報の抽出には数秒から数十秒かかる場合があります
              </p>
            </CardContent>
          </Card>

          <div className="mt-8 bg-white rounded-lg p-6 shadow-sm">
            <h2 className="text-lg font-semibold mb-4">使い方</h2>
            <ol className="list-decimal list-inside space-y-2 text-gray-700">
              <li>ホームページのURL、音声データ、または両方を選択します</li>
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

