import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { HelpCircle, ArrowLeft, MessageSquare, Reply } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ja } from "date-fns/locale";

export default function Questions() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [answerTarget, setAnswerTarget] = useState<{ questionName: string; text: string } | null>(null);
  const [answerText, setAnswerText] = useState("");

  const { data: location } = trpc.locations.get.useQuery({ id: params.id }, { enabled: !!params.id });
  const { data: questionsData, isLoading, refetch } = trpc.questions.list.useQuery(
    { locationId: params.id },
    { enabled: !!params.id, retry: false }
  );

  const answerMutation = trpc.questions.answer.useMutation({
    onSuccess: () => {
      toast.success("回答しました");
      setAnswerTarget(null);
      setAnswerText("");
      refetch();
    },
    onError: (err) => toast.error("エラー: " + err.message),
  });

  const questions = (questionsData as Record<string, unknown>)?.questions as Array<Record<string, unknown>> ?? [];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation(`/locations/${params.id}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Q&A管理</h1>
          {location && <p className="text-sm text-muted-foreground mt-0.5">{location.locationName}</p>}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : questions.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <HelpCircle className="h-14 w-14 mx-auto mb-4 text-muted-foreground/30" />
            <p className="text-lg font-medium text-muted-foreground">Q&Aがありません</p>
            <p className="text-sm text-muted-foreground mt-1">
              ユーザーからの質問はここに表示されます
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {questions.map((q: Record<string, unknown>) => (
            <Card key={q.name as string}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                    <HelpCircle className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-sm">{q.text as string}</p>
                      <p className="text-xs text-muted-foreground shrink-0">
                        {q.createTime ? format(new Date(q.createTime as string), "yyyy/MM/dd", { locale: ja }) : ""}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      質問者: {(q.author as Record<string, string>)?.displayName ?? "匿名"}
                    </p>

                    {/* 既存の回答 */}
                    {((q.topAnswers as unknown[]) ?? []).map((ans: unknown, i: number) => {
                      const a = ans as Record<string, unknown>;
                      return (
                        <div key={i} className="mt-3 bg-muted/50 rounded-lg p-3">
                          <div className="flex items-center gap-1 mb-1">
                            <Reply className="h-3 w-3 text-muted-foreground" />
                            <p className="text-xs font-medium text-muted-foreground">回答</p>
                          </div>
                          <p className="text-sm">{a.text as string}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {(a.author as Record<string, string>)?.displayName ?? "匿名"}
                          </p>
                        </div>
                      );
                    })}

                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 gap-1.5"
                      onClick={() => {
                        setAnswerTarget({ questionName: q.name as string, text: q.text as string });
                        setAnswerText("");
                      }}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      回答する
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!answerTarget} onOpenChange={open => { if (!open) setAnswerTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>質問に回答</DialogTitle>
          </DialogHeader>
          {answerTarget && (
            <div className="space-y-3">
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">質問</p>
                <p className="text-sm">{answerTarget.text}</p>
              </div>
              <Textarea
                placeholder="回答を入力してください..."
                value={answerText}
                onChange={e => setAnswerText(e.target.value)}
                rows={4}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAnswerTarget(null)}>キャンセル</Button>
            <Button
              disabled={!answerText.trim() || answerMutation.isPending}
              onClick={() => answerTarget && answerMutation.mutate({
                locationId: params.id,
                questionName: answerTarget.questionName,
                text: answerText,
              })}
            >
              {answerMutation.isPending ? "送信中..." : "回答する"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
