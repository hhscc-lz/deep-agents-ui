export interface StandaloneConfig {
  deploymentUrl: string;
  assistantId: string;
  langsmithApiKey?: string;
}

const CONFIG_KEY = "deep-agent-config";

function getEnvironmentConfig(): StandaloneConfig | null {
  const deploymentUrl = process.env.NEXT_PUBLIC_DEPLOYMENT_URL || "";
  const assistantId = process.env.NEXT_PUBLIC_ASSISTANT_ID || "";
  const langsmithApiKey = process.env.NEXT_PUBLIC_LANGSMITH_API_KEY || "";

  if (!deploymentUrl || !assistantId) {
    return null;
  }

  return {
    deploymentUrl,
    assistantId,
    langsmithApiKey: langsmithApiKey || undefined,
  };
}

export function getConfig(): StandaloneConfig | null {
  if (typeof window === "undefined") {
    return getEnvironmentConfig();
  }

  const stored = localStorage.getItem(CONFIG_KEY);
  if (!stored) {
    return getEnvironmentConfig();
  }

  try {
    return JSON.parse(stored);
  } catch {
    return getEnvironmentConfig();
  }
}

export function saveConfig(config: StandaloneConfig): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}
