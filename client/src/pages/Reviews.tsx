import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Star, RefreshCw, ArrowLeft, MessageSquare, Reply } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ja } from "date-fns/locale";

function StarRating({ rating }: { rating: string }) {
  const num = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }[rating] ?? 0;
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star
          key={i}
          className={`h-4 w-4 ${i <= num ? "fill-yellow-400 text-yellow-400" : "text-gray-200"}`}
        />
      ))}
    </div>
  );
}

export default function Reviews() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [replyTarget, setReplyTarget] = useState<{ id: string; name: string } | null>(null);
  const [replyText, setReplyText] = useState("");

  const { data: location } = trpc.locations.get.useQuery({ id: params.id }, { enabled: !!params.id });
  const { data: reviews, isLoading, refetch } = trpc.reviews.list.useQuery(
    { locationId: params.id },
    { enabled: !!params.id }
  );

  const syncMutation = trpc.reviews.sync.useMutation({
    onSuccess: (data) => {
      toast.success(`${data.synced}件の口コミを同期しました`);
      refetch();
    },
    onError: (err) => toast.error("同期に失敗しました: " + err.message),
  });

  const replyMutation = trpc.reviews.reply.useMutation({
    onSuccess: () => {
      toast.success("返信しました");
      setReplyTarget(null);
      setReplyText("");
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  const totalReviews = reviews?.length ?? 0;
  const avgRating = reviews && reviews.length > 0
    ? reviews.reduce((sum, r) => sum + ({ ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }[r.starRating ?? "ONE"] ?? 0), 0) / reviews.length
    : 0;
  const unreplied = reviews?.filter(r => !r.replyText).length ?? 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation(`/locations/${params.id}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">口コミ管理</h1>
          {location && <p className="text-sm text-muted-foreground mt-0.5">{location.locationName}</p>}
        </div>
        <Button
          variant="outline"
          className="ml-auto gap-2"
          onClick={() => syncMutation.mutate({ locationId: params.id })}
          disabled={syncMutation.isPending || !location?.gbpLocationId}
        >
          <RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? "animate-spin" : ""}`} />
          口コミを同期
        </Button>
      </div>

      {/* サマリー */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4 text-center">
            <p className="text-2xl font-bold">{totalReviews}</p>
            <p className="text-xs text-muted-foreground mt-1">口コミ総数</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 text-center">
            <div className="flex items-center justify-center gap-1">
              <p className="text-2xl font-bold">{avgRating.toFixed(1)}</p>
              <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
            </div>
            <p className="text-xs text-muted-foreground mt-1">平均評価</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 text-center">
            <p className={`text-2xl font-bold ${unreplied > 0 ? "text-orange-600" : ""}`}>{unreplied}</p>
            <p className="text-xs text-muted-foreground mt-1">未返信</p>
          </CardContent>
        </Card>
      </div>

      {!location?.gbpLocationId && (
        <Card className="border-orange-200 bg-orange-50/50">
          <CardContent className="pt-4 pb-4">
            <p className="text-sm text-orange-700">
              Googleビジネスプロフィールと連携していないため、口コミを同期できません。店舗設定からGBPと連携してください。
            </p>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : !reviews || reviews.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <MessageSquare className="h-14 w-14 mx-auto mb-4 text-muted-foreground/30" />
            <p className="text-lg font-medium text-muted-foreground">口コミがありません</p>
            <p className="text-sm text-muted-foreground mt-1">
              「口コミを同期」ボタンでGBPから口コミを取得してください
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {reviews.map(review => (
            <Card key={review.id} className={!review.replyText ? "border-orange-200" : ""}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start gap-3">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage src={review.reviewerPhotoUrl ?? ""} />
                    <AvatarFallback className="bg-blue-100 text-blue-700 text-sm">
                      {review.reviewerName?.charAt(0) ?? "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <p className="font-semibold text-sm">{review.reviewerName ?? "匿名"}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {review.starRating && <StarRating rating={review.starRating} />}
                          {review.createTime && (
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(review.createTime), "yyyy/MM/dd", { locale: ja })}
                            </span>
                          )}
                        </div>
                      </div>
                      {!review.replyText && (
                        <Badge variant="outline" className="text-xs text-orange-700 border-orange-300 bg-orange-50">
                          未返信
                        </Badge>
                      )}
                    </div>
                    {review.comment && (
                      <p className="text-sm mt-2 text-gray-700">{review.comment}</p>
                    )}

                    {review.replyText ? (
                      <div className="mt-3 bg-muted/50 rounded-lg p-3">
                        <div className="flex items-center gap-1 mb-1">
                          <Reply className="h-3 w-3 text-muted-foreground" />
                          <p className="text-xs font-medium text-muted-foreground">オーナーからの返信</p>
                        </div>
                        <p className="text-sm text-gray-700">{review.replyText}</p>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="mt-2 h-7 text-xs"
                          onClick={() => {
                            setReplyTarget({ id: review.id, name: review.reviewerName ?? "匿名" });
                            setReplyText(review.replyText ?? "");
                          }}
                        >
                          返信を編集
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3 gap-1.5"
                        onClick={() => {
                          setReplyTarget({ id: review.id, name: review.reviewerName ?? "匿名" });
                          setReplyText("");
                        }}
                      >
                        <Reply className="h-3.5 w-3.5" />
                        返信する
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 返信ダイアログ */}
      <Dialog open={!!replyTarget} onOpenChange={open => { if (!open) setReplyTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{replyTarget?.name} への返信</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Textarea
              placeholder="返信内容を入力してください..."
              value={replyText}
              onChange={e => setReplyText(e.target.value)}
              rows={5}
            />
            <p className="text-xs text-muted-foreground">
              返信はGoogleビジネスプロフィールに即時反映されます。
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReplyTarget(null)}>キャンセル</Button>
            <Button
              disabled={!replyText.trim() || replyMutation.isPending}
              onClick={() => replyTarget && replyMutation.mutate({
                reviewId: replyTarget.id,
                comment: replyText,
              })}
            >
              {replyMutation.isPending ? "送信中..." : "返信する"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
