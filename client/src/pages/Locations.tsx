import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { MapPin, Plus, ChevronRight, Trash2, RefreshCw, Building2 } from "lucide-react";
import { toast } from "sonner";

export default function Locations() {
  const [, setLocation] = useLocation();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showSyncDialog, setShowSyncDialog] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [newLocationName, setNewLocationName] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [selectedGbpAccount, setSelectedGbpAccount] = useState("");

  const { data: locations, isLoading, refetch } = trpc.locations.list.useQuery();
  const { data: googleAccount } = trpc.google.getAccount.useQuery();
  const { data: gbpAccounts } = trpc.google.listAccounts.useQuery(undefined, {
    enabled: !!googleAccount,
    retry: false,
  });

  const createMutation = trpc.locations.create.useMutation({
    onSuccess: () => {
      toast.success("店舗を追加しました");
      setShowAddDialog(false);
      setNewLocationName("");
      setNewAddress("");
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  const syncMutation = trpc.locations.syncFromGoogle.useMutation({
    onSuccess: (data) => {
      toast.success(`${data.length}件の店舗を同期しました`);
      setShowSyncDialog(false);
      refetch();
    },
    onError: (err) => toast.error("同期に失敗しました: " + err.message),
  });

  const deleteMutation = trpc.locations.delete.useMutation({
    onSuccess: () => {
      toast.success("店舗を削除しました");
      setDeleteId(null);
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">店舗管理</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Googleビジネスプロフィールの店舗を管理します
          </p>
        </div>
        <div className="flex gap-2">
          {googleAccount && (
            <Button variant="outline" onClick={() => setShowSyncDialog(true)} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              GBPから同期
            </Button>
          )}
          <Button onClick={() => setShowAddDialog(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            手動で追加
          </Button>
        </div>
      </div>

      {!googleAccount && (
        <Card className="border-orange-200 bg-orange-50/50">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-full bg-orange-100 flex items-center justify-center shrink-0 mt-0.5">
                <Building2 className="h-4 w-4 text-orange-600" />
              </div>
              <div>
                <p className="font-medium text-sm text-orange-900">Googleアカウントが連携されていません</p>
                <p className="text-xs text-orange-700 mt-1">
                  Googleビジネスプロフィールと連携することで、店舗情報の同期や投稿管理が可能になります。
                </p>
                <Button
                  size="sm"
                  className="mt-2"
                  onClick={() => setLocation("/settings?tab=integrations")}
                >
                  Googleを連携する
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : !locations || locations.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <MapPin className="h-14 w-14 mx-auto mb-4 text-muted-foreground/30" />
            <p className="text-lg font-medium text-muted-foreground">店舗が登録されていません</p>
            <p className="text-sm text-muted-foreground mt-1">
              GBPから同期するか、手動で店舗を追加してください
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {locations.map(loc => (
            <Card key={loc.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div
                    className="flex items-center gap-4 flex-1 min-w-0 cursor-pointer"
                    onClick={() => setLocation(`/locations/${loc.id}`)}
                  >
                    <div className="h-11 w-11 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                      <MapPin className="h-5 w-5 text-blue-600" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm">{loc.locationName}</p>
                        {loc.gbpLocationId ? (
                          <Badge variant="outline" className="text-xs text-green-700 border-green-300 bg-green-50">
                            GBP連携済
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs text-gray-500">
                            未連携
                          </Badge>
                        )}
                      </div>
                      {loc.address && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">{loc.address}</p>
                      )}
                      {loc.phone && (
                        <p className="text-xs text-muted-foreground">{loc.phone}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setDeleteId(loc.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    <ChevronRight
                      className="h-4 w-4 text-muted-foreground cursor-pointer"
                      onClick={() => setLocation(`/locations/${loc.id}`)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 手動追加ダイアログ */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>店舗を手動で追加</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>店舗名 *</Label>
              <Input
                placeholder="例: 〇〇店"
                value={newLocationName}
                onChange={e => setNewLocationName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>住所</Label>
              <Input
                placeholder="例: 東京都渋谷区..."
                value={newAddress}
                onChange={e => setNewAddress(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>キャンセル</Button>
            <Button
              disabled={!newLocationName || createMutation.isPending}
              onClick={() => createMutation.mutate({
                locationName: newLocationName,
                address: newAddress || undefined,
              })}
            >
              追加する
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* GBP同期ダイアログ */}
      <Dialog open={showSyncDialog} onOpenChange={setShowSyncDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>GBPから店舗を同期</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Googleビジネスプロフィールのアカウントを選択して、店舗一覧を同期します。
            </p>
            <div className="space-y-2">
              <Label>GBPアカウント</Label>
              {gbpAccounts && gbpAccounts.length > 0 ? (
                <Select value={selectedGbpAccount} onValueChange={setSelectedGbpAccount}>
                  <SelectTrigger>
                    <SelectValue placeholder="アカウントを選択" />
                  </SelectTrigger>
                  <SelectContent>
                    {gbpAccounts.map((acc: { name: string; accountName: string }) => (
                      <SelectItem key={acc.name} value={acc.name}>
                        {acc.accountName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm text-muted-foreground">
                  GBPアカウントが見つかりません。Googleを再連携してください。
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSyncDialog(false)}>キャンセル</Button>
            <Button
              disabled={!selectedGbpAccount || syncMutation.isPending}
              onClick={() => syncMutation.mutate({ gbpAccountId: selectedGbpAccount })}
            >
              {syncMutation.isPending ? "同期中..." : "同期する"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 削除確認 */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>店舗を削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作は取り消せません。Googleビジネスプロフィール上のデータは削除されません。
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
