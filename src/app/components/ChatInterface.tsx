"use client";

import React, {
  useState,
  useRef,
  useCallback,
  useMemo,
  FormEvent,
  useEffect,
} from "react";
import { v4 as uuidv4 } from "uuid";
import { Assistant, Message } from "@langchain/langgraph-sdk";
import { ArrowUp, Loader2, Square } from "lucide-react";
import { useStickToBottom } from "use-stick-to-bottom";
import { Button } from "@/components/ui/button";
import { ChatMessage } from "@/app/components/ChatMessage";
import { AskUserCard } from "@/app/components/AskUserCard";
import type { ToolCall } from "@/app/types/types";
import { extractStringFromMessageContent } from "@/app/utils/utils";
import {
  extractAskUserInterrupt,
  formatAskUserResponse,
  normalizeToolArgs,
} from "@/app/utils/agentUi";
import { useChatContext } from "@/providers/ChatProvider";
import { cn } from "@/lib/utils";

interface ChatInterfaceProps {
  assistant: Assistant | null;
}

export const ChatInterface = React.memo<ChatInterfaceProps>(({ assistant }) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const autoApprovedInterruptKeyRef = useRef<string | null>(null);
  const [input, setInput] = useState("");
  const { scrollRef, contentRef } = useStickToBottom();

  const {
    stream,
    messages,
    ui,
    isLoading,
    isThreadLoading,
    interrupt,
    sendMessage,
    stopStream,
    resumeInterrupt,
  } = useChatContext();

  const askUserInterrupt = useMemo(
    () => extractAskUserInterrupt(interrupt?.value),
    [interrupt]
  );

  const submitDisabled = isLoading || !assistant || !!askUserInterrupt;

  const handleSubmit = useCallback(
    (event?: FormEvent) => {
      if (event) {
        event.preventDefault();
      }

      const messageText = input.trim();
      if (!messageText || submitDisabled) {
        return;
      }

      sendMessage(messageText);
      setInput("");
    },
    [input, sendMessage, submitDisabled]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (submitDisabled) return;

      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit, submitDisabled]
  );

  useEffect(() => {
    const actionRequests =
      interrupt?.value && Array.isArray((interrupt.value as any).action_requests)
        ? ((interrupt.value as any).action_requests as Array<{
            name: string;
            args?: Record<string, unknown>;
          }>)
        : [];

    if (askUserInterrupt || actionRequests.length === 0) {
      if (!interrupt?.value) {
        autoApprovedInterruptKeyRef.current = null;
      }
      return;
    }

    const interruptKey = JSON.stringify(actionRequests);
    if (autoApprovedInterruptKeyRef.current === interruptKey) {
      return;
    }

    autoApprovedInterruptKeyRef.current = interruptKey;
    resumeInterrupt({
      decisions: actionRequests.map((actionRequest) => ({
        type: "approve",
        action: {
          name: actionRequest.name,
          args: actionRequest.args ?? {},
        },
      })),
    });
  }, [askUserInterrupt, interrupt, resumeInterrupt]);

  const processedMessages = useMemo(() => {
    const messageMap = new Map<
      string,
      { message: Message; toolCalls: ToolCall[] }
    >();

    messages.forEach((message: Message) => {
      if (message.type === "ai") {
        const toolCallsInMessage: Array<{
          id?: string;
          function?: { name?: string; arguments?: unknown };
          name?: string;
          type?: string;
          args?: unknown;
          input?: unknown;
        }> = [];

        if (
          message.additional_kwargs?.tool_calls &&
          Array.isArray(message.additional_kwargs.tool_calls)
        ) {
          toolCallsInMessage.push(...message.additional_kwargs.tool_calls);
        } else if (message.tool_calls && Array.isArray(message.tool_calls)) {
          toolCallsInMessage.push(
            ...message.tool_calls.filter(
              (toolCall: { name?: string }) => toolCall.name !== ""
            )
          );
        } else if (Array.isArray(message.content)) {
          const toolUseBlocks = message.content.filter(
            (block: { type?: string }) => block.type === "tool_use"
          );
          toolCallsInMessage.push(...toolUseBlocks);
        }

        const toolCallsWithStatus = toolCallsInMessage.map((toolCall) => {
          const name =
            toolCall.function?.name ||
            toolCall.name ||
            toolCall.type ||
            "unknown";
          const args = normalizeToolArgs(
            toolCall.function?.arguments || toolCall.args || toolCall.input || {}
          );

          return {
            id: toolCall.id || `tool-${Math.random()}`,
            name,
            args,
            status: interrupt ? "interrupted" : ("pending" as const),
          } as ToolCall;
        });

        messageMap.set(message.id!, {
          message,
          toolCalls: toolCallsWithStatus,
        });
      } else if (message.type === "tool") {
        const toolCallId = message.tool_call_id;
        if (!toolCallId) {
          return;
        }

        for (const [, data] of messageMap.entries()) {
          const toolCallIndex = data.toolCalls.findIndex(
            (toolCall) => toolCall.id === toolCallId
          );
          if (toolCallIndex === -1) {
            continue;
          }

          const toolStatus =
            (message as Message & { status?: string }).status === "error"
              ? "error"
              : "completed";

          data.toolCalls[toolCallIndex] = {
            ...data.toolCalls[toolCallIndex],
            status: toolStatus,
            result: extractStringFromMessageContent(message),
          };
          break;
        }
      } else if (message.type === "human") {
        messageMap.set(message.id!, {
          message,
          toolCalls: [],
        });
      }
    });

    return Array.from(messageMap.values());
  }, [interrupt, messages]);

  const handleAskUserSubmit = useCallback(
    (payload: { status: "answered"; answers: string[] }) => {
      if (!askUserInterrupt) {
        return;
      }

      const optimisticMessage: Message = {
        id: uuidv4(),
        type: "human",
        content: formatAskUserResponse(askUserInterrupt.questions, payload.answers),
      };

      resumeInterrupt(payload, optimisticMessage);
    },
    [askUserInterrupt, resumeInterrupt]
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-background">
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"
        ref={scrollRef}
      >
        <div
          className="mx-auto w-full max-w-[1024px] px-6 pb-6 pt-4"
          ref={contentRef}
        >
          {isThreadLoading ? (
            <div className="flex items-center justify-center p-8">
              <p className="text-muted-foreground">正在加载会话...</p>
            </div>
          ) : (
            <>
              {processedMessages.map((data) => {
                const messageUi = ui?.filter(
                  (item: any) => item.metadata?.message_id === data.message.id
                );

                return (
                  <ChatMessage
                    key={data.message.id}
                    message={data.message}
                    toolCalls={data.toolCalls}
                    ui={messageUi}
                    stream={stream}
                    graphId={assistant?.graph_id}
                  />
                );
              })}

              {askUserInterrupt && (
                <AskUserCard
                  key={askUserInterrupt.tool_call_id}
                  request={askUserInterrupt}
                  isLoading={isLoading}
                  onSubmit={handleAskUserSubmit}
                />
              )}

              {isLoading && (
                <div className="mt-4 flex items-center gap-2 px-1 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>思考中...</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="flex-shrink-0 bg-background">
        <div
          className={cn(
            "mx-4 mb-6 flex flex-shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-background",
            "mx-auto w-[calc(100%-32px)] max-w-[1024px] transition-colors duration-200 ease-in-out"
          )}
        >
          <form
            onSubmit={handleSubmit}
            className="flex flex-col"
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                askUserInterrupt
                  ? "请先回答当前问题"
                  : isLoading
                    ? "思考中..."
                    : "请输入您的问题"
              }
              className="font-inherit field-sizing-content flex-1 resize-none border-0 bg-transparent px-[18px] pb-[13px] pt-[14px] text-sm leading-7 text-primary outline-none placeholder:text-tertiary"
              rows={1}
              disabled={submitDisabled}
            />
            <div className="flex justify-between gap-2 p-3">
              <div className="flex justify-end gap-2">
                <Button
                  type={isLoading ? "button" : "submit"}
                  variant={isLoading ? "destructive" : "default"}
                  onClick={isLoading ? stopStream : handleSubmit}
                  disabled={!isLoading && (submitDisabled || !input.trim())}
                  className={cn(!isLoading && "bg-[#2F6868] text-white hover:bg-[#2F6868]/90")}
                >
                  {isLoading ? (
                    <>
                      <Square size={14} />
                      <span>停止</span>
                    </>
                  ) : (
                    <>
                      <ArrowUp size={18} />
                      <span>发送</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
});

ChatInterface.displayName = "ChatInterface";
