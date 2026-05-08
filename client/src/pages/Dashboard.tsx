import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  MapPin, Star, FileText, TrendingUp, Plus, ChevronRight,
  CheckCircle2, AlertCircle, Building2, Instagram, ExternalLink,
} from "lucide-react";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { data: locations, isLoading } = trpc.locations.list.useQuery();
  const { data: googleAccount } = trpc.google.getAccount.useQuery();
  const { data: instagramAccount } = trpc.instagram.getAccount.useQuery();

  const totalLocations = locations?.length ?? 0;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-32" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">ダッシュボード</h1>
          <p className="text-muted-foreground text-sm mt-1">Googleビジネスプロフィール管理ツール</p>
        </div>
        <Button onClick={() => setLocation("/locations")} className="gap-2">
          <Plus className="h-4 w-4" />
          店舗を追加
        </Button>
      </div>

      {/* 連携状況 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className={googleAccount ? "border-green-200 bg-green-50/50" : "border-orange-200 bg-orange-50/50"}>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-white border flex items-center justify-center">
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                </div>
                <div>
                  <p className="font-medium text-sm">Google連携</p>
                  {googleAccount ? (
                    <p className="text-xs text-muted-foreground">{googleAccount.email ?? googleAccount.accountName}</p>
                  ) : (
                    <p className="text-xs text-orange-600">未連携</p>
                  )}
                </div>
              </div>
              {googleAccount ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <Button size="sm" variant="outline" onClick={() => setLocation("/settings?tab=integrations")}>
                  連携する
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className={instagramAccount ? "border-green-200 bg-green-50/50" : "border-orange-200 bg-orange-50/50"}>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                  <Instagram className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="font-medium text-sm">Instagram連携</p>
                  {instagramAccount ? (
                    <p className="text-xs text-muted-foreground">@{instagramAccount.username}</p>
                  ) : (
                    <p className="text-xs text-orange-600">未連携</p>
                  )}
                </div>
              </div>
              {instagramAccount ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <Button size="sm" variant="outline" onClick={() => setLocation("/settings?tab=integrations")}>
                  連携する
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 統計サマリー */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center">
                <Building2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalLocations}</p>
                <p className="text-xs text-muted-foreground">登録店舗数</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-yellow-100 flex items-center justify-center">
                <Star className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">—</p>
                <p className="text-xs text-muted-foreground">平均評価</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-green-100 flex items-center justify-center">
                <FileText className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">—</p>
                <p className="text-xs text-muted-foreground">今月の投稿数</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-purple-100 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">—</p>
                <p className="text-xs text-muted-foreground">今月の表示回数</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 店舗一覧 */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">登録店舗</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setLocation("/locations")} className="gap-1 text-sm">
              すべて表示
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!locations || locations.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <MapPin className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">店舗が登録されていません</p>
              <p className="text-sm mt-1">まずGoogleアカウントを連携して店舗を追加しましょう</p>
              <Button className="mt-4" onClick={() => setLocation("/locations")}>
                店舗を追加する
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {locations.slice(0, 5).map(loc => (
                <div
                  key={loc.id}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => setLocation(`/locations/${loc.id}`)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                      <MapPin className="h-4 w-4 text-blue-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{loc.locationName}</p>
                      {loc.address && (
                        <p className="text-xs text-muted-foreground truncate">{loc.address}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {loc.gbpLocationId ? (
                      <Badge variant="outline" className="text-xs text-green-700 border-green-300 bg-green-50">
                        GBP連携済
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-orange-700 border-orange-300 bg-orange-50">
                        未連携
                      </Badge>
                    )}
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
