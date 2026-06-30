import React from 'react';

export function MarkdownRenderer({ text }: { text: string }) {
  // Simple parser
  const lines = text.split('\n');
 const elements: React.ReactNode[] = [];
  let key = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      elements.push(<br key={key++} />);
      continue;
    }
    // Headers
    if (trimmed.startsWith('### ')) {
      elements.push(<h3 key={key++} className="text-lg font-bold mt-2">{trimmed.slice(4)}</h3>);
    } else if (trimmed.startsWith('## ')) {
      elements.push(<h2 key={key++} className="text-xl font-bold mt-3">{trimmed.slice(3)}</h2>);
    } else if (trimmed.startsWith('- ')) {
      elements.push(<li key={key++} className="ml-4 list-disc">{trimmed.slice(2)}</li>);
    } else if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
      elements.push(<p key={key++} className="font-bold">{trimmed.slice(2, -2)}</p>);
    } else {
      // Bold inline
      const parts = trimmed.split(/\*\*(.*?)\*\*/g);
      if (parts.length > 1) {
        const children = parts.map((part, i) => i % 2 === 1 ? <strong key={i}>{part}</strong> : part);
        elements.push(<p key={key++} className="my-1">{children}</p>);
      } else {
        elements.push(<p key={key++} className="my-1">{trimmed}</p>);
      }
    }
  }

  return <div className="prose prose-sm max-w-none">{elements}</div>;
}