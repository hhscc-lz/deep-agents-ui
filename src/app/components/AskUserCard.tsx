"use client";

import React, { useMemo, useState } from "react";
import { MessageSquareMore } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AskUserInterruptData } from "@/app/types/types";
import { cn } from "@/lib/utils";
import { getAskUserOtherOptionValue } from "@/app/utils/agentUi";

interface AskUserCardProps {
  request: AskUserInterruptData;
  isLoading?: boolean;
  onSubmit: (payload: { status: "answered"; answers: string[] }) => void;
}

const OTHER_OPTION_VALUE = getAskUserOtherOptionValue();

export function AskUserCard({
  request,
  isLoading = false,
  onSubmit,
}: AskUserCardProps) {
  const [textAnswers, setTextAnswers] = useState<string[]>(() =>
    request.questions.map(() => "")
  );
  const [selectedChoices, setSelectedChoices] = useState<string[]>(() =>
    request.questions.map(() => "")
  );
  const [otherAnswers, setOtherAnswers] = useState<string[]>(() =>
    request.questions.map(() => "")
  );

  const resolvedAnswers = useMemo(() => {
    return request.questions.map((question, index) => {
      if (question.type === "multiple_choice") {
        const selectedChoice = selectedChoices[index];
        if (selectedChoice === OTHER_OPTION_VALUE) {
          return otherAnswers[index]?.trim() ?? "";
        }

        return selectedChoice?.trim() ?? "";
      }

      return textAnswers[index]?.trim() ?? "";
    });
  }, [otherAnswers, request.questions, selectedChoices, textAnswers]);

  const hasRequiredAnswer = useMemo(() => {
    return request.questions.every((question, index) => {
      if (question.required === false) {
        return true;
      }

      return resolvedAnswers[index] !== "";
    });
  }, [request.questions, resolvedAnswers]);

  const handleSubmit = () => {
    if (!hasRequiredAnswer || isLoading) {
      return;
    }

    onSubmit({ status: "answered", answers: resolvedAnswers });
  };

  return (
    <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-foreground dark:border-emerald-900 dark:bg-emerald-950/20">
      <div className="mb-4 flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
        <MessageSquareMore className="h-4 w-4" />
        <span className="text-sm font-semibold">请补充以下信息</span>
      </div>

      <div className="space-y-4">
        {request.questions.map((question, index) => {
          const isRequired = question.required !== false;
          const selectedChoice = selectedChoices[index];
          const isOtherSelected = selectedChoice === OTHER_OPTION_VALUE;

          return (
            <div
              key={`${request.tool_call_id}-${index}`}
              className="rounded-xl border border-emerald-100 bg-background/80 p-4 dark:border-emerald-900"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <p className="text-sm font-medium leading-6">{question.question}</p>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {isRequired ? "必填" : "选填"}
                </span>
              </div>

              {question.type === "multiple_choice" ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {question.choices?.map((choice) => {
                      const isSelected = selectedChoice === choice.value;
                      return (
                        <button
                          key={choice.value}
                          type="button"
                          onClick={() => {
                            setSelectedChoices((prev) => {
                              const next = [...prev];
                              next[index] = choice.value;
                              return next;
                            });
                          }}
                          className={cn(
                            "rounded-full border px-3 py-2 text-sm transition-colors",
                            isSelected
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-border bg-background text-foreground hover:border-emerald-400"
                          )}
                          disabled={isLoading}
                        >
                          {choice.value}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedChoices((prev) => {
                          const next = [...prev];
                          next[index] = OTHER_OPTION_VALUE;
                          return next;
                        });
                      }}
                      className={cn(
                        "rounded-full border px-3 py-2 text-sm transition-colors",
                        isOtherSelected
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-border bg-background text-foreground hover:border-emerald-400"
                      )}
                      disabled={isLoading}
                    >
                      其他
                    </button>
                  </div>

                  {isOtherSelected && (
                    <Input
                      value={otherAnswers[index] ?? ""}
                      onChange={(event) => {
                        const value = event.target.value;
                        setOtherAnswers((prev) => {
                          const next = [...prev];
                          next[index] = value;
                          return next;
                        });
                      }}
                      placeholder="请输入具体内容"
                      disabled={isLoading}
                    />
                  )}
                </div>
              ) : (
                <Textarea
                  value={textAnswers[index] ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    setTextAnswers((prev) => {
                      const next = [...prev];
                      next[index] = value;
                      return next;
                    });
                  }}
                  placeholder="请输入您的内容"
                  rows={3}
                  disabled={isLoading}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          请完成当前问题后继续分析。
        </p>
        <Button
          onClick={handleSubmit}
          disabled={!hasRequiredAnswer || isLoading}
          className="bg-[#2F6868] text-white hover:bg-[#2F6868]/90"
        >
          {isLoading ? "提交中..." : "提交并继续"}
        </Button>
      </div>
    </div>
  );
}
