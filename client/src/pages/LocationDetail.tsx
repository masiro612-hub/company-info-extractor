import { useLocation, useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  MapPin, FileText, Star, TrendingUp, Settings, Image, HelpCircle,
  ChevronRight, Phone, Globe, Clock, ArrowLeft,
} from "lucide-react";

const navItems = [
  { icon: FileText, label: "最新情報・投稿", path: "posts", description: "GBP投稿の作成・管理" },
  { icon: Star, label: "口コミ管理", path: "reviews", description: "口コミの確認・返信" },
  { icon: TrendingUp, label: "インサイト", path: "insights", description: "アクセス数・前年比分析" },
  { icon: Image, label: "写真管理", path: "photos", description: "店舗写真のアップロード・管理" },
  { icon: HelpCircle, label: "Q&A管理", path: "questions", description: "よくある質問への回答" },
  { icon: Settings, label: "店舗設定", path: "settings", description: "基本情報・営業時間の編集" },
];

export default function LocationDetail() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();

  const { data: location, isLoading } = trpc.locations.get.useQuery(
    { id: params.id },
    { enabled: !!params.id }
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-28" />)}
        </div>
      </div>
    );
  }

  if (!location) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        <MapPin className="h-12 w-12 mx-auto mb-3 opacity-30" />
        <p>店舗が見つかりません</p>
        <Button variant="link" onClick={() => setLocation("/locations")}>店舗一覧に戻る</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/locations")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight">{location.locationName}</h1>
            {location.gbpLocationId ? (
              <Badge variant="outline" className="text-xs text-green-700 border-green-300 bg-green-50">
                GBP連携済
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs text-orange-700 border-orange-300 bg-orange-50">
                未連携
              </Badge>
            )}
          </div>
          {location.primaryCategory && (
            <p className="text-sm text-muted-foreground mt-0.5">{location.primaryCategory}</p>
          )}
        </div>
      </div>

      {/* 店舗基本情報 */}
      <Card>
        <CardContent className="pt-5 pb-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {location.address && (
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">住所</p>
                  <p className="text-sm">{location.address}</p>
                </div>
              </div>
            )}
            {location.phone && (
              <div className="flex items-start gap-3">
                <Phone className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">電話番号</p>
                  <p className="text-sm">{location.phone}</p>
                </div>
              </div>
            )}
            {location.website && (
              <div className="flex items-start gap-3">
                <Globe className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">ウェブサイト</p>
                  <a
                    href={location.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline truncate block"
                  >
                    {location.website}
                  </a>
                </div>
              </div>
            )}
            {location.description && (
              <div className="flex items-start gap-3 md:col-span-2">
                <div className="h-4 w-4 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">説明</p>
                  <p className="text-sm">{location.description}</p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ナビゲーションカード */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {navItems.map(item => (
          <Card
            key={item.path}
            className="hover:shadow-md transition-all cursor-pointer hover:border-blue-300"
            onClick={() => setLocation(`/locations/${params.id}/${item.path}`)}
          >
            <CardContent className="pt-5 pb-5">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                    <item.icon className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{item.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
