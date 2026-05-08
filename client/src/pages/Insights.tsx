import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line,
} from "recharts";
import { TrendingUp, TrendingDown, Minus, ArrowLeft, Eye, MousePointer, Phone, Navigation } from "lucide-react";

const MONTHS = [
  "1月", "2月", "3月", "4月", "5月", "6月",
  "7月", "8月", "9月", "10月", "11月", "12月",
];

const METRIC_LABELS: Record<string, string> = {
  BUSINESS_IMPRESSIONS_DESKTOP_MAPS: "Googleマップ表示（PC）",
  BUSINESS_IMPRESSIONS_DESKTOP_SEARCH: "Google検索表示（PC）",
  BUSINESS_IMPRESSIONS_MOBILE_MAPS: "Googleマップ表示（モバイル）",
  BUSINESS_IMPRESSIONS_MOBILE_SEARCH: "Google検索表示（モバイル）",
  BUSINESS_DIRECTION_REQUESTS: "ルート検索数",
  CALL_CLICKS: "電話タップ数",
  WEBSITE_CLICKS: "ウェブサイトクリック数",
  BUSINESS_BOOKINGS: "予約数",
};

function parseInsightsData(data: Record<string, unknown> | null | undefined) {
  if (!data || !data.multiDailyMetricTimeSeries) return {};
  const result: Record<string, number> = {};
  for (const series of (data as any).multiDailyMetricTimeSeries ?? []) {
    const metric = series.dailyMetric as string;
    const total = (series.timeSeries?.datedValues ?? []).reduce(
      (sum: number, dv: Record<string, unknown>) => sum + (Number(dv.value) || 0),
      0
    );
    result[metric] = total;
  }
  return result;
}

function YoYBadge({ current, previous }: { current: number; previous: number }) {
  if (previous === 0) return <Badge variant="outline" className="text-xs text-gray-500">前年データなし</Badge>;
  const pct = ((current - previous) / previous) * 100;
  const isUp = pct >= 0;
  return (
    <Badge
      variant="outline"
      className={`text-xs gap-1 ${isUp ? "text-green-700 border-green-300 bg-green-50" : "text-red-700 border-red-300 bg-red-50"}`}
    >
      {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {isUp ? "+" : ""}{pct.toFixed(1)}%
    </Badge>
  );
}

function MetricCard({
  label, current, previous, icon: Icon,
}: {
  label: string; current: number; previous: number; icon: React.ElementType;
}) {
  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
            <Icon className="h-5 w-5 text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground truncate">{label}</p>
            <div className="flex items-end gap-2 mt-1">
              <p className="text-2xl font-bold">{current.toLocaleString()}</p>
              <YoYBadge current={current} previous={previous} />
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">前年同月: {previous.toLocaleString()}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Insights() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);

  const { data: location } = trpc.locations.get.useQuery({ id: params.id }, { enabled: !!params.id });
  const { data: insightsData, isLoading, error } = trpc.insights.get.useQuery(
    { locationId: params.id, year, month },
    { enabled: !!params.id && !!location?.gbpLocationId, retry: false }
  );

  const currentMetrics = parseInsightsData(insightsData?.current);
  const previousMetrics = parseInsightsData(insightsData?.previous);

  const totalImpressions =
    (currentMetrics.BUSINESS_IMPRESSIONS_DESKTOP_MAPS ?? 0) +
    (currentMetrics.BUSINESS_IMPRESSIONS_DESKTOP_SEARCH ?? 0) +
    (currentMetrics.BUSINESS_IMPRESSIONS_MOBILE_MAPS ?? 0) +
    (currentMetrics.BUSINESS_IMPRESSIONS_MOBILE_SEARCH ?? 0);

  const totalImpressionsPrev =
    (previousMetrics.BUSINESS_IMPRESSIONS_DESKTOP_MAPS ?? 0) +
    (previousMetrics.BUSINESS_IMPRESSIONS_DESKTOP_SEARCH ?? 0) +
    (previousMetrics.BUSINESS_IMPRESSIONS_MOBILE_MAPS ?? 0) +
    (previousMetrics.BUSINESS_IMPRESSIONS_MOBILE_SEARCH ?? 0);

  // チャートデータ（月次合計比較）
  const chartData = [
    {
      name: `${year}年${month}月`,
      表示回数: totalImpressions,
      ルート検索: currentMetrics.BUSINESS_DIRECTION_REQUESTS ?? 0,
      電話タップ: currentMetrics.CALL_CLICKS ?? 0,
      サイトクリック: currentMetrics.WEBSITE_CLICKS ?? 0,
    },
    {
      name: `${year - 1}年${month}月（前年）`,
      表示回数: totalImpressionsPrev,
      ルート検索: previousMetrics.BUSINESS_DIRECTION_REQUESTS ?? 0,
      電話タップ: previousMetrics.CALL_CLICKS ?? 0,
      サイトクリック: previousMetrics.WEBSITE_CLICKS ?? 0,
    },
  ];

  const years = Array.from({ length: 3 }, (_, i) => today.getFullYear() - i);

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="ghost" size="icon" onClick={() => setLocation(`/locations/${params.id}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">インサイト</h1>
          {location && <p className="text-sm text-muted-foreground mt-0.5">{location.locationName}</p>}
        </div>
        <div className="flex gap-2">
          <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map(y => (
                <SelectItem key={y} value={String(y)}>{y}年</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(month)} onValueChange={v => setMonth(Number(v))}>
            <SelectTrigger className="w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => (
                <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!location?.gbpLocationId ? (
        <Card className="border-orange-200 bg-orange-50/50">
          <CardContent className="pt-4 pb-4">
            <p className="text-sm text-orange-700">
              GBPと連携していないため、インサイトデータを取得できません。
            </p>
          </CardContent>
        </Card>
      ) : error ? (
        <Card className="border-orange-200 bg-orange-50/50">
          <CardContent className="pt-4 pb-4">
            <p className="text-sm text-orange-700">
              インサイトの取得に失敗しました。Googleアカウントの権限を確認してください。
            </p>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28" />)}
          </div>
          <Skeleton className="h-64" />
        </div>
      ) : (
        <>
          {/* サマリーカード */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard
              label="総表示回数"
              current={totalImpressions}
              previous={totalImpressionsPrev}
              icon={Eye}
            />
            <MetricCard
              label="ルート検索数"
              current={currentMetrics.BUSINESS_DIRECTION_REQUESTS ?? 0}
              previous={previousMetrics.BUSINESS_DIRECTION_REQUESTS ?? 0}
              icon={Navigation}
            />
            <MetricCard
              label="電話タップ数"
              current={currentMetrics.CALL_CLICKS ?? 0}
              previous={previousMetrics.CALL_CLICKS ?? 0}
              icon={Phone}
            />
            <MetricCard
              label="サイトクリック数"
              current={currentMetrics.WEBSITE_CLICKS ?? 0}
              previous={previousMetrics.WEBSITE_CLICKS ?? 0}
              icon={MousePointer}
            />
          </div>

          {/* 前年比バーチャート */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">前年同月比較</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value: number) => value.toLocaleString()} />
                  <Legend />
                  <Bar dataKey="表示回数" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ルート検索" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="電話タップ" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="サイトクリック" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* 検索経由の内訳 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">表示回数の内訳（今月）</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { key: "BUSINESS_IMPRESSIONS_MOBILE_MAPS", label: "Googleマップ（モバイル）", color: "bg-blue-500" },
                    { key: "BUSINESS_IMPRESSIONS_MOBILE_SEARCH", label: "Google検索（モバイル）", color: "bg-blue-300" },
                    { key: "BUSINESS_IMPRESSIONS_DESKTOP_MAPS", label: "Googleマップ（PC）", color: "bg-purple-500" },
                    { key: "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH", label: "Google検索（PC）", color: "bg-purple-300" },
                  ].map(item => {
                    const val = currentMetrics[item.key] ?? 0;
                    const pct = totalImpressions > 0 ? (val / totalImpressions) * 100 : 0;
                    return (
                      <div key={item.key}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-muted-foreground text-xs">{item.label}</span>
                          <span className="font-medium">{val.toLocaleString()}</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full ${item.color} rounded-full transition-all`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">アクション数（今月 vs 前年）</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { key: "BUSINESS_DIRECTION_REQUESTS", label: "ルート検索", icon: Navigation },
                    { key: "CALL_CLICKS", label: "電話タップ", icon: Phone },
                    { key: "WEBSITE_CLICKS", label: "サイトクリック", icon: MousePointer },
                    { key: "BUSINESS_BOOKINGS", label: "予約数", icon: Eye },
                  ].map(({ key, label, icon: Icon }) => {
                    const cur = currentMetrics[key] ?? 0;
                    const prev = previousMetrics[key] ?? 0;
                    const pct = prev > 0 ? ((cur - prev) / prev) * 100 : null;
                    return (
                      <div key={key} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{label}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-medium">{cur.toLocaleString()}</span>
                          {pct !== null && (
                            <span className={`text-xs ${pct >= 0 ? "text-green-600" : "text-red-600"}`}>
                              {pct >= 0 ? "▲" : "▼"}{Math.abs(pct).toFixed(1)}%
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
