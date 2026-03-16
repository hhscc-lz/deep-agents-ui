"use client";

import React, { useMemo } from "react";
import { ToolCallBox } from "@/app/components/ToolCallBox";
import { MarkdownContent } from "@/app/components/MarkdownContent";
import type { ToolCall } from "@/app/types/types";
import { Message } from "@langchain/langgraph-sdk";
import { extractStringFromMessageContent } from "@/app/utils/utils";
import { isExecutionTool } from "@/app/utils/agentUi";
import { cn } from "@/lib/utils";

interface ChatMessageProps {
  message: Message;
  toolCalls: ToolCall[];
  ui?: any[];
  stream?: any;
  graphId?: string;
}

export const ChatMessage = React.memo<ChatMessageProps>(
  ({ message, toolCalls, ui, stream, graphId }) => {
    const isUser = message.type === "human";
    const messageContent = extractStringFromMessageContent(message);
    const hasContent = messageContent && messageContent.trim() !== "";

    const visibleToolCalls = useMemo(() => {
      return toolCalls.reduce<Array<{ toolCall: ToolCall; uiComponent?: any }>>(
        (items, toolCall) => {
          const uiComponent = ui?.find(
            (item) => item.metadata?.tool_call_id === toolCall.id
          );

          if (toolCall.name === "task" || toolCall.name === "ask_user") {
            return items;
          }

          if (!isExecutionTool(toolCall.name) && !uiComponent) {
            return items;
          }

          items.push({
            toolCall,
            uiComponent,
          });

          return items;
        },
        []
      );
    }, [toolCalls, ui]);

    return (
      <div
        className={cn(
          "flex w-full max-w-full overflow-x-hidden",
          isUser && "flex-row-reverse"
        )}
      >
        <div
          className={cn(
            "min-w-0 max-w-full",
            isUser ? "max-w-[70%]" : "w-full"
          )}
        >
          {hasContent && (
            <div className="relative flex items-end gap-0">
              <div
                className={cn(
                  "mt-4 overflow-hidden break-words text-sm font-normal leading-[150%]",
                  isUser
                    ? "rounded-xl rounded-br-none border border-border px-3 py-2 text-foreground"
                    : "text-primary"
                )}
                style={
                  isUser
                    ? { backgroundColor: "var(--color-user-message-bg)" }
                    : undefined
                }
              >
                {isUser ? (
                  <p className="m-0 whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {messageContent}
                  </p>
                ) : (
                  <MarkdownContent content={messageContent} />
                )}
              </div>
            </div>
          )}

          {visibleToolCalls.length > 0 && (
            <div className="flex w-full flex-col">
              {visibleToolCalls.map(({ toolCall, uiComponent }) => (
                <ToolCallBox
                  key={toolCall.id}
                  toolCall={toolCall}
                  uiComponent={uiComponent}
                  stream={stream}
                  graphId={graphId}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
);

ChatMessage.displayName = "ChatMessage";
