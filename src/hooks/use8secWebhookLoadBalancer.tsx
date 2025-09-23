import { useState, useEffect } from 'react';

interface WebhookStatus {
  id: string;
  url: string;
  isActive: boolean;
  lastUsed: Date | null;
}

// 8-second video generation webhooks
const WEBHOOKS = [
  'https://ai.kpstructures.com/webhook/8411be6e-e53b-4f0c-94ff-b52f9a2c7140',
  'https://ai.kpstructures.com/webhook/52e57bd2-9c30-4857-86ea-6973ed248a43',
  'https://ai.kpstructures.com/webhook/46b3c6ba-0c05-43f2-af90-36501dee166e',
  'https://ai.kpstructures.com/webhook/e7203059-15ce-48d5-ab05-df32c3bf8db3',
  'https://ai.kpstructures.com/webhook/7cadd6a6-0dde-4783-bc93-1e0141b84d00',
  'https://ai.kpstructures.com/webhook/5801fdbd-1945-4222-98bc-490e6e20a195',
  'https://ai.kpstructures.com/webhook/c4c539b6-0f23-4fdb-8017-51ffa08a0107',
  'https://ai.kpstructures.com/webhook/45d6312d-776d-4df5-9fdc-e95c0b7d022d',
  'https://ai.kpstructures.com/webhook/a5617778-e1ef-4e1e-892f-05b8c79e23d3',
  'https://ai.kpstructures.com/webhook/53a55200-fb2d-4dec-88e3-58611d7ee1ed'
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