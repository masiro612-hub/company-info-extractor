import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { Loader2, Calendar, ArrowLeft, Copy, Check, Languages } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function CompanyDetail() {
  const [, params] = useRoute("/company/:id");
  const [, setLocation] = useLocation();
  const companyId = params?.id || "";

  const { data: company, isLoading } = trpc.company.get.useQuery(
    { id: companyId },
    { enabled: !!companyId }
  );

  const [formData, setFormData] = useState({
    companyName: "",
    representative: "（代表・性別）",
    media: "",
    genre: "",
    address: "",
    phone: "",
    mobile: "",
    url: "",
    instagram: "",
    doctorsFile: "",
    contactedRepresentative: "",
    keyPoints: "",
  });

  const [calendarData, setCalendarData] = useState({
    date: "",
    startTime: "",
    duration: "60",
  });

  const [isCopied, setIsCopied] = useState(false);

  const convertToKatakanaMutation = trpc.company.convertToKatakana.useMutation({
    onSuccess: (data) => {
      setFormData({ ...formData, companyName: data.katakana });
      toast.success("カタカナに変換しました");
    },
    onError: (error) => {
      toast.error("変換に失敗しました: " + error.message);
    },
  });

  useEffect(() => {
    if (company) {
      setFormData({
        companyName: company.companyName || "",
        representative: company.representative || "（代表・性別）",
        media: company.media || "",
        genre: company.genre || "",
        address: company.address || "",
        phone: company.phone || "",
        mobile: company.mobile || "",
        url: company.url || "",
        instagram: company.instagram || "",
        doctorsFile: company.doctorsFile || "",
        contactedRepresentative: company.contactedRepresentative || "",
        keyPoints: company.keyPoints || "",
      });
    }
  }, [company]);

  const utils = trpc.useUtils();
  const updateMutation = trpc.company.update.useMutation({
    onSuccess: () => {
      toast.success("更新しました");
      utils.company.get.invalidate({ id: companyId });
    },
    onError: (error) => {
      toast.error("エラーが発生しました: " + error.message);
    },
  });

  const handleUpdate = () => {
    updateMutation.mutate({
      id: companyId,
      ...formData,
    });
  };

  const handleAddToCalendar = () => {
    if (!calendarData.date || !calendarData.startTime) {
      toast.error("日付と開始時間を入力してください");
      return;
    }

    // フォーマットされたテキストを作成
    const formattedText = `【会社名】${formData.companyName || ""}
【代表者】${formData.representative || ""}
【媒体】${formData.media || ""}
【ジャンル】${formData.genre || ""}
【住所】${formData.address || ""}
【電話】${formData.phone || ""}
【携帯】${formData.mobile || ""}
【URL】${formData.url || ""}
【Instagram】${formData.instagram || ""}
【DoctorsFile】${formData.doctorsFile || ""}
【代表と話せたかどうか】${formData.contactedRepresentative || ""}

＜特徴や押さえておくべきポイント＞
${formData.keyPoints || ""}`;

    // Googleカレンダーのイベント作成URLを生成
    const startDateTime = new Date(`${calendarData.date}T${calendarData.startTime}`);
    const endDateTime = new Date(startDateTime.getTime() + parseInt(calendarData.duration) * 60000);

    const formatDateForGoogle = (date: Date) => {
      return date.toISOString().replace(/-|:|\.\d+/g, "");
    };

    const calendarUrl = new URL("https://calendar.google.com/calendar/render");
    calendarUrl.searchParams.set("action", "TEMPLATE");
    calendarUrl.searchParams.set("text", formData.companyName || "会社訪問");
    calendarUrl.searchParams.set("details", formattedText);
    calendarUrl.searchParams.set(
      "dates",
      `${formatDateForGoogle(startDateTime)}/${formatDateForGoogle(endDateTime)}`
    );

    window.open(calendarUrl.toString(), "_blank");
    toast.success("Googleカレンダーを開きました");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!company) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>会社情報が見つかりません</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <header className="bg-white shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <Button variant="ghost" onClick={() => setLocation("/")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            戻る
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>会社情報</CardTitle>
              <CardDescription>抽出された情報を確認・編集できます</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="companyName">会社名</Label>
                  <div className="flex gap-2">
                    <Input
                      id="companyName"
                      value={formData.companyName}
                      onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                      className="flex-1"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => {
                        if (!formData.companyName) {
                          toast.error("会社名を入力してください");
                          return;
                        }
                        convertToKatakanaMutation.mutate({ companyName: formData.companyName });
                      }}
                      disabled={convertToKatakanaMutation.isPending}
                      title="カタカナ予測変換"
                    >
                      {convertToKatakanaMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Languages className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>
                <div>
                  <Label htmlFor="representative">代表者</Label>
                  <Input
                    id="representative"
                    value={formData.representative}
                    onChange={(e) => setFormData({ ...formData, representative: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="media">媒体</Label>
                  <Input
                    id="media"
                    value={formData.media}
                    onChange={(e) => setFormData({ ...formData, media: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="genre">ジャンル</Label>
                  <Input
                    id="genre"
                    value={formData.genre}
                    onChange={(e) => setFormData({ ...formData, genre: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Label htmlFor="address">住所</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="phone">電話</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="mobile">携帯</Label>
                  <Input
                    id="mobile"
                    value={formData.mobile}
                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Label htmlFor="url">URL</Label>
                  <Input
                    id="url"
                    value={formData.url}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="instagram">Instagram</Label>
                  <Input
                    id="instagram"
                    value={formData.instagram}
                    onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="doctorsFile">DoctorsFile</Label>
                  <Input
                    id="doctorsFile"
                    value={formData.doctorsFile}
                    onChange={(e) => setFormData({ ...formData, doctorsFile: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Label htmlFor="contactedRepresentative">代表と話せたかどうか</Label>
                  <Input
                    id="contactedRepresentative"
                    value={formData.contactedRepresentative}
                    onChange={(e) =>
                      setFormData({ ...formData, contactedRepresentative: e.target.value })
                    }
                  />
                </div>
                <div className="md:col-span-2">
                  <Label htmlFor="keyPoints">特徴や押さえておくべきポイント</Label>
                  <Textarea
                    id="keyPoints"
                    value={formData.keyPoints}
                    onChange={(e) => setFormData({ ...formData, keyPoints: e.target.value })}
                    rows={6}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      更新中...
                    </>
                  ) : (
                    "更新"
                  )}
                </Button>

                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline">
                      <Calendar className="mr-2 h-4 w-4" />
                      Googleカレンダーに追加
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Googleカレンダーに追加</DialogTitle>
                      <DialogDescription>
                        日付と時間を設定してカレンダーに反映します
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="date">日付</Label>
                        <Input
                          id="date"
                          type="date"
                          value={calendarData.date}
                          onChange={(e) =>
                            setCalendarData({ ...calendarData, date: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <Label htmlFor="startTime">開始時間</Label>
                        <Input
                          id="startTime"
                          type="time"
                          value={calendarData.startTime}
                          onChange={(e) =>
                            setCalendarData({ ...calendarData, startTime: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <Label htmlFor="duration">所要時間（分）</Label>
                        <Input
                          id="duration"
                          type="number"
                          value={calendarData.duration}
                          onChange={(e) =>
                            setCalendarData({ ...calendarData, duration: e.target.value })
                          }
                        />
                      </div>
                      <Button onClick={handleAddToCalendar} className="w-full">
                        カレンダーに追加
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle>フォーマット済みテキスト</CardTitle>
                  <CardDescription>以下の形式でGoogleカレンダーに追加されます</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const formattedText = `【会社名】${formData.companyName || ""}
【代表者】${formData.representative || ""}
【媒体】${formData.media || ""}
【ジャンル】${formData.genre || ""}
【住所】${formData.address || ""}
【電話】${formData.phone || ""}
【携帯】${formData.mobile || ""}
【URL】${formData.url || ""}
【Instagram】${formData.instagram || ""}
【DoctorsFile】${formData.doctorsFile || ""}
【代表と話せたかどうか】${formData.contactedRepresentative || ""}

＜特徴や押さえておくべきポイント＞
${formData.keyPoints || ""}`;
                    navigator.clipboard.writeText(formattedText);
                    setIsCopied(true);
                    toast.success("コピーしました");
                    setTimeout(() => setIsCopied(false), 2000);
                  }}
                >
                  {isCopied ? (
                    <>
                      <Check className="mr-2 h-4 w-4" />
                      コピー済み
                    </>
                  ) : (
                    <>
                      <Copy className="mr-2 h-4 w-4" />
                      コピー
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <pre className="bg-gray-50 p-4 rounded-lg text-sm whitespace-pre-wrap">
                {`【会社名】${formData.companyName || ""}
【代表者】${formData.representative || ""}
【媒体】${formData.media || ""}
【ジャンル】${formData.genre || ""}
【住所】${formData.address || ""}
【電話】${formData.phone || ""}
【携帯】${formData.mobile || ""}
【URL】${formData.url || ""}
【Instagram】${formData.instagram || ""}
【DoctorsFile】${formData.doctorsFile || ""}
【代表と話せたかどうか】${formData.contactedRepresentative || ""}

＜特徴や押さえておくべきポイント＞
${formData.keyPoints || ""}`}
              </pre>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

