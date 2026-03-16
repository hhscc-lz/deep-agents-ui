import type {
  AskUserInterruptData,
  AskUserQuestion,
  ToolCall,
} from "@/app/types/types";

const EXECUTION_TOOL_NAMES = new Set(["execute", "shell", "bash"]);
const ASK_USER_TYPE = "ask_user";
const OTHER_OPTION_VALUE = "__other__";

export function isExecutionTool(name?: string | null): boolean {
  if (!name) return false;
  return EXECUTION_TOOL_NAMES.has(name.trim().toLowerCase());
}

export function getExecutionToolStatusText(status: ToolCall["status"]): string {
  if (status === "error") {
    return "数据分析失败，请反馈技术";
  }

  if (status === "completed") {
    return "数据分析完成";
  }

  if (status === "interrupted") {
    return "数据分析已中断";
  }

  return "正在分析数据...";
}

export function normalizeToolArgs(rawArgs: unknown): Record<string, unknown> {
  if (rawArgs == null) {
    return {};
  }

  if (typeof rawArgs === "string") {
    const trimmed = rawArgs.trim();
    if (!trimmed) {
      return {};
    }

    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }

      return { value: parsed };
    } catch {
      return { input: rawArgs };
    }
  }

  if (Array.isArray(rawArgs)) {
    return { items: rawArgs };
  }

  if (typeof rawArgs === "object") {
    return rawArgs as Record<string, unknown>;
  }

  return { value: rawArgs };
}

function isAskUserQuestion(value: unknown): value is AskUserQuestion {
  if (!value || typeof value !== "object") {
    return false;
  }

  const question = value as Record<string, unknown>;
  const questionText = question.question;
  const questionType = question.type;

  if (typeof questionText !== "string" || questionText.trim() === "") {
    return false;
  }

  if (questionType !== "text" && questionType !== "multiple_choice") {
    return false;
  }

  if (questionType === "multiple_choice") {
    return Array.isArray(question.choices);
  }

  return true;
}

export function extractAskUserInterrupt(
  rawValue: unknown
): AskUserInterruptData | null {
  const candidates = [
    rawValue,
    rawValue && typeof rawValue === "object"
      ? (rawValue as Record<string, unknown>).value
      : null,
    rawValue && typeof rawValue === "object"
      ? (rawValue as Record<string, unknown>).request
      : null,
  ];

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== "object") {
      continue;
    }

    const record = candidate as Record<string, unknown>;
    if (record.type !== ASK_USER_TYPE || !Array.isArray(record.questions)) {
      continue;
    }

    const questions = record.questions.filter(isAskUserQuestion);
    if (questions.length === 0 || typeof record.tool_call_id !== "string") {
      continue;
    }

    return {
      type: ASK_USER_TYPE,
      tool_call_id: record.tool_call_id,
      questions,
    };
  }

  return null;
}

export function formatAskUserResponse(
  questions: AskUserQuestion[],
  answers: string[]
): string {
  return questions
    .map((question, index) => {
      const answer = answers[index]?.trim() || "未填写";
      return `${question.question}：${answer}`;
    })
    .join("\n");
}

export function getAskUserOtherOptionValue(): string {
  return OTHER_OPTION_VALUE;
}
