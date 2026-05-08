import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Settings, Instagram, Save } from "lucide-react";
import { toast } from "sonner";

const DAYS = [
  { key: "MONDAY", label: "月曜日" },
  { key: "TUESDAY", label: "火曜日" },
  { key: "WEDNESDAY", label: "水曜日" },
  { key: "THURSDAY", label: "木曜日" },
  { key: "FRIDAY", label: "金曜日" },
  { key: "SATURDAY", label: "土曜日" },
  { key: "SUNDAY", label: "日曜日" },
];

export default function LocationSettings() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();

  const { data: location, isLoading, refetch } = trpc.locations.get.useQuery(
    { id: params.id },
    { enabled: !!params.id }
  );
  const { data: syncSettings, refetch: refetchSync } = trpc.syncSettings.get.useQuery(
    { locationId: params.id },
    { enabled: !!params.id }
  );
  const { data: igAccount } = trpc.instagram.getAccount.useQuery();

  // 基本設定
  const [locationName, setLocationName] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");

  const updateLocalMutation = trpc.locations.update.useMutation({
    onSuccess: () => {
      toast.success("店舗情報を更新しました");
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  const updateGbpMutation = trpc.locations.updateGbpSettings.useMutation({
    onSuccess: () => {
      toast.success("GBPの店舗設定を更新しました");
      refetch();
    },
    onError: (err) => toast.error("GBP更新エラー: " + err.message),
  });

  const updateSyncMutation = trpc.syncSettings.update.useMutation({
    onSuccess: () => {
      toast.success("Instagram連携設定を更新しました");
      refetchSync();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  // ロード後にフォームを初期化
  const initForm = () => {
    if (location) {
      setLocationName(location.locationName ?? "");
      setDescription(location.description ?? "");
      setPhone(location.phone ?? "");
      setWebsite(location.website ?? "");
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!location) return null;

  // 一度だけ初期化
  if (locationName === "" && location.locationName) {
    setLocationName(location.locationName);
    setDescription(location.description ?? "");
    setPhone(location.phone ?? "");
    setWebsite(location.website ?? "");
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation(`/locations/${params.id}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">店舗設定</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{location.locationName}</p>
        </div>
      </div>

      <Tabs defaultValue="basic">
        <TabsList>
          <TabsTrigger value="basic">基本情報</TabsTrigger>
          <TabsTrigger value="instagram">Instagram連携</TabsTrigger>
        </TabsList>

        <TabsContent value="basic" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Settings className="h-4 w-4" />
                基本情報の編集
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>店舗名</Label>
                <Input
                  value={locationName}
                  onChange={e => setLocationName(e.target.value)}
                  placeholder="店舗名を入力"
                />
              </div>
              <div className="space-y-2">
                <Label>説明文</Label>
                <Textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="店舗の説明を入力"
                  rows={4}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>電話番号</Label>
                  <Input
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="例: 03-1234-5678"
                  />
                </div>
                <div className="space-y-2">
                  <Label>ウェブサイト</Label>
                  <Input
                    value={website}
                    onChange={e => setWebsite(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>

              <Separator />

              <div className="flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={() => updateLocalMutation.mutate({
                    id: params.id,
                    locationName: locationName || undefined,
                    description: description || undefined,
                    phone: phone || undefined,
                    website: website || undefined,
                  })}
                  disabled={updateLocalMutation.isPending}
                >
                  ローカルのみ更新
                </Button>
                {location.gbpLocationId && (
                  <Button
                    onClick={() => updateGbpMutation.mutate({
                      id: params.id,
                      title: locationName || undefined,
                      description: description || undefined,
                      phone: phone || undefined,
                      website: website || undefined,
                    })}
                    disabled={updateGbpMutation.isPending}
                    className="gap-2"
                  >
                    <Save className="h-4 w-4" />
                    {updateGbpMutation.isPending ? "GBPに保存中..." : "GBPにも反映する"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* GBP接続情報 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">GBP連携情報</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between py-2">
                <span className="text-sm text-muted-foreground">ステータス</span>
                <span className={`text-sm font-medium ${location.gbpLocationId ? "text-green-600" : "text-orange-600"}`}>
                  {location.gbpLocationId ? "連携済み" : "未連携"}
                </span>
              </div>
              {location.gbpLocationId && (
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm text-muted-foreground">GBP ID</span>
                  <span className="text-xs font-mono text-muted-foreground">{location.gbpLocationId}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="instagram" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Instagram className="h-4 w-4" />
                Instagram自動投稿設定
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {!igAccount ? (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <p className="text-sm text-orange-700 font-medium">Instagramが連携されていません</p>
                  <p className="text-xs text-orange-600 mt-1">
                    設定ページからInstagramアカウントを連携すると、投稿を自動的にGBPに反映できます。
                  </p>
                  <Button
                    size="sm"
                    className="mt-2"
                    onClick={() => setLocation("/settings?tab=integrations")}
                  >
                    Instagramを連携する
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Instagram自動投稿</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Instagramに投稿した際、自動的にGBPの最新情報にも投稿します
                      </p>
                    </div>
                    <Switch
                      checked={syncSettings?.autoSync ?? false}
                      onCheckedChange={v => updateSyncMutation.mutate({
                        locationId: params.id,
                        autoSync: v,
                      })}
                    />
                  </div>

                  {syncSettings?.autoSync && (
                    <>
                      <Separator />
                      <div className="space-y-2">
                        <Label>デフォルト投稿タイプ</Label>
                        <Select
                          value={syncSettings?.postType ?? "STANDARD"}
                          onValueChange={v => updateSyncMutation.mutate({
                            locationId: params.id,
                            postType: v as "STANDARD" | "EVENT" | "OFFER",
                          })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="STANDARD">最新情報</SelectItem>
                            <SelectItem value="EVENT">イベント</SelectItem>
                            <SelectItem value="OFFER">特典・クーポン</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Instagramから自動同期する際のデフォルト投稿タイプです
                        </p>
                      </div>
                    </>
                  )}

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-xs text-blue-700">
                      <strong>連携中のInstagramアカウント:</strong> @{igAccount.username}
                    </p>
                    {syncSettings?.lastSyncedAt && (
                      <p className="text-xs text-blue-600 mt-1">
                        最終同期: {new Date(syncSettings.lastSyncedAt).toLocaleString("ja-JP")}
                      </p>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
