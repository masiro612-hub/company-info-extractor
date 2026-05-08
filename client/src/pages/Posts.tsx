import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Trash2, Instagram, ArrowLeft, FileText, Image, RefreshCw, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ja } from "date-fns/locale";

export default function Posts() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showInstagramDialog, setShowInstagramDialog] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("local");

  // フォーム
  const [postType, setPostType] = useState<"STANDARD" | "EVENT" | "OFFER" | "ALERT">("STANDARD");
  const [summary, setSummary] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [callToActionType, setCallToActionType] = useState("");
  const [callToActionUrl, setCallToActionUrl] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventStartDate, setEventStartDate] = useState("");
  const [eventEndDate, setEventEndDate] = useState("");
  const [offerTitle, setOfferTitle] = useState("");
  const [offerCouponCode, setOfferCouponCode] = useState("");

  // Instagram同期用
  const [selectedIgPost, setSelectedIgPost] = useState<{
    id: string; caption?: string; media_url?: string;
  } | null>(null);
  const [igPostType, setIgPostType] = useState<"STANDARD" | "EVENT" | "OFFER">("STANDARD");

  const { data: location } = trpc.locations.get.useQuery({ id: params.id }, { enabled: !!params.id });
  const { data: posts, isLoading, refetch } = trpc.posts.list.useQuery(
    { locationId: params.id },
    { enabled: !!params.id }
  );
  const { data: igPosts } = trpc.instagram.getPosts.useQuery(
    { limit: 20 },
    { retry: false }
  );
  const { data: igAccount } = trpc.instagram.getAccount.useQuery();

  const createMutation = trpc.posts.create.useMutation({
    onSuccess: () => {
      toast.success("投稿を作成しました");
      setShowCreateDialog(false);
      resetForm();
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  const deleteMutation = trpc.posts.delete.useMutation({
    onSuccess: () => {
      toast.success("投稿を削除しました");
      setDeleteId(null);
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  const syncIgMutation = trpc.instagram.syncPostToGbp.useMutation({
    onSuccess: () => {
      toast.success("Instagramの投稿をGBPに同期しました");
      setShowInstagramDialog(false);
      setSelectedIgPost(null);
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  const resetForm = () => {
    setSummary(""); setMediaUrl(""); setCallToActionType(""); setCallToActionUrl("");
    setEventTitle(""); setEventStartDate(""); setEventEndDate("");
    setOfferTitle(""); setOfferCouponCode(""); setPostType("STANDARD");
  };

  const starRatingToNumber: Record<string, number> = {
    ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5,
  };

  const postTypeLabel: Record<string, string> = {
    STANDARD: "最新情報",
    EVENT: "イベント",
    OFFER: "特典・クーポン",
    ALERT: "重要情報",
  };

  const postTypeBadgeColor: Record<string, string> = {
    STANDARD: "bg-blue-50 text-blue-700 border-blue-200",
    EVENT: "bg-purple-50 text-purple-700 border-purple-200",
    OFFER: "bg-green-50 text-green-700 border-green-200",
    ALERT: "bg-red-50 text-red-700 border-red-200",
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation(`/locations/${params.id}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">最新情報・投稿管理</h1>
          {location && <p className="text-sm text-muted-foreground mt-0.5">{location.locationName}</p>}
        </div>
        <div className="ml-auto flex gap-2">
          {igAccount && (
            <Button variant="outline" onClick={() => setShowInstagramDialog(true)} className="gap-2">
              <Instagram className="h-4 w-4" />
              Instagramから追加
            </Button>
          )}
          <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            投稿を作成
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : !posts || posts.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="h-14 w-14 mx-auto mb-4 text-muted-foreground/30" />
            <p className="text-lg font-medium text-muted-foreground">投稿がありません</p>
            <p className="text-sm text-muted-foreground mt-1">
              新しい投稿を作成するか、Instagramの投稿を同期しましょう
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {posts.map(post => (
            <Card key={post.id}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {post.mediaUrl ? (
                      <img
                        src={post.mediaUrl}
                        alt="投稿画像"
                        className="h-16 w-16 rounded-lg object-cover shrink-0 border"
                        onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        <FileText className="h-6 w-6 text-muted-foreground" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <Badge
                          variant="outline"
                          className={`text-xs ${postTypeBadgeColor[post.postType ?? "STANDARD"]}`}
                        >
                          {postTypeLabel[post.postType ?? "STANDARD"]}
                        </Badge>
                        {post.instagramMediaId && (
                          <Badge variant="outline" className="text-xs text-pink-700 border-pink-200 bg-pink-50 gap-1">
                            <Instagram className="h-3 w-3" />
                            Instagram
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className={post.status === "published"
                            ? "text-xs text-green-700 border-green-200 bg-green-50"
                            : "text-xs text-gray-500"
                          }
                        >
                          {post.status === "published" ? "公開済" : post.status === "draft" ? "下書き" : "失敗"}
                        </Badge>
                      </div>
                      <p className="text-sm line-clamp-2">{post.summary ?? "(本文なし)"}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {post.createdAt ? format(new Date(post.createdAt), "yyyy/MM/dd HH:mm", { locale: ja }) : "—"}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive shrink-0"
                    onClick={() => setDeleteId(post.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 投稿作成ダイアログ */}
      <Dialog open={showCreateDialog} onOpenChange={open => { setShowCreateDialog(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>投稿を作成</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>投稿タイプ</Label>
              <Select value={postType} onValueChange={v => setPostType(v as typeof postType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="STANDARD">最新情報</SelectItem>
                  <SelectItem value="EVENT">イベント</SelectItem>
                  <SelectItem value="OFFER">特典・クーポン</SelectItem>
                  <SelectItem value="ALERT">重要情報</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>本文</Label>
              <Textarea
                placeholder="投稿内容を入力してください（最大1500文字）"
                value={summary}
                onChange={e => setSummary(e.target.value)}
                rows={4}
                maxLength={1500}
              />
              <p className="text-xs text-right text-muted-foreground">{summary.length}/1500</p>
            </div>
            <div className="space-y-2">
              <Label>画像URL（任意）</Label>
              <Input
                placeholder="https://..."
                value={mediaUrl}
                onChange={e => setMediaUrl(e.target.value)}
              />
            </div>
            {postType === "EVENT" && (
              <>
                <div className="space-y-2">
                  <Label>イベント名</Label>
                  <Input value={eventTitle} onChange={e => setEventTitle(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>開始日</Label>
                    <Input type="date" value={eventStartDate} onChange={e => setEventStartDate(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>終了日</Label>
                    <Input type="date" value={eventEndDate} onChange={e => setEventEndDate(e.target.value)} />
                  </div>
                </div>
              </>
            )}
            {postType === "OFFER" && (
              <>
                <div className="space-y-2">
                  <Label>特典タイトル</Label>
                  <Input value={offerTitle} onChange={e => setOfferTitle(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>クーポンコード（任意）</Label>
                  <Input value={offerCouponCode} onChange={e => setOfferCouponCode(e.target.value)} />
                </div>
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>ボタンタイプ（任意）</Label>
                <Select value={callToActionType} onValueChange={setCallToActionType}>
                  <SelectTrigger><SelectValue placeholder="なし" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">なし</SelectItem>
                    <SelectItem value="BOOK">予約する</SelectItem>
                    <SelectItem value="ORDER">注文する</SelectItem>
                    <SelectItem value="SHOP">購入する</SelectItem>
                    <SelectItem value="LEARN_MORE">詳しく見る</SelectItem>
                    <SelectItem value="SIGN_UP">登録する</SelectItem>
                    <SelectItem value="CALL">電話する</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>ボタンURL</Label>
                <Input
                  placeholder="https://..."
                  value={callToActionUrl}
                  onChange={e => setCallToActionUrl(e.target.value)}
                  disabled={!callToActionType}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>キャンセル</Button>
            <Button
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate({
                locationId: params.id,
                postType,
                summary: summary || undefined,
                mediaUrl: mediaUrl || undefined,
                callToActionType: callToActionType || undefined,
                callToActionUrl: callToActionUrl || undefined,
                eventTitle: eventTitle || undefined,
                eventStartDate: eventStartDate || undefined,
                eventEndDate: eventEndDate || undefined,
                offerTitle: offerTitle || undefined,
                offerCouponCode: offerCouponCode || undefined,
              })}
            >
              {createMutation.isPending ? "投稿中..." : "投稿する"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Instagram同期ダイアログ */}
      <Dialog open={showInstagramDialog} onOpenChange={setShowInstagramDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Instagramの投稿をGBPに追加</DialogTitle>
          </DialogHeader>
          {!igPosts || igPosts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Instagram className="h-10 w-10 mx-auto mb-2 opacity-30" />
              <p>Instagramの投稿が見つかりません</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {igPosts.map(p => (
                  <div
                    key={p.id}
                    className={`relative cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
                      selectedIgPost?.id === p.id ? "border-blue-500" : "border-transparent"
                    }`}
                    onClick={() => setSelectedIgPost(p)}
                  >
                    {p.media_url && (
                      <img
                        src={p.thumbnail_url ?? p.media_url}
                        alt=""
                        className="w-full aspect-square object-cover"
                        onError={e => { (e.target as HTMLImageElement).src = "https://placehold.co/200x200/e5e7eb/9ca3af?text=No+Image"; }}
                      />
                    )}
                    {selectedIgPost?.id === p.id && (
                      <div className="absolute top-1 right-1 h-6 w-6 bg-blue-500 rounded-full flex items-center justify-center">
                        <CheckCircle2 className="h-4 w-4 text-white" />
                      </div>
                    )}
                    {p.caption && (
                      <p className="text-xs p-1.5 line-clamp-2 bg-white/90">{p.caption}</p>
                    )}
                  </div>
                ))}
              </div>
              {selectedIgPost && (
                <div className="border-t pt-4 space-y-3">
                  <div className="space-y-2">
                    <Label>投稿タイプ</Label>
                    <Select value={igPostType} onValueChange={v => setIgPostType(v as typeof igPostType)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="STANDARD">最新情報</SelectItem>
                        <SelectItem value="EVENT">イベント</SelectItem>
                        <SelectItem value="OFFER">特典・クーポン</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="bg-muted/50 p-3 rounded-lg">
                    <p className="text-xs font-medium mb-1">投稿内容プレビュー</p>
                    <p className="text-sm line-clamp-3">{selectedIgPost.caption ?? "(キャプションなし)"}</p>
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowInstagramDialog(false)}>キャンセル</Button>
            <Button
              disabled={!selectedIgPost || syncIgMutation.isPending}
              onClick={() => selectedIgPost && syncIgMutation.mutate({
                locationId: params.id,
                instagramMediaId: selectedIgPost.id,
                caption: selectedIgPost.caption,
                mediaUrl: selectedIgPost.media_url,
                postType: igPostType,
              })}
            >
              {syncIgMutation.isPending ? "同期中..." : "GBPに投稿する"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 削除確認 */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>投稿を削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              GBP上の投稿も削除されます。この操作は取り消せません。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId && deleteMutation.mutate({ id: deleteId })}
            >
              削除する
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
