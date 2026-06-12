export class GoogleGenAI {
  models: {
    generateContent: (options: any) => Promise<{ text: string | undefined }>;
  };

  constructor(config?: { apiKey?: string }) {
    this.models = {
      generateContent: async (options: any) => {
        const response = await fetch('/api/gemini/generateContent', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(options),
        });

        if (!response.ok) {
          let errorData: any = {};
          try {
            errorData = await response.json();
          } catch (e) {
            errorData = { error: `HTTP ${response.status} Error (non-JSON response)` };
          }
          const err = new Error(errorData.error || 'Failed to call Gemini API');
          (err as any).status = response.status;
          throw err;
        }

        const data = await response.json();
        return { text: data.text };
      },
    };
  }
}
