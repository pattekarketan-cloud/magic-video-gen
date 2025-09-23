import { useState, useEffect } from 'react';

interface WebhookStatus {
  id: string;
  url: string;
  isActive: boolean;
  lastUsed: Date | null;
}

// Add default webhooks for 8-second video generation - you can update these with proper URLs
const WEBHOOKS = [
  'https://ai.kpstructures.com/webhook/8sec-1',
  'https://ai.kpstructures.com/webhook/8sec-2',
  'https://ai.kpstructures.com/webhook/8sec-3',
  'https://ai.kpstructures.com/webhook/8sec-4',
  'https://ai.kpstructures.com/webhook/8sec-5'
];

export const use8secWebhookLoadBalancer = () => {
  const [webhooks, setWebhooks] = useState<WebhookStatus[]>([]);

  useEffect(() => {
    // Initialize webhooks
    const initialWebhooks = WEBHOOKS.map((url, index) => ({
      id: `8sec_webhook_${index}`,
      url,
      isActive: false,
      lastUsed: null
    }));
    setWebhooks(initialWebhooks);

    // Load active webhooks from localStorage
    const savedActiveWebhooks = JSON.parse(localStorage.getItem('active8secWebhooks') || '{}');
    const now = Date.now();
    const maxAge = 10 * 60 * 1000; // 10 minutes

    // Clean up expired webhooks and restore active ones
    const cleanedActiveWebhooks: { [key: string]: { webhookUrl: string; startTime: string } } = {};
    
    Object.entries(savedActiveWebhooks).forEach(([generationId, data]: [string, any]) => {
      const startTime = new Date(data.startTime).getTime();
      if (now - startTime < maxAge) {
        cleanedActiveWebhooks[generationId] = data;
      }
    });

    localStorage.setItem('active8secWebhooks', JSON.stringify(cleanedActiveWebhooks));

    // Mark webhooks as active based on localStorage
    setWebhooks(prev => prev.map(webhook => ({
      ...webhook,
      isActive: Object.values(cleanedActiveWebhooks).some((data: any) => data.webhookUrl === webhook.url)
    })));
  }, []);

  const getAvailableWebhook = (): string | null => {
    const availableWebhook = webhooks.find(webhook => !webhook.isActive);
    return availableWebhook?.url || null;
  };

  const markWebhookActive = (webhookUrl: string, generationId: string) => {
    setWebhooks(prev => 
      prev.map(webhook => 
        webhook.url === webhookUrl 
          ? { ...webhook, isActive: true, lastUsed: new Date() }
          : webhook
      )
    );
    
    // Store in localStorage
    const activeWebhooks = JSON.parse(localStorage.getItem('active8secWebhooks') || '{}');
    activeWebhooks[generationId] = {
      webhookUrl,
      startTime: new Date().toISOString()
    };
    localStorage.setItem('active8secWebhooks', JSON.stringify(activeWebhooks));
  };

  const releaseWebhook = (generationId: string) => {
    // Get webhook URL from localStorage
    const activeWebhooks = JSON.parse(localStorage.getItem('active8secWebhooks') || '{}');
    const webhookData = activeWebhooks[generationId];
    
    if (webhookData) {
      // Mark webhook as inactive
      setWebhooks(prev => 
        prev.map(webhook => 
          webhook.url === webhookData.webhookUrl 
            ? { ...webhook, isActive: false }
            : webhook
        )
      );
      
      // Remove from localStorage
      delete activeWebhooks[generationId];
      localStorage.setItem('active8secWebhooks', JSON.stringify(activeWebhooks));
    }
  };

  const getWebhookStats = () => {
    const activeCount = webhooks.filter(webhook => webhook.isActive).length;
    const totalCount = webhooks.length;
    const isServerOverloaded = activeCount >= totalCount;
    
    return {
      activeCount,
      totalCount,
      availableCount: totalCount - activeCount,
      isServerOverloaded
    };
  };

  return {
    getAvailableWebhook,
    markWebhookActive,
    releaseWebhook,
    getWebhookStats,
    webhooks
  };
};