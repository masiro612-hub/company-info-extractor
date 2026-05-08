import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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
import { Image, Plus, Trash2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

const PHOTO_CATEGORIES = [
  { value: "EXTERIOR", label: "外観" },
  { value: "INTERIOR", label: "内観" },
  { value: "PRODUCT", label: "商品" },
  { value: "AT_WORK", label: "スタッフ" },
  { value: "FOOD_AND_DRINK", label: "食事・飲み物" },
  { value: "MENU", label: "メニュー" },
  { value: "COMMON_AREA", label: "共用エリア" },
  { value: "ROOMS", label: "客室" },
  { value: "TEAMS", label: "チーム" },
  { value: "ADDITIONAL", label: "その他" },
];

export default function Photos() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoCategory, setPhotoCategory] = useState("ADDITIONAL");

  const { data: location } = trpc.locations.get.useQuery({ id: params.id }, { enabled: !!params.id });
  const { data: photos, isLoading, refetch } = trpc.photos.list.useQuery(
    { locationId: params.id },
    { enabled: !!params.id, retry: false }
  );

  const uploadMutation = trpc.photos.upload.useMutation({
    onSuccess: () => {
      toast.success("写真をアップロードしました");
      setShowUploadDialog(false);
      setPhotoUrl("");
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  const deleteMutation = trpc.photos.delete.useMutation({
    onSuccess: () => {
      toast.success("写真を削除しました");
      setDeleteTarget(null);
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation(`/locations/${params.id}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">写真管理</h1>
          {location && <p className="text-sm text-muted-foreground mt-0.5">{location.locationName}</p>}
        </div>
        <Button className="ml-auto gap-2" onClick={() => setShowUploadDialog(true)}>
          <Plus className="h-4 w-4" />
          写真を追加
        </Button>
      </div>

      {!location?.gbpLocationId && (
        <Card className="border-orange-200 bg-orange-50/50">
          <CardContent className="pt-4 pb-4">
            <p className="text-sm text-orange-700">GBPと連携していないため、写真管理ができません。</p>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="aspect-square" />)}
        </div>
      ) : !photos || photos.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Image className="h-14 w-14 mx-auto mb-4 text-muted-foreground/30" />
            <p className="text-lg font-medium text-muted-foreground">写真がありません</p>
            <p className="text-sm text-muted-foreground mt-1">写真を追加して店舗を魅力的にアピールしましょう</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {photos.map((photo: Record<string, string>) => (
            <div key={photo.name} className="relative group aspect-square rounded-lg overflow-hidden border">
              <img
                src={photo.googleUrl ?? photo.thumbnailUrl ?? ""}
                alt=""
                className="w-full h-full object-cover"
                onError={e => { (e.target as HTMLImageElement).src = "https://placehold.co/200x200/e5e7eb/9ca3af?text=No+Image"; }}
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Button
                  size="icon"
                  variant="destructive"
                  className="h-8 w-8"
                  onClick={() => setDeleteTarget(photo.name)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>写真を追加</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>画像URL *</Label>
              <Input
                placeholder="https://..."
                value={photoUrl}
                onChange={e => setPhotoUrl(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                公開URLを指定してください。GBPに直接アップロードされます。
              </p>
            </div>
            <div className="space-y-2">
              <Label>カテゴリー</Label>
              <Select value={photoCategory} onValueChange={setPhotoCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PHOTO_CATEGORIES.map(c => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUploadDialog(false)}>キャンセル</Button>
            <Button
              disabled={!photoUrl || uploadMutation.isPending}
              onClick={() => uploadMutation.mutate({
                locationId: params.id,
                sourceUrl: photoUrl,
                category: photoCategory,
              })}
            >
              {uploadMutation.isPending ? "アップロード中..." : "追加する"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>写真を削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>GBP上からも削除されます。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteTarget && deleteMutation.mutate({ locationId: params.id, mediaName: deleteTarget })}
            >
              削除する
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
